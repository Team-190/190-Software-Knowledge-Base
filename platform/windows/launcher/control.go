//go:build windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/windows"
)

// Autostart is a marker rather than disabling the task: a disabled task can't be started by hand
// either. With no-autostart present, a boot-time run exits at once unless `start` left a
// start-once pass.
var (
	noAutostart = filepath.Join(dataDir, "no-autostart")
	startOnce   = filepath.Join(controlDir, "start-once")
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
		if err := os.Remove(noAutostart); err != nil && !os.IsNotExist(err) {
			return err
		}
		fmt.Println("The server will start automatically when the computer boots.")
		return nil
	}
	if err := os.WriteFile(noAutostart, nil, 0o644); err != nil {
		return err
	}
	fmt.Println("The server will no longer start at boot. Use Start to run it by hand, Enable to undo.")
	return nil
}

// autostartAllowed is checked by `run`: false means this is a boot-time start that should not happen.
func autostartAllowed() bool {
	if _, err := os.Stat(startOnce); err == nil {
		_ = os.Remove(startOnce)
		return true
	}
	_, err := os.Stat(noAutostart)
	return os.IsNotExist(err)
}

func status() error {
	out, err := schtasks("/Query", "/TN", taskName, "/FO", "LIST")
	state := "unknown (run as admin to see)"
	if err == nil {
		for _, line := range strings.Split(out, "\n") {
			if k, v, ok := strings.Cut(line, ":"); ok && strings.TrimSpace(k) == "Status" {
				state = strings.TrimSpace(v)
			}
		}
	}
	auto := "yes"
	if _, err := os.Stat(noAutostart); err == nil {
		auto = "no (disabled)"
	}
	fmt.Printf("Server task:     %s\nStarts at boot:  %s\nConfig folder:   %s\nLogs:            %s\n", state, auto, dataDir, logDir)
	return nil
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

// pauseIfDoubleClicked keeps the window open when started from a Start-menu shortcut (the console
// was created just for this process), so the message can be read.
func pauseIfDoubleClicked() {
	proc := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetConsoleProcessList")
	var ids [2]uint32
	n, _, _ := proc.Call(uintptr(unsafePointer(&ids[0])), 2)
	if n == 1 && len(os.Args) > 1 && os.Args[1] != "run" && os.Args[1] != "setup" && os.Args[1] != "uninstall" {
		fmt.Print("\nPress Enter to close.")
		done := make(chan struct{})
		go func() { var b [1]byte; _, _ = os.Stdin.Read(b[:]); close(done) }()
		select {
		case <-done:
		case <-time.After(5 * time.Minute):
		}
	}
}
