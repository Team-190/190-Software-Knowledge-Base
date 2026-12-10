//go:build windows

package main

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/xml"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf16"
	"unsafe"

	"golang.org/x/sys/windows"
)

// setup is run by the installer (elevated). Safe to run again: it resets the account's password
// and re-registers the task.
func setup(args []string) (err error) {
	skipWSL := false
	for _, a := range args {
		if a == "--skip-wsl" {
			skipWSL = true
		}
	}
	logf, err := openLog("setup.log")
	if err != nil {
		return err
	}
	defer logf.Close()
	logger := log.New(io.MultiWriter(os.Stdout, logf), "", log.LstdFlags)
	// msiexec discards this program's console output: the log is the only place the reason shows.
	defer func() {
		if err != nil {
			logger.Printf("setup FAILED: %v", err)
		} else {
			logger.Printf("setup finished")
		}
	}()
	logger.Printf("setup %s (as %s)", strings.Join(args, " "), currentUser())

	// 1. WSL. The setup .exe has normally installed it already; this only checks, and turns on
	//    Virtual Machine Platform if it's off. Nothing here fails the install: without WSL the
	//    server simply can't start yet, and the log and the setup page say why.
	if skipWSL {
		logger.Printf("skipping the WSL check (--skip-wsl)")
	} else {
		if reboot, err := enableVMP(logger); err != nil {
			logger.Printf("warning: %v", err)
		} else if reboot {
			_ = os.MkdirAll(dataDir, 0o755)
			_ = os.WriteFile(rebootMarker, nil, 0o644)
		}
		if wslInstalled() {
			logger.Printf("WSL is installed")
		} else {
			logger.Printf("warning: WSL isn't installed. Install with frc190-training-setup.exe (it includes WSL), or run: wsl --install --no-distribution")
		}
	}

	// 2. Folders and the default config.
	for _, d := range []string{dataDir, stateDir, logDir, controlDir, wslDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			return err
		}
	}
	envPath := filepath.Join(dataDir, ".env")
	if _, err := os.Stat(envPath); os.IsNotExist(err) {
		example, err := os.ReadFile(filepath.Join(installDir(), "env.example"))
		if err != nil {
			return fmt.Errorf("env.example missing from the install folder: %w", err)
		}
		if err := os.WriteFile(envPath, example, 0o600); err != nil {
			return err
		}
		logger.Printf("wrote %s (optional overrides)", envPath)
	}

	// 3. The account the server runs as: local, hidden from the sign-in screen, with a random
	//    password nobody needs to know (Task Scheduler keeps it). An administrator, so the server
	//    can install its own updates (run.go autoUpdate) without anyone at the computer.
	password, err := randomPassword()
	if err != nil {
		return err
	}
	sid, err := ensureAccount(password)
	if err != nil {
		return err
	}
	logger.Printf("account %s ready (%s)", accountName, sid)
	// By SID from here on: looking the new account up by name can fail when running as SYSTEM
	// under msiexec ("No mapping between account names and security IDs").
	if err := grantRight(sid, "SeBatchLogonRight"); err != nil {
		return fmt.Errorf("granting 'log on as a batch job': %w", err)
	}

	// 4. Who can read what. state\ (under the top folder) holds the GitHub App key and the tunnel
	//    token: admins and the server only.
	//    Everyone may use control\ (stop, start at boot, update now, the setup code's copy), edit
	//    .env (the WSL limits: the app's Settings), and read the logs. No UAC prompts in the app.
	acls := [][]string{
		{dataDir, "/inheritance:r", "/grant:r", "*S-1-5-18:(OI)(CI)F", "*S-1-5-32-544:(OI)(CI)F", "*" + sid.String() + ":(OI)(CI)M"},
		{controlDir, "/grant", "*S-1-5-32-545:(OI)(CI)M"},
		{logDir, "/grant", "*S-1-5-32-545:(OI)(CI)RX"},
		{envPath, "/grant", "*S-1-5-32-545:M"},
	}
	for _, a := range acls {
		if out, err := command("icacls", a...).CombinedOutput(); err != nil {
			return fmt.Errorf("icacls %s: %v: %s", a[0], err, out)
		}
	}

	// 5. The startup task.
	if err := registerTask(password); err != nil {
		return err
	}
	logger.Printf("startup task %q registered", taskName)

	// 6. Start now. Until it's set up it serves only the setup page, which the installer opens.
	if out, err := schtasks("/Run", "/TN", taskName); err != nil {
		logger.Printf("could not start the task now (it will start at boot): %v: %s", err, out)
	}
	return nil
}

// uninstall is run by the installer before it removes the files. The config folder (.env and the
// GitHub App key) is left for a reinstall; delete it by hand to remove everything.
func uninstall() error {
	logf, err := openLog("setup.log")
	if err != nil {
		logf = nil
	}
	var w io.Writer = os.Stdout
	if logf != nil {
		defer logf.Close()
		w = io.MultiWriter(os.Stdout, logf)
	}
	logger := log.New(w, "", log.LstdFlags)

	_ = stopAndWait()
	if out, err := schtasks("/Delete", "/TN", taskName, "/F"); err != nil {
		logger.Printf("removing the task: %v: %s", err, out)
	}
	// The WSL distro is registered to frc190svc; removing the account and its profile removes the
	// registration, and its disk is in wsl\. WSL lets go of the disk a few seconds after the last
	// process ends.
	ps := `$u = Get-LocalUser -Name '` + accountName + `' -ErrorAction SilentlyContinue
if ($u) {
  Get-CimInstance Win32_UserProfile | Where-Object { $_.SID -eq $u.SID.Value } | Remove-CimInstance
  Remove-LocalUser -Name '` + accountName + `'
}`
	if out, err := powershell(ps, nil).CombinedOutput(); err != nil {
		logger.Printf("removing the account: %v: %s", err, out)
	}
	// The distro's disk is in wsl\. Its VM was shut down on stop, but give it time to let go.
	var rmErr error
	for i := 0; i < 45; i++ {
		if rmErr = os.RemoveAll(wslDir); rmErr == nil {
			break
		}
		time.Sleep(2 * time.Second)
	}
	if rmErr != nil {
		logger.Printf("could not remove %s (delete it by hand after a restart): %v", wslDir, rmErr)
	}
	_ = os.RemoveAll(controlDir)
	_ = os.Remove(legacyNoAutostart)
	logger.Printf("uninstalled; config left in %s", dataDir)
	return nil
}

// stopAndWait asks the server to stop, waits up to 90 s, then ends the task if it's still going.
func stopAndWait() error {
	_ = os.MkdirAll(controlDir, 0o755)
	_ = os.WriteFile(stopFlag, nil, 0o644)
	for i := 0; i < 45 && taskRunning(); i++ {
		time.Sleep(2 * time.Second)
	}
	_, _ = schtasks("/End", "/TN", taskName)
	return nil
}

func taskRunning() bool {
	out, err := schtasks("/Query", "/TN", taskName, "/FO", "LIST")
	return err == nil && strings.Contains(out, "Running")
}

// ensureAccount creates (or resets the password of) the server's account and returns its SID.
func ensureAccount(password string) (*windows.SID, error) {
	// Stop on the first error: by default PowerShell keeps going after a failed cmdlet and exits 0,
	// which once hid a failed New-LocalUser. Windows caps the description at 48 characters.
	ps := `$ErrorActionPreference = 'Stop'
$pw = ConvertTo-SecureString $env:FRC190_PW -AsPlainText -Force
$u = Get-LocalUser -Name '` + accountName + `' -ErrorAction SilentlyContinue
if ($u) {
  Set-LocalUser -Name '` + accountName + `' -Password $pw -PasswordNeverExpires $true
} else {
  New-LocalUser -Name '` + accountName + `' -Password $pw -PasswordNeverExpires -UserMayNotChangePassword -Description 'FRC 190 training server (WSL). Do not delete.' | Out-Null
}
$k = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon\SpecialAccounts\UserList'
New-Item -Path $k -Force | Out-Null
New-ItemProperty -Path $k -Name '` + accountName + `' -Value 0 -PropertyType DWord -Force | Out-Null
# An administrator, so the server can install its own updates with nobody at the computer. By SID
# (S-1-5-32-544): the group's name depends on the Windows language.
try { Add-LocalGroupMember -SID 'S-1-5-32-544' -Member '` + accountName + `' } catch [Microsoft.PowerShell.Commands.MemberExistsException] { }
'SID=' + (Get-LocalUser -Name '` + accountName + `').SID.Value`
	// The password goes through the environment, not the command line.
	out, err := powershell(ps, []string{"FRC190_PW=" + password}).CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("creating the %s account: %v: %s", accountName, err, out)
	}
	return parseSIDLine(string(out))
}

// parseSIDLine finds the "SID=S-1-5-..." line ensureAccount's script prints last.
func parseSIDLine(out string) (*windows.SID, error) {
	for _, line := range strings.Split(out, "\n") {
		if s, ok := strings.CutPrefix(strings.TrimSpace(line), "SID="); ok && s != "" {
			return windows.StringToSid(s)
		}
	}
	return nil, fmt.Errorf("no SID for %s in: %s", accountName, out)
}

// qualifiedAccount is COMPUTER\frc190svc, so nothing has to guess where the name lives.
func qualifiedAccount() string {
	if host := os.Getenv("COMPUTERNAME"); host != "" {
		return host + `\` + accountName
	}
	return accountName
}

// registerTask creates the startup task from XML (schtasks' flags can't turn off the default
// 72-hour time limit or set restart-on-failure).
func registerTask(password string) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	b := encodeUTF16WithBOM(taskXML(exe))
	tmp := filepath.Join(os.TempDir(), "frc190-task.xml")
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return err
	}
	defer os.Remove(tmp)
	if out, err := schtasks("/Create", "/TN", taskName, "/XML", tmp, "/RU", qualifiedAccount(), "/RP", password, "/F"); err != nil {
		return fmt.Errorf("schtasks /Create: %v: %s", err, out)
	}
	return nil
}

// taskXML is the startup task: at boot (after a minute), as frc190svc with a stored password and
// its full (administrator) rights, no time limit, restarted every minute if it fails.
// taskSDDL is who may do what with the task. The installer registers it as SYSTEM, and the default
// it gets then doesn't let administrators run it (Start-ScheduledTask: "Access is denied"), so it
// is spelled out: SYSTEM and Administrators full control; signed-in users read (for `status`) and
// run (the app's Start and Restart, without a UAC prompt). Only admins can change or delete it.
const taskSDDL = "D:P(A;;FA;;;SY)(A;;FA;;;BA)(A;;GRGX;;;AU)"

func taskXML(exe string) string {
	return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Runs the FRC 190 training server (WSL2 + Docker). Turn off with "frc190-training.exe disable".</Description>
    <SecurityDescriptor>` + taskSDDL + `</SecurityDescriptor>
  </RegistrationInfo>
  <Triggers>
    <BootTrigger><Enabled>true</Enabled><Delay>PT1M</Delay></BootTrigger>
  </Triggers>
  <Principals>
    <Principal id="Server">
      <UserId>` + accountName + `</UserId>
      <LogonType>Password</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <RestartOnFailure><Interval>PT1M</Interval><Count>999</Count></RestartOnFailure>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Server">
    <Exec>
      <Command>` + xmlEscape(exe) + `</Command>
      <Arguments>run</Arguments>
      <WorkingDirectory>` + xmlEscape(filepath.Dir(exe)) + `</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`
}

func xmlEscape(s string) string {
	var b strings.Builder
	_ = xml.EscapeText(&b, []byte(s))
	return b.String()
}

// encodeUTF16WithBOM is the encoding schtasks /XML wants.
func encodeUTF16WithBOM(s string) []byte {
	u := utf16.Encode([]rune(s))
	b := make([]byte, 2+2*len(u))
	b[0], b[1] = 0xFF, 0xFE
	for i, c := range u {
		b[2+2*i], b[3+2*i] = byte(c), byte(c>>8)
	}
	return b
}

func currentUser() string {
	u, err := windows.GetCurrentProcessToken().GetTokenUser()
	if err != nil {
		return "?"
	}
	account, domain, _, err := u.User.Sid.LookupAccount("")
	if err != nil {
		return u.User.Sid.String()
	}
	return domain + `\` + account
}

func randomPassword() (string, error) {
	b := make([]byte, 24)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	// Mixed case, digits and symbols so it passes any local password policy.
	return "Fr1!" + base64.RawURLEncoding.EncodeToString(b), nil
}

func powershell(script string, env []string) *exec.Cmd {
	cmd := command("powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script)
	cmd.Env = append(os.Environ(), env...)
	return cmd
}

func command(name string, args ...string) *exec.Cmd {
	cmd := exec.Command(name, args...)
	hideWindow(cmd)
	return cmd
}

// grantRight gives an account a user right (here "Log on as a batch job", which a scheduled task
// that runs with a stored password needs) through the LSA API.
func grantRight(sid *windows.SID, right string) error {
	advapi := windows.NewLazySystemDLL("advapi32.dll")
	open := advapi.NewProc("LsaOpenPolicy")
	add := advapi.NewProc("LsaAddAccountRights")
	closeP := advapi.NewProc("LsaClose")
	toWin := advapi.NewProc("LsaNtStatusToWinError")

	type objectAttributes struct {
		Length                   uint32
		RootDirectory            uintptr
		ObjectName               uintptr
		Attributes               uint32
		SecurityDescriptor       uintptr
		SecurityQualityOfService uintptr
	}
	type unicodeString struct {
		Length        uint16
		MaximumLength uint16
		Buffer        *uint16
	}
	const policyCreateAccount, policyLookupNames = 0x10, 0x800
	var attrs objectAttributes
	attrs.Length = uint32(unsafe.Sizeof(attrs))
	var policy uintptr
	if st, _, _ := open.Call(0, uintptr(unsafe.Pointer(&attrs)), policyCreateAccount|policyLookupNames, uintptr(unsafe.Pointer(&policy))); st != 0 {
		code, _, _ := toWin.Call(st)
		return fmt.Errorf("LsaOpenPolicy: %w", windows.Errno(code))
	}
	defer closeP.Call(policy)
	buf, _ := windows.UTF16FromString(right)
	us := unicodeString{Length: uint16(2 * (len(buf) - 1)), MaximumLength: uint16(2 * len(buf)), Buffer: &buf[0]}
	if st, _, _ := add.Call(policy, uintptr(unsafe.Pointer(sid)), uintptr(unsafe.Pointer(&us)), 1); st != 0 {
		code, _, _ := toWin.Call(st)
		return fmt.Errorf("LsaAddAccountRights: %w", windows.Errno(code))
	}
	return nil
}
