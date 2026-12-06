//go:build windows

package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"syscall"
	"time"

	"golang.org/x/sys/windows"
)

// Updating from the app, without reinstalling by hand:
//
//  1. `app update-check` (anyone): is a newer release published?
//  2. `app update --pid <app>` (admin, UAC): looks the release up again itself (it doesn't take
//     a file or URL from the caller), downloads its frc190-training-setup.exe into the
//     admin-only data folder, checks its SHA-256, and starts a copy of this exe as
//     `install-update`, then answers. The app quits.
//  3. `install-update` waits for the app to close (the setup replaces its files and this exe's),
//     updates WSL itself (wsl --update), then runs the setup with a progress bar: it upgrades the
//     installed setup and its .msi in place (one entry in Installed apps), which stops the server,
//     replaces everything and starts it again. Then it opens the app again.

var updatesDir = filepath.Join(dataDir, "updates")

var httpClient = &http.Client{Timeout: 30 * time.Second}

func checkForUpdate() (updateInfo, error) {
	req, err := http.NewRequest("GET", releasesURL, nil)
	if err != nil {
		return updateInfo{}, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "frc190-training-launcher")
	resp, err := httpClient.Do(req)
	if err != nil {
		return updateInfo{}, fmt.Errorf("can't reach GitHub to check for updates: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return updateInfo{}, fmt.Errorf("GitHub answered %s when checking for updates", resp.Status)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	if err != nil {
		return updateInfo{}, err
	}
	return pickUpdate(body, version)
}

// beginUpdate is `app update` (elevated). It returns the version being installed.
func beginUpdate(appPID int) (string, error) {
	info, err := checkForUpdate()
	if err != nil {
		return "", err
	}
	if !info.Available {
		return "", fmt.Errorf("already up to date (%s)", info.Current)
	}
	if err := os.MkdirAll(updatesDir, 0o755); err != nil {
		return "", err
	}
	setup := filepath.Join(updatesDir, "frc190-training-setup-"+info.Latest+".exe")
	if err := download(info.setup.URL, setup, info.sha256); err != nil {
		return "", err
	}
	// Run the installer from a copy of this exe: the update replaces the original.
	self, err := os.Executable()
	if err != nil {
		return "", err
	}
	helper := filepath.Join(updatesDir, "frc190-update.exe")
	if err := copyFile(self, helper); err != nil {
		return "", err
	}
	cmd := exec.Command(helper, "install-update", setup, strconv.Itoa(appPID), installDir())
	// Detached: it must outlive this process and the app that asked for it.
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: windows.CREATE_NEW_PROCESS_GROUP | windows.DETACHED_PROCESS}
	if err := cmd.Start(); err != nil {
		return "", err
	}
	_ = cmd.Process.Release()
	return info.Latest, nil
}

// download saves url to dest if its SHA-256 matches; dest is only ever a checked file.
func download(url, dest, wantSHA256 string) error {
	client := &http.Client{Timeout: 30 * time.Minute} // ~200 MB on a slow event network
	resp, err := client.Get(url)
	if err != nil {
		return fmt.Errorf("download failed: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("download failed: %s", resp.Status)
	}
	tmp := dest + ".part"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	h := sha256.New()
	_, err = io.Copy(io.MultiWriter(f, h), resp.Body)
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(tmp)
		return fmt.Errorf("download failed: %w", err)
	}
	if got := hex.EncodeToString(h.Sum(nil)); got != wantSHA256 {
		os.Remove(tmp)
		return fmt.Errorf("the download is damaged (SHA-256 %s, expected %s); try again", got, wantSHA256)
	}
	os.Remove(dest)
	return os.Rename(tmp, dest)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

// installUpdate is `install-update <setup exe> <app pid> <install dir>`, run detached and
// elevated by beginUpdate from the copy in updates\. Its log is logs\update.log (the setup's,
// with its .msi's, is setup-update*.log next to it).
func installUpdate(args []string) error {
	if len(args) != 3 {
		return errors.New("usage: install-update <setup exe> <app pid> <install dir>")
	}
	setup, dir := args[0], args[2]
	logf, err := openLog("update.log")
	if err != nil {
		return err
	}
	defer logf.Close()
	logger := log.New(logf, "", log.LstdFlags)

	if pid, err := strconv.Atoi(args[1]); err == nil && pid > 0 {
		logger.Printf("waiting for the app (pid %d) to close", pid)
		if h, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(pid)); err == nil {
			_, _ = windows.WaitForSingleObject(h, 60_000)
			windows.CloseHandle(h)
		}
	}
	updateWSL(logger)
	logger.Printf("installing %s", setup)
	// /passive: a progress bar and no questions. /norestart: never reboot Windows by itself.
	cmd := exec.Command(setup, "/passive", "/norestart", "/log", filepath.Join(logDir, "setup-update.log"))
	err = cmd.Run()
	code := -1
	if cmd.ProcessState != nil {
		code = cmd.ProcessState.ExitCode()
	}
	switch code {
	case 0:
		logger.Printf("installed")
	case 3010:
		logger.Printf("installed; Windows needs a restart to finish")
	default:
		logger.Printf("the setup failed (exit %d, %v): see logs\\setup-update*.log", code, err)
	}
	if code == 0 || code == 3010 {
		os.Remove(setup)
	}

	// Open the app again for the person who asked. Through explorer.exe, which hands it to the
	// desktop shell: started directly it would run as administrator, like this process.
	app := filepath.Join(dir, "app", "frc190-training-app.exe")
	if _, err := os.Stat(app); err == nil {
		if err := exec.Command("explorer.exe", app).Start(); err != nil {
			logger.Printf("couldn't reopen the app: %v", err)
		}
	}
	if code != 0 && code != 3010 {
		return fmt.Errorf("the setup exited with %d", code)
	}
	return nil
}

// updateWSL brings WSL itself (Microsoft's part: the kernel and wsl.exe) up to date. The setup
// .exe installs a pinned version once and nothing else updates it; an old WSL is the kind of
// thing that breaks quietly. The server is stopped first (an update restarts WSL); the setup
// starts it again. Failing here doesn't stop the update: WSL keeps working on its current version.
func updateWSL(logger *log.Logger) {
	logger.Printf("stopping the server to update WSL")
	if err := stopAndWait(); err != nil {
		logger.Printf("couldn't stop the server (%v); the setup stops it, skipping the WSL update", err)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	defer cancel()
	// --web-download: from GitHub, not the Microsoft Store (which pit computers may not have).
	cmd := exec.CommandContext(ctx, "wsl.exe", "--update", "--web-download")
	hideWindow(cmd)
	out, err := cmd.CombinedOutput()
	if err != nil {
		logger.Printf("wsl --update failed (%v), continuing: %s", err, cleanWSLOutput(out))
		return
	}
	logger.Printf("wsl --update: %s", cleanWSLOutput(out))
}
