//go:build windows

package main

import (
	"errors"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/sys/windows"
)

// WSL 2 needs Windows' "Virtual Machine Platform" feature as well as WSL itself. The setup .exe
// (installer/Bundle.wxs) installs WSL from Microsoft's own package and runs `wsl-prereqs` for the
// feature; `setup` (the .msi) checks both again, so the .msi alone still works where WSL is
// already there.

// rebootMarker says Windows must restart before WSL works (a feature was just turned on).
var rebootMarker = filepath.Join(dataDir, "restart-needed")

const exitRebootRequired = 3010 // ERROR_SUCCESS_REBOOT_REQUIRED: what installers return for "done, restart"

// enableVMP turns on Virtual Machine Platform. Returns true when Windows must restart first.
func enableVMP(logger *log.Logger) (bool, error) {
	dism := filepath.Join(os.Getenv("SystemRoot"), "System32", "dism.exe")
	out, err := command(dism, "/online", "/enable-feature", "/featurename:VirtualMachinePlatform", "/all", "/norestart", "/quiet").CombinedOutput()
	var exit *exec.ExitError
	switch {
	case err == nil:
		logger.Printf("Virtual Machine Platform is on")
		return false, nil
	case errors.As(err, &exit) && exit.ExitCode() == exitRebootRequired:
		logger.Printf("Virtual Machine Platform turned on: Windows must restart before the server can start")
		return true, nil
	default:
		return false, fmt.Errorf("turning on Virtual Machine Platform: %v: %s", err, strings.TrimSpace(string(out)))
	}
}

// wslInstalled is true when the WSL package (not just Windows' inbox stub) is installed.
func wslInstalled() bool {
	return wsl("--version").Run() == nil
}

// wslPrereqs is what the setup .exe runs before installing WSL. Exits 3010 when a restart is
// needed, so the setup .exe offers to restart at the end.
func wslPrereqs() error {
	logf, err := openLog("setup.log")
	if err != nil {
		return err
	}
	defer logf.Close()
	logger := log.New(logf, "", log.LstdFlags)
	reboot, err := enableVMP(logger)
	if err != nil {
		logger.Printf("wsl-prereqs FAILED: %v", err)
		return err
	}
	if reboot {
		_ = os.MkdirAll(dataDir, 0o755)
		_ = os.WriteFile(rebootMarker, nil, 0o644)
		os.Exit(exitRebootRequired)
	}
	return nil
}

// restartPending is true while the marker is newer than the last boot (it's cleared once Windows
// has restarted).
func restartPending() bool {
	st, err := os.Stat(rebootMarker)
	if err != nil {
		return false
	}
	booted := time.Now().Add(-windows.DurationSinceBoot())
	if st.ModTime().Before(booted) {
		_ = os.Remove(rebootMarker)
		return false
	}
	return true
}
