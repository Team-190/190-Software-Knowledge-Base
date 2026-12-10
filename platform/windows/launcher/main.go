//go:build windows

// frc190-training.exe runs the FRC 190 training server on Windows.
//
// WSL can't run as a Windows service account (SYSTEM), so instead of a service the installer
// creates a hidden, non-admin local account (frc190svc) and a Scheduled Task that runs
// `frc190-training.exe run` as that account at startup, whether or not anyone is logged in. `run`
// starts the FRC190Training WSL2 distro, which runs the same docker-compose stack as the Linux
// server (sandboxed student builds included).
//
// Commands:
//
//	run        what the startup task runs (as frc190svc): import the distro if needed, start the
//	           stack, restart it if it dies, and stop cleanly when asked
//	start      start the server now (asks for admin)
//	stop       stop the server (any user: it drops a stop request the running server picks up)
//	enable     start automatically at boot (asks for admin)
//	disable    don't start at boot, and stop it now; for events (asks for admin)
//	status     show whether it is running, whether it's set up and whether it starts at boot
//	setup-page open the setup page (connect GitHub, paste the tunnel token) in the browser (asks for
//	           admin: the link holds the setup code)
//	app        the FRC 190 Training Server app's interface (app.go): JSON answers, UAC when needed
//
// People use the app (platform/desktop, in the Start menu), not these commands: this exe isn't on
// PATH or in the Start menu. It's a GUI-subsystem program so the app can run it without a console
// window flashing up; run from cmd or PowerShell it still prints there.
//
//	setup      installer: create the account and the startup task (admin). --skip-wsl skips
//	           checking/installing WSL (CI runners have none; or install WSL later)
//	wsl-prereqs setup .exe: turn on Virtual Machine Platform (admin); exits 3010 if Windows must
//	           restart
//	uninstall  installer: stop, then remove the task, the account and the distro (admin)
//	stop-wait  installer (upgrades): stop and wait until it has stopped (admin)
//	install-update  `app update` (update_windows.go): install a downloaded .msi once the app has
//	           closed, then reopen the app (admin)
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const (
	taskName    = "FRC190 Training Server"
	distroName  = "FRC190Training"
	accountName = "frc190svc"
)

// Folders under C:\ProgramData\FRC190Training. Only admins and frc190svc can read the top folder
// (state\ holds what the setup page saved: the GitHub App key and the tunnel token); everyone can
// write control\ (the stop request).
var (
	dataDir    = filepath.Join(os.Getenv("ProgramData"), "FRC190Training")
	stateDir   = filepath.Join(dataDir, "state")
	logDir     = filepath.Join(dataDir, "logs")
	controlDir = filepath.Join(dataDir, "control")
	wslDir     = filepath.Join(dataDir, "wsl")
	stopFlag   = filepath.Join(controlDir, "stop")
	// updatePending holds the version an automatic update is installing (control\ is readable by
	// everyone): the app shows "Updating" while it's there.
	updatePending = filepath.Join(controlDir, "update-pending")
	// updateNow is the app's Update button asking the running server to install the newest release
	// now (run.go), so the button needs no admin rights: any user may write control\.
	updateNow = filepath.Join(controlDir, "update-now")
	// setupCodeMirror is a copy of state\setup-code that every user can read, so the app's Unlock
	// setup needs no admin rights (run.go keeps it current). Anyone signed in to this computer can
	// unlock setup: the pit computer's choice, since only the team uses it.
	setupCodeMirror = filepath.Join(controlDir, "setup-code")
)

func installDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(exe)
}

func main() {
	ensureStdio()
	if len(os.Args) < 2 {
		usage()
		os.Exit(2)
	}
	cmd, args := os.Args[1], os.Args[2:]
	var err error
	switch cmd {
	case "app":
		os.Exit(appMain(args))
	case "run":
		err = run()
	case "start":
		err = withAdmin(cmd, args, start)
	case "stop":
		err = stop()
	case "enable":
		err = withAdmin(cmd, args, func() error { return setAutostart(true) })
	case "disable":
		err = withAdmin(cmd, args, func() error {
			if err := setAutostart(false); err != nil {
				return err
			}
			return stop()
		})
	case "status":
		err = status()
	case "setup-page":
		err = withAdmin(cmd, args, openSetupPage)
	case "wsl-prereqs":
		err = withAdmin(cmd, args, wslPrereqs)
	case "stop-wait":
		err = withAdmin(cmd, args, stopAndWait)
	case "setup":
		err = withAdmin(cmd, args, func() error { return setup(args) })
	case "uninstall":
		err = withAdmin(cmd, args, uninstall)
	case "install-update":
		err = installUpdate(args)
	default:
		usage()
		os.Exit(2)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Fprintln(os.Stderr, strings.TrimSpace(`
usage: frc190-training.exe <command>
  (The FRC 190 Training Server app in the Start menu does all of these.)
  setup-page open the setup page (connect GitHub, paste the tunnel token)
  start      start the server now
  stop       stop the server
  enable     start automatically when the computer boots
  disable    don't start at boot (for events), and stop it now
  status     is it running? is it set up? does it start at boot?
  run        (used by the startup task)
  setup, uninstall  (used by the installer)`))
}
