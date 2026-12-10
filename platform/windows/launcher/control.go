//go:build windows

package main

import (
	"bytes"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/windows"
)

// Autostart is a marker rather than disabling the task: a disabled task can't be started by hand
// either. With autostart-off present, a boot-time run exits at once unless `start` left a
// start-once pass. It lives in control\, so any user can switch it (the app, without UAC).
var (
	autostartOff = filepath.Join(controlDir, "autostart-off")
	startOnce    = filepath.Join(controlDir, "start-once")
	// Where the setting used to live (admin-only); run() moves it to autostartOff.
	legacyNoAutostart = filepath.Join(dataDir, "no-autostart")
)

func start() error {
	_ = os.Remove(stopFlag)
	if err := os.MkdirAll(controlDir, 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(startOnce, nil, 0o644); err != nil {
		return err
	}
	if out, err := schtasks("/Run", "/TN", taskName); err != nil {
		return fmt.Errorf("schtasks /Run: %v: %s", err, out)
	}
	fmt.Println("Starting. The first start after installing takes a few minutes.")
	fmt.Println("Logs: " + logDir)
	return nil
}

// stop works for any user: it leaves a request in control\, which the running server checks
// every 2 seconds.
func stop() error {
	if err := os.WriteFile(stopFlag, nil, 0o644); err != nil {
		return fmt.Errorf("writing the stop request: %w", err)
	}
	fmt.Println("Stop requested. The server shuts down within about 30 seconds.")
	return nil
}

func setAutostart(on bool) error {
	if on {
		if err := os.Remove(autostartOff); err != nil && !os.IsNotExist(err) {
			return err
		}
		_ = os.Remove(legacyNoAutostart) // only an admin can; run() moves it otherwise
		fmt.Println("The server will start automatically when the computer boots.")
		return nil
	}
	_ = os.MkdirAll(controlDir, 0o755)
	if err := os.WriteFile(autostartOff, nil, 0o644); err != nil {
		return err
	}
	fmt.Println("The server will no longer start at boot. Use Start to run it by hand, Enable to undo.")
	return nil
}

// migrateAutostart moves an older install's admin-only setting into control\ (run, as frc190svc).
func migrateAutostart() {
	if _, err := os.Stat(legacyNoAutostart); err == nil {
		_ = os.MkdirAll(controlDir, 0o755)
		if os.WriteFile(autostartOff, nil, 0o644) == nil {
			_ = os.Remove(legacyNoAutostart)
		}
	}
}

// autostartAllowed is checked by `run`: false means this is a boot-time start that should not happen.
func autostartAllowed() bool {
	if _, err := os.Stat(startOnce); err == nil {
		_ = os.Remove(startOnce)
		return true
	}
	_, err := os.Stat(autostartOff)
	return os.IsNotExist(err)
}

func status() error {
	state := taskState()
	if state == "" {
		state = "unknown (run as admin to see)"
	}
	auto := "unknown"
	if a := autostartSetting(); a != nil && *a {
		auto = "yes"
	} else if a != nil {
		auto = "no (disabled)"
	}
	fmt.Printf("Server task:     %s\nStarts at boot:  %s\nSetup:           %s\nConfig folder:   %s\nLogs:            %s\n", state, auto, setupState(), dataDir, logDir)
	return nil
}

// setupState says what the setup page still needs. state\ is readable by admins only.
func setupState() string {
	settings, err := os.ReadFile(filepath.Join(stateDir, "settings.json"))
	if os.IsPermission(err) {
		return "run as admin to see"
	}
	if !strings.Contains(string(settings), `"github"`) {
		return "GitHub not connected (FRC 190 Training Server app: Setup)"
	}
	if st, err := os.Stat(filepath.Join(stateDir, "tunnel", "token")); err != nil || st.Size() == 0 {
		return "tunnel token missing (FRC 190 Training Server app: Setup)"
	}
	return "done"
}

// waitForSetupCode returns the setup code, which the server writes the first time it starts:
// starts the server if needed and waits for it (the first start downloads it: minutes).
func waitForSetupCode() (string, error) {
	if restartPending() {
		return "", fmt.Errorf("Windows needs to restart before the training server can start (WSL was just set up). Restart, wait a few minutes, then try again")
	}
	if !wslInstalled() {
		return "", fmt.Errorf("WSL isn't installed: run frc190-training-setup.exe (it includes WSL), then try again")
	}
	// The copy in control\ (any user); an admin can read the original.
	readCode := func() string {
		for _, f := range []string{setupCodeMirror, filepath.Join(stateDir, "setup-code")} {
			if b, err := os.ReadFile(f); err == nil && len(bytes.TrimSpace(b)) > 0 {
				return string(bytes.TrimSpace(b))
			}
		}
		return ""
	}
	if readCode() == "" {
		if !taskRunning() {
			if err := start(); err != nil {
				return "", err
			}
		}
		fmt.Println("Waiting for the server to start. The first start after installing downloads it: a few minutes.")
		deadline := time.Now().Add(15 * time.Minute)
		for readCode() == "" {
			if time.Now().After(deadline) {
				return "", fmt.Errorf("the server hasn't started after 15 minutes; see %s", logDir)
			}
			time.Sleep(3 * time.Second)
		}
	}
	// The page itself may still be a few seconds behind the code.
	for i := 0; i < 60; i++ {
		if res, err := httpGet("http://localhost:8787/healthz"); err == nil && res {
			break
		}
		time.Sleep(2 * time.Second)
	}
	return readCode(), nil
}

// openSetupPage opens http://localhost:8787/setup with the setup code in the browser. WSL
// forwards the port to this computer's localhost. (The app does this from its Setup page.)
func openSetupPage() error {
	code, err := waitForSetupCode()
	if err != nil {
		return err
	}
	url := "http://localhost:8787/setup?code=" + code
	// explorer.exe hands the link to the signed-in user's browser, not an elevated one.
	if err := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "explorer.exe"), url).Start(); err != nil {
		return err
	}
	fmt.Println("Opened the setup page in your browser. If it didn't open, go to:")
	fmt.Println("  " + url)
	fmt.Println("Anyone with this link can change the setup: don't share it.")
	return nil
}

func httpGet(url string) (bool, error) {
	c := http.Client{Timeout: 3 * time.Second}
	res, err := c.Get(url)
	if err != nil {
		return false, err
	}
	res.Body.Close()
	return res.StatusCode == http.StatusOK, nil
}

func schtasks(args ...string) (string, error) {
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "schtasks.exe"), args...)
	hideWindow(cmd)
	out, err := cmd.CombinedOutput()
	return string(out), err
}

// withAdmin runs f when elevated; otherwise relaunches this command elevated (UAC prompt).
func withAdmin(cmd string, args []string, f func() error) error {
	if windows.GetCurrentProcessToken().IsElevated() {
		return f()
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	params := strings.Join(append([]string{cmd}, args...), " ")
	verb, _ := windows.UTF16PtrFromString("runas")
	file, _ := windows.UTF16PtrFromString(exe)
	p, _ := windows.UTF16PtrFromString(params)
	dir, _ := windows.UTF16PtrFromString(filepath.Dir(exe))
	if err := windows.ShellExecute(0, verb, file, p, dir, windows.SW_NORMAL); err != nil {
		return fmt.Errorf("this needs administrator rights: %w", err)
	}
	os.Exit(0) // the elevated copy shows its own output
	return nil
}

func hideWindow(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: windows.CREATE_NO_WINDOW}
}
