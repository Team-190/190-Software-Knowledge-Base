//go:build windows

package main

import (
	"encoding/xml"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode/utf16"
)

func TestLinuxPath(t *testing.T) {
	cases := map[string]string{
		`C:\ProgramData\FRC190Training`: "/mnt/c/ProgramData/FRC190Training",
		`D:\x y\z`:                      "/mnt/d/x y/z",
	}
	for in, want := range cases {
		if got := linuxPath(in); got != want {
			t.Errorf("linuxPath(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestReadEnvHandlesNotepad(t *testing.T) {
	p := filepath.Join(t.TempDir(), ".env")
	// CRLF, comments, blank lines, quotes, and = inside a value.
	content := "# comment\r\nSESSION_SECRET=abc\r\n\r\nWSL_MEMORY=\"6GB\"\r\nTOKEN=a=b=c\r\n"
	if err := os.WriteFile(p, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	env := readEnv(p)
	for k, want := range map[string]string{"SESSION_SECRET": "abc", "WSL_MEMORY": "6GB", "TOKEN": "a=b=c"} {
		if env[k] != want {
			t.Errorf("%s = %q, want %q", k, env[k], want)
		}
	}
	if len(readEnv(filepath.Join(t.TempDir(), "missing"))) != 0 {
		t.Error("missing file should give an empty map")
	}
}

func TestCleanWSLOutput(t *testing.T) {
	// wsl.exe prints UTF-16 when WSL_UTF8 isn't honored.
	u := utf16.Encode([]rune("Ubuntu\r\nFRC190Training\r\n"))
	b := make([]byte, 2*len(u))
	for i, c := range u {
		b[2*i], b[2*i+1] = byte(c), byte(c>>8)
	}
	if got := cleanWSLOutput(b); !strings.Contains(got, "FRC190Training") {
		t.Errorf("cleanWSLOutput = %q", got)
	}
}

func TestTaskXML(t *testing.T) {
	exe := `C:\Program Files\R&D\frc190-training.exe`
	raw := encodeUTF16WithBOM(taskXML(exe))
	if raw[0] != 0xFF || raw[1] != 0xFE {
		t.Fatal("missing UTF-16 LE byte-order mark")
	}
	u := make([]uint16, (len(raw)-2)/2)
	for i := range u {
		u[i] = uint16(raw[2+2*i]) | uint16(raw[3+2*i])<<8
	}
	text := string(utf16.Decode(u))
	var task struct {
		Principal struct {
			UserId    string
			LogonType string
			RunLevel  string
		} `xml:"Principals>Principal"`
		Settings struct {
			ExecutionTimeLimit      string
			MultipleInstancesPolicy string
		}
		SecurityDescriptor string `xml:"RegistrationInfo>SecurityDescriptor"`
		Boot               struct {
			Enabled string
		} `xml:"Triggers>BootTrigger"`
		Exec struct {
			Command   string
			Arguments string
		} `xml:"Actions>Exec"`
	}
	// encoding/xml can't switch to UTF-16 itself; the text is already decoded.
	d := xml.NewDecoder(strings.NewReader(strings.Replace(text, `encoding="UTF-16"`, `encoding="UTF-8"`, 1)))
	if err := d.Decode(&task); err != nil {
		t.Fatalf("task XML doesn't parse: %v", err)
	}
	checks := map[string][2]string{
		"UserId":             {task.Principal.UserId, accountName},
		"LogonType":          {task.Principal.LogonType, "Password"},
		"RunLevel":           {task.Principal.RunLevel, "HighestAvailable"},
		"ExecutionTimeLimit": {task.Settings.ExecutionTimeLimit, "PT0S"},
		"MultipleInstances":  {task.Settings.MultipleInstancesPolicy, "IgnoreNew"},
		"BootTrigger":        {task.Boot.Enabled, "true"},
		"Command":            {task.Exec.Command, exe},
		"Arguments":          {task.Exec.Arguments, "run"},
		"SecurityDescriptor": {task.SecurityDescriptor, taskSDDL},
	}
	for name, c := range checks {
		if c[0] != c[1] {
			t.Errorf("%s = %q, want %q", name, c[0], c[1])
		}
	}
}

func TestAutostartMarkers(t *testing.T) {
	dir := t.TempDir()
	dataDir, controlDir = dir, filepath.Join(dir, "control")
	legacyNoAutostart = filepath.Join(dir, "no-autostart")
	autostartOff = filepath.Join(controlDir, "autostart-off")
	startOnce = filepath.Join(controlDir, "start-once")
	_ = os.MkdirAll(controlDir, 0o755)

	if !autostartAllowed() {
		t.Error("autostart should be on by default")
	}
	if err := setAutostart(false); err != nil {
		t.Fatal(err)
	}
	if autostartAllowed() {
		t.Error("disabled: a boot-time run must not start")
	}
	_ = os.WriteFile(startOnce, nil, 0o644)
	if !autostartAllowed() {
		t.Error("start-once should let one run through")
	}
	if autostartAllowed() {
		t.Error("start-once must be used up")
	}
	if err := setAutostart(true); err != nil {
		t.Fatal(err)
	}
	if !autostartAllowed() {
		t.Error("enabled again")
	}

	// An older install's admin-only marker still counts, and run() moves it into control\.
	_ = os.WriteFile(legacyNoAutostart, nil, 0o644)
	if on := autostartSetting(); on == nil || *on {
		t.Error("the old marker should read as off")
	}
	migrateAutostart()
	if _, err := os.Stat(legacyNoAutostart); !os.IsNotExist(err) {
		t.Error("the old marker should be gone")
	}
	if autostartAllowed() {
		t.Error("still off after moving it")
	}
}

func TestParseSIDLine(t *testing.T) {
	// PowerShell may print warnings first; CRLF line endings.
	out := "WARNING: something\r\nSID=S-1-5-21-1004336348-1177238915-682003330-1001\r\n"
	sid, err := parseSIDLine(out)
	if err != nil {
		t.Fatal(err)
	}
	if got := sid.String(); got != "S-1-5-21-1004336348-1177238915-682003330-1001" {
		t.Errorf("sid = %s", got)
	}
	if _, err := parseSIDLine("no sid here"); err == nil {
		t.Error("missing SID should be an error")
	}
	if _, err := parseSIDLine("SID=\r\n"); err == nil {
		t.Error("an empty SID (no such account) should be an error")
	}
}

func TestRandomPassword(t *testing.T) {
	a, _ := randomPassword()
	b, _ := randomPassword()
	if a == b || len(a) < 20 || !strings.ContainsAny(a, "!") {
		t.Errorf("weak or repeated passwords: %q %q", a, b)
	}
}
