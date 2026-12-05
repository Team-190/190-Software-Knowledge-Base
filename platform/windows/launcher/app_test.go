//go:build windows

package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"unsafe"
)

func TestShellExecuteInfoLayout(t *testing.T) {
	// SHELLEXECUTEINFOW is 112 bytes on 64-bit Windows; a wrong layout makes ShellExecuteExW fail.
	if got := unsafe.Sizeof(shellExecuteInfo{}); got != 112 {
		t.Fatalf("sizeof(shellExecuteInfo) = %d, want 112", got)
	}
}

func appResult(t *testing.T, args ...string) (appReply, int) {
	t.Helper()
	res := filepath.Join(t.TempDir(), "result.json")
	code := appMain(append(args, "--result", res))
	b, err := os.ReadFile(res)
	if err != nil {
		t.Fatal(err)
	}
	var r appReply
	if err := json.Unmarshal(b, &r); err != nil {
		t.Fatalf("not JSON: %s", b)
	}
	return r, code
}

func TestAppUnknownOp(t *testing.T) {
	r, code := appResult(t, "nope")
	if r.OK || code != 1 || r.Error == "" {
		t.Fatalf("got %+v, exit %d", r, code)
	}
}

func TestAppStatusNeedsNoAdmin(t *testing.T) {
	r, code := appResult(t, "status")
	if !r.OK || code != 0 || r.Status == nil {
		t.Fatalf("got %+v, exit %d", r, code)
	}
	if r.Status.Autostart == nil {
		t.Error("autostart unknown on a machine without the server installed")
	}
}

func TestAppReplyJSONShape(t *testing.T) {
	// The app (platform/desktop/lib/backend/windows_backend.dart) reads these names.
	b, _ := json.Marshal(appReply{OK: true, Status: &appStatus{Task: "Running", RestartPending: true}})
	var m map[string]any
	_ = json.Unmarshal(b, &m)
	s := m["status"].(map[string]any)
	for _, k := range []string{"task", "autostart", "restartPending", "wslInstalled"} {
		if _, ok := s[k]; !ok {
			t.Errorf("status has no %q: %s", k, b)
		}
	}
	if _, ok := m["error"]; ok {
		t.Errorf("error should be left out when empty: %s", b)
	}
}

func TestWriteEnvFrom(t *testing.T) {
	old := dataDir
	dataDir = t.TempDir()
	defer func() { dataDir = old }()
	in := filepath.Join(t.TempDir(), "in.env")
	_ = os.WriteFile(in, []byte("WSL_MEMORY=4GB\r\n"), 0o600)
	if err := writeEnvFrom(in); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(filepath.Join(dataDir, ".env")); string(b) != "WSL_MEMORY=4GB\r\n" {
		t.Fatalf(".env = %q", b)
	}
	big := filepath.Join(t.TempDir(), "big.env")
	_ = os.WriteFile(big, make([]byte, 70*1024), 0o600)
	if writeEnvFrom(big) == nil {
		t.Fatal("a 70 KB settings file was accepted")
	}
}
