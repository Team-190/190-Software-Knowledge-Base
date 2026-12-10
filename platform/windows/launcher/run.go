//go:build windows

package main

import (
	"bufio"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// run is what the startup task runs, as frc190svc. It keeps the stack up until a stop request.
func run() error {
	logf, err := openLog("launcher.log")
	if err != nil {
		return err
	}
	defer logf.Close()
	// Everything goes in server.log (the app's Logs page): the launcher's own lines, and below,
	// the server stack's output. launcher.log keeps just the launcher's, as before.
	serverLog, err := openLog("server.log")
	if err != nil {
		return err
	}
	defer serverLog.Close()
	logger := log.New(io.MultiWriter(os.Stdout, logf, serverLog), "launcher: ", log.LstdFlags)
	_ = os.Remove(stopFlag)
	if !autostartAllowed() {
		logger.Printf("autostart is off (frc190-training.exe enable turns it back on); not starting")
		return nil
	}

	// Nothing to wait for: until the setup page has been used, the server serves only that page.
	if err := os.MkdirAll(stateDir, 0o755); err != nil {
		return err
	}

	if err := writeWSLConfig(logger); err != nil {
		logger.Printf("warning: could not write .wslconfig: %v", err)
	}

	if restartPending() {
		logger.Printf("Windows must restart before WSL works (a feature was just turned on); the server starts by itself after the restart")
		return nil
	}
	if !wslInstalled() {
		logger.Printf("cannot start: WSL isn't installed. Install with frc190-training-setup.exe (it includes WSL)")
		return fmt.Errorf("WSL isn't installed")
	}
	if err := ensureDistro(logger); err != nil {
		logger.Printf("cannot start: %v", err)
		return err
	}

	cfg, state := linuxPath(dataDir), linuxPath(stateDir)
	backoff := 10 * time.Second
	for {
		logger.Printf("starting the server stack")
		cmd := wsl("-d", distroName, "-u", "root", "--", "/opt/frc190/platform/start.sh", cfg, state)
		cmd.Stdout, cmd.Stderr = serverLog, serverLog
		if err := cmd.Start(); err != nil {
			return fmt.Errorf("starting wsl: %w", err)
		}
		done := make(chan error, 1)
		go func() { done <- cmd.Wait() }()
		started := time.Now()

		stopped := false
	wait:
		for {
			select {
			case err := <-done:
				logger.Printf("server stack exited: %v", err)
				break wait
			case <-time.After(2 * time.Second):
				if _, err := os.Stat(stopFlag); err == nil {
					stopped = true
					break wait
				}
			}
		}

		if stopped {
			logger.Printf("stop requested; shutting down")
			shutdown(logger)
			select {
			case <-done:
			case <-time.After(30 * time.Second):
				_ = cmd.Process.Kill()
			}
			_ = os.Remove(stopFlag)
			logger.Printf("stopped")
			return nil
		}
		// Crashed: restart, backing off if it keeps dying quickly.
		if time.Since(started) > 5*time.Minute {
			backoff = 10 * time.Second
		} else if backoff < 5*time.Minute {
			backoff *= 2
		}
		logger.Printf("restarting in %s (see logs\\server.log)", backoff)
		deadline := time.Now().Add(backoff)
		for time.Now().Before(deadline) {
			if _, err := os.Stat(stopFlag); err == nil {
				_ = os.Remove(stopFlag)
				shutdown(logger)
				return nil
			}
			time.Sleep(2 * time.Second)
		}
	}
}

func shutdown(logger *log.Logger) {
	out, err := wsl("-d", distroName, "-u", "root", "--", "/opt/frc190/platform/stop.sh").CombinedOutput()
	if err != nil {
		logger.Printf("stop.sh: %v: %s", err, out)
	}
	if out, err := wsl("--terminate", distroName).CombinedOutput(); err != nil {
		logger.Printf("wsl --terminate: %v: %s", err, out)
	}
	// WSL keeps the (per-user) VM up for about a minute after the distro stops, holding its disk.
	// This account runs nothing else in WSL, so shut its VM down now: frees the memory at once,
	// and lets an uninstall or upgrade delete or replace the disk.
	if out, err := wsl("--shutdown").CombinedOutput(); err != nil {
		logger.Printf("wsl --shutdown: %v: %s", err, out)
	}
}

// ensureDistro imports the bundled distro, or re-imports it when the installed one is from an
// older installer. Re-importing loses the server's working copies of student repos, which is
// safe: every student's work is in their GitHub repo, and the server clones it again.
func ensureDistro(logger *log.Logger) error {
	tarball := filepath.Join(installDir(), "frc190-wsl.tar")
	want, err := fileStamp(tarball)
	if err != nil {
		return fmt.Errorf("bundled distro missing (%s): reinstall", tarball)
	}
	marker := filepath.Join(wslDir, "imported-from")
	have, _ := os.ReadFile(marker)
	registered := distroRegistered()
	if registered && strings.TrimSpace(string(have)) == want {
		return nil
	}
	if registered {
		logger.Printf("a new version was installed; replacing the WSL distro")
		if out, err := wsl("--unregister", distroName).CombinedOutput(); err != nil {
			return fmt.Errorf("wsl --unregister: %v: %s", err, out)
		}
	}
	logger.Printf("importing the WSL distro (first start takes a few minutes)")
	target := filepath.Join(wslDir, distroName)
	if err := os.MkdirAll(target, 0o755); err != nil {
		return err
	}
	if out, err := wsl("--import", distroName, target, tarball, "--version", "2").CombinedOutput(); err != nil {
		return fmt.Errorf("wsl --import: %v: %s", err, out)
	}
	return os.WriteFile(marker, []byte(want), 0o644)
}

func distroRegistered() bool {
	out, err := wsl("--list", "--quiet").Output()
	if err != nil {
		return false
	}
	for _, line := range strings.Split(cleanWSLOutput(out), "\n") {
		if strings.EqualFold(strings.TrimSpace(line), distroName) {
			return true
		}
	}
	return false
}

// writeWSLConfig caps the WSL2 VM with WSL_MEMORY / WSL_PROCESSORS from .env. .wslconfig is per
// Windows user, and only frc190svc runs WSL, so this only affects the training server.
func writeWSLConfig(logger *log.Logger) error {
	env := readEnv(filepath.Join(dataDir, ".env"))
	mem, cpus := env["WSL_MEMORY"], env["WSL_PROCESSORS"]
	if mem == "" && cpus == "" {
		return nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	var b strings.Builder
	b.WriteString("[wsl2]\n")
	if mem != "" {
		fmt.Fprintf(&b, "memory=%s\n", mem)
	}
	if cpus != "" {
		fmt.Fprintf(&b, "processors=%s\n", cpus)
	}
	logger.Printf("WSL limits: memory=%s processors=%s", mem, cpus)
	return os.WriteFile(filepath.Join(home, ".wslconfig"), []byte(b.String()), 0o644)
}

func readEnv(path string) map[string]string {
	env := map[string]string{}
	f, err := os.Open(path)
	if err != nil {
		return env
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		if k, v, ok := strings.Cut(line, "="); ok {
			env[strings.TrimSpace(k)] = strings.Trim(strings.TrimSpace(v), `"`)
		}
	}
	return env
}

// wsl runs wsl.exe with UTF-8 output (it prints UTF-16 otherwise).
func wsl(args ...string) *exec.Cmd {
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "wsl.exe"), args...)
	cmd.Env = append(os.Environ(), "WSL_UTF8=1")
	hideWindow(cmd)
	return cmd
}

func cleanWSLOutput(b []byte) string {
	return strings.ReplaceAll(string(b), "\x00", "")
}

// linuxPath turns C:\ProgramData\FRC190Training into /mnt/c/ProgramData/FRC190Training.
func linuxPath(p string) string {
	vol := filepath.VolumeName(p)
	rest := strings.ReplaceAll(strings.TrimPrefix(p, vol), `\`, "/")
	return "/mnt/" + strings.ToLower(strings.TrimSuffix(vol, ":")) + rest
}

func fileStamp(path string) (string, error) {
	st, err := os.Stat(path)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%d-%d", st.Size(), st.ModTime().Unix()), nil
}

// openLog appends to logs\<name>, starting over when it passes 10 MB.
func openLog(name string) (*os.File, error) {
	if err := os.MkdirAll(logDir, 0o755); err != nil {
		return nil, err
	}
	path := filepath.Join(logDir, name)
	if st, err := os.Stat(path); err == nil && st.Size() > 10<<20 {
		_ = os.Rename(path, path+".old")
	}
	return os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
}
