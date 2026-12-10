//go:build windows

package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The FRC 190 Training Server app (platform/desktop) runs
//
//	frc190-training.exe app <op> [--in <file>]
//
// and reads one line of JSON from stdout: {"ok": true, ...} or {"ok": false, "error": "...",
// "cancelled": true when the UAC prompt was dismissed}. Ops that need admin relaunch this exe
// elevated (one UAC prompt), wait for it, and pass on its answer, which the elevated copy writes to
// a file (--result) because it can't share our stdout.

type appReply struct {
	OK        bool        `json:"ok"`
	Error     string      `json:"error,omitempty"`
	Cancelled bool        `json:"cancelled,omitempty"`
	Output    string      `json:"output,omitempty"`
	Status    *appStatus  `json:"status,omitempty"`
	Update    *updateInfo `json:"update,omitempty"`
	// ByServer: `update` handed the install to the running server (no UAC), which warns the IDE,
	// installs it and starts again; the app stays open until the install closes it.
	ByServer bool `json:"byServer,omitempty"`
}

type appStatus struct {
	// The startup task's state from schtasks: Running, Ready, Disabled, or "" when unknown.
	Task           string `json:"task"`
	Autostart      *bool  `json:"autostart"`
	RestartPending bool   `json:"restartPending"`
	WSLInstalled   bool   `json:"wslInstalled"`
	// The version an automatic update is installing now (run.go autoUpdate), or "".
	Updating string `json:"updating,omitempty"`
}

type appOp struct {
	admin bool
	run   func(in string) (appReply, error)
}

// errNeedsAdmin from an op run without admin rights: appMain then runs it again elevated (UAC).
// For ops that usually work without admin (start, restart, update) but not always.
var errNeedsAdmin = errors.New("this needs administrator rights")

func elevated() bool { return windows.GetCurrentProcessToken().IsElevated() }

// orAdmin turns a failure into errNeedsAdmin when not elevated, so it's retried with UAC.
func orAdmin(err error) error {
	if err != nil && !elevated() {
		return errNeedsAdmin
	}
	return err
}

// appPID is --pid: the app's process, which `update` waits for to close before installing.
var appPID int

var appOps = map[string]appOp{
	"status": {false, func(string) (appReply, error) { s := appStatusNow(); return appReply{Status: &s}, nil }},
	"stop":   {false, func(string) (appReply, error) { return appReply{}, stop() }},
	// Any signed-in user may run the startup task (taskSDDL); if Windows refuses, UAC.
	"start": {false, func(string) (appReply, error) { return appReply{}, orAdmin(start()) }},
	"restart": {false, func(string) (appReply, error) {
		if err := stopAndWait(); err != nil {
			return appReply{}, err
		}
		return appReply{}, orAdmin(start())
	}},
	"enable": {false, func(string) (appReply, error) { return appReply{}, setAutostart(true) }},
	"disable": {false, func(string) (appReply, error) {
		if err := setAutostart(false); err != nil {
			return appReply{}, err
		}
		return appReply{}, stop()
	}},
	"setup-code": {false, func(string) (appReply, error) {
		code, err := waitForSetupCode()
		return appReply{Output: code}, err
	}},
	"env-get": {false, func(string) (appReply, error) {
		b, err := os.ReadFile(filepath.Join(dataDir, ".env"))
		if os.IsNotExist(err) {
			b, err = os.ReadFile(filepath.Join(installDir(), "env.example"))
		}
		return appReply{Output: string(b)}, err
	}},
	"update-check": {false, func(string) (appReply, error) {
		info, err := checkForUpdate()
		return appReply{Update: &info}, err
	}},
	// The server installs it (its account is an administrator): the same path as an automatic
	// update, so only ever the newest checked release. If it's stopped, this starts it, and it
	// installs before starting anything else (run.go).
	"update": {false, func(string) (appReply, error) {
		if !elevated() {
			info, err := checkForUpdate()
			if err != nil {
				return appReply{}, err
			}
			if !info.Available {
				return appReply{}, fmt.Errorf("already up to date (%s)", info.Current)
			}
			if err := os.WriteFile(updateNow, nil, 0o644); err != nil {
				return appReply{}, fmt.Errorf("asking the server to update: %w", err)
			}
			if !taskRunning() {
				if err := start(); err != nil {
					_ = os.Remove(updateNow)
					return appReply{}, errNeedsAdmin
				}
			}
			return appReply{Output: info.Latest, ByServer: true}, nil
		}
		v, err := beginUpdate(appPID)
		return appReply{Output: v}, err
	}},
	"env-set": {false, func(in string) (appReply, error) {
		if in == "" {
			return appReply{}, errors.New("env-set needs --in <file>")
		}
		return appReply{}, writeEnvFrom(in)
	}},
}

// appMain handles `app <op> [--in file] [--result file]` and returns the exit code.
func appMain(args []string) int {
	var op, in, result string
	for i := 0; i < len(args); i++ {
		switch {
		case args[i] == "--in" && i+1 < len(args):
			i++
			in = args[i]
		case args[i] == "--result" && i+1 < len(args):
			i++
			result = args[i]
		case args[i] == "--pid" && i+1 < len(args):
			i++
			appPID, _ = strconv.Atoi(args[i])
		case op == "":
			op = args[i]
		}
	}
	// What the ops print for people (start() says "Starting...") isn't part of the answer.
	out := os.Stdout
	if null, err := os.OpenFile(os.DevNull, os.O_WRONLY, 0); err == nil {
		os.Stdout = null
		defer func() { os.Stdout = out; null.Close() }()
	}

	reply := func() appReply {
		o, ok := appOps[op]
		if !ok {
			return appReply{Error: fmt.Sprintf("unknown app op %q", op)}
		}
		if o.admin && !elevated() {
			return runElevated(op, in)
		}
		r, err := o.run(in)
		if errors.Is(err, errNeedsAdmin) && !elevated() {
			return runElevated(op, in)
		}
		if err != nil {
			return appReply{Error: err.Error()}
		}
		r.OK = true
		return r
	}()

	b, _ := json.Marshal(reply)
	if result != "" {
		_ = os.WriteFile(result, b, 0o600)
	} else if out != nil {
		fmt.Fprintln(out, string(b))
	}
	if !reply.OK {
		return 1
	}
	return 0
}

// appStatusNow is what the app polls every few seconds, without admin rights.
func appStatusNow() appStatus {
	s := appStatus{Task: taskState(), RestartPending: restartPending(), WSLInstalled: true}
	if s.Task != "Running" {
		s.WSLInstalled = wslInstalled() // runs wsl.exe: only worth it when it isn't running
	}
	s.Autostart = autostartSetting()
	if b, err := os.ReadFile(updatePending); err == nil {
		s.Updating = strings.TrimSpace(string(b))
	}
	return s
}

// taskState is the startup task's Status from schtasks (everyone can read the task), or "".
func taskState() string {
	out, err := schtasks("/Query", "/TN", taskName, "/FO", "LIST")
	if err != nil {
		return ""
	}
	for _, line := range strings.Split(out, "\n") {
		if k, v, ok := strings.Cut(line, ":"); ok && strings.TrimSpace(k) == "Status" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

// autostartSetting reads the no-autostart marker. Only admins can see into the data folder, so
// for everyone else setAutostart keeps a copy of the setting in control\, which they can read.
func autostartSetting() *bool {
	_, err := os.Stat(autostartOff)
	if err != nil && !os.IsNotExist(err) {
		return nil
	}
	on := os.IsNotExist(err)
	if on {
		// An older install's setting, until run() moves it (only admins can see it).
		if _, err := os.Stat(legacyNoAutostart); err == nil {
			on = false
		}
	}
	return &on
}

func writeEnvFrom(in string) error {
	b, err := os.ReadFile(in)
	if err != nil {
		return err
	}
	if len(b) > 64*1024 {
		return errors.New("the settings file is too big")
	}
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return err
	}
	// Replace in place (not rename) so the file keeps the folder's permissions.
	return os.WriteFile(filepath.Join(dataDir, ".env"), b, 0o644)
}

// runElevated relaunches `app <op>` as administrator (UAC), hidden, waits, and returns its answer.
func runElevated(op, in string) appReply {
	f, err := os.CreateTemp("", "frc190-app-*.json")
	if err != nil {
		return appReply{Error: err.Error()}
	}
	result := f.Name()
	f.Close()
	defer os.Remove(result)

	args := []string{"app", op, "--result", result}
	if in != "" {
		args = append(args, "--in", in)
	}
	if appPID > 0 {
		args = append(args, "--pid", strconv.Itoa(appPID))
	}
	quoted := make([]string, len(args))
	for i, a := range args {
		quoted[i] = syscall.EscapeArg(a)
	}
	exe, err := os.Executable()
	if err != nil {
		return appReply{Error: err.Error()}
	}
	code, err := shellExecuteAndWait("runas", exe, strings.Join(quoted, " "), filepath.Dir(exe))
	if errors.Is(err, windows.ERROR_CANCELLED) {
		return appReply{Error: "cancelled", Cancelled: true}
	}
	if err != nil {
		return appReply{Error: "this needs administrator rights: " + err.Error()}
	}
	var r appReply
	b, _ := os.ReadFile(result)
	if json.Unmarshal(b, &r) != nil {
		return appReply{Error: fmt.Sprintf("the administrator copy exited with %d and no answer", code)}
	}
	return r
}

// shellExecuteInfo is SHELLEXECUTEINFOW (golang.org/x/sys/windows has ShellExecute only).
type shellExecuteInfo struct {
	cbSize      uint32
	fMask       uint32
	hwnd        uintptr
	verb        *uint16
	file        *uint16
	parameters  *uint16
	directory   *uint16
	show        int32
	instApp     uintptr
	idList      uintptr
	class       *uint16
	keyClass    uintptr
	hotKey      uint32
	iconMonitor uintptr
	process     windows.Handle
}

const (
	seeMaskNoCloseProcess = 0x00000040
	seeMaskNoAsync        = 0x00000100
)

var procShellExecuteExW = windows.NewLazySystemDLL("shell32.dll").NewProc("ShellExecuteExW")

func shellExecuteAndWait(verb, file, params, dir string) (uint32, error) {
	info := shellExecuteInfo{fMask: seeMaskNoCloseProcess | seeMaskNoAsync, show: windows.SW_HIDE}
	info.cbSize = uint32(unsafe.Sizeof(info))
	info.verb, _ = windows.UTF16PtrFromString(verb)
	info.file, _ = windows.UTF16PtrFromString(file)
	info.parameters, _ = windows.UTF16PtrFromString(params)
	info.directory, _ = windows.UTF16PtrFromString(dir)
	if r, _, err := procShellExecuteExW.Call(uintptr(unsafe.Pointer(&info))); r == 0 {
		return 0, err
	}
	if info.process == 0 {
		return 0, errors.New("no process")
	}
	defer windows.CloseHandle(info.process)
	if _, err := windows.WaitForSingleObject(info.process, windows.INFINITE); err != nil {
		return 0, err
	}
	var code uint32
	err := windows.GetExitCodeProcess(info.process, &code)
	return code, err
}

// ensureStdio: this exe is a GUI-subsystem program (so the app can run it without a console
// window flashing up). Started from a console (cmd, PowerShell), print there; started with pipes
// (the app, PowerShell's `| Out-String`), they're used as they are; otherwise output goes nowhere.
func ensureStdio() {
	if os.Stdout != nil && validHandle(windows.STD_OUTPUT_HANDLE) {
		if os.Stderr == nil || !validHandle(windows.STD_ERROR_HANDLE) {
			os.Stderr = os.Stdout
		}
		return
	}
	attach := windows.NewLazySystemDLL("kernel32.dll").NewProc("AttachConsole")
	const attachParentProcess = ^uintptr(0) // (DWORD)-1
	if r, _, _ := attach.Call(attachParentProcess); r != 0 {
		if f, err := os.OpenFile("CONOUT$", os.O_WRONLY, 0); err == nil {
			os.Stdout, os.Stderr = f, f
			fmt.Println()
			return
		}
	}
	if null, err := os.OpenFile(os.DevNull, os.O_WRONLY, 0); err == nil {
		os.Stdout, os.Stderr = null, null
	}
}

func validHandle(std uint32) bool {
	h, err := windows.GetStdHandle(std)
	return err == nil && h != 0 && h != windows.InvalidHandle
}
