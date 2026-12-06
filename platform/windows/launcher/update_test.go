package main

import "testing"

func TestNewerVersion(t *testing.T) {
	for _, c := range []struct {
		a, b string
		want bool
	}{
		{"1.0.10", "1.0.9", true},
		{"1.0.9", "1.0.10", false},
		{"1.0.5", "1.0.5", false},
		{"1.1.0", "1.0.99", true},
		{"1.0.5", "0.0.0", true},
		{"1.0.5", "dev", true}, // a development build: any release is newer
		{"x", "1.0.0", false},
	} {
		if got := newerVersion(c.a, c.b); got != c.want {
			t.Errorf("newerVersion(%q, %q) = %v, want %v", c.a, c.b, got, c.want)
		}
	}
}

func TestPickUpdate(t *testing.T) {
	sum := "sha256:" + "ab0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcd"[:64]
	listing := `[
	  {"tag_name": "windows-v1.0.300", "assets": [{"name": "frc190-training-setup.exe", "browser_download_url": "https://x/300.exe", "digest": "` + sum + `"}]},
	  {"tag_name": "windows-v1.0.310", "draft": true, "assets": [{"name": "frc190-training-setup.exe", "browser_download_url": "https://x/310.exe", "digest": "` + sum + `"}]},
	  {"tag_name": "windows-v1.0.305", "assets": [{"name": "frc190-training-1.0.305.msi", "browser_download_url": "https://x/305.msi", "digest": "` + sum + `"},
	                                             {"name": "frc190-training-setup.exe", "browser_download_url": "https://x/305.exe", "digest": "` + sum + `"}]},
	  {"tag_name": "windows-v1.0.309", "assets": [{"name": "frc190-training-setup.exe", "browser_download_url": "https://x/309.exe"}]},
	  {"tag_name": "something-else-v9.9.9", "assets": [{"name": "frc190-training-setup.exe", "browser_download_url": "https://x/z.exe", "digest": "` + sum + `"}]}
	]`
	info, err := pickUpdate([]byte(listing), "1.0.301")
	if err != nil {
		t.Fatal(err)
	}
	if info.Latest != "1.0.305" || info.setup.URL != "https://x/305.exe" || !info.Available || len(info.sha256) != 64 {
		t.Fatalf("got %+v", info)
	}
	if info, _ := pickUpdate([]byte(listing), "1.0.305"); info.Available {
		t.Fatalf("same version offered as an update: %+v", info)
	}
	if _, err := pickUpdate([]byte(`[]`), "1.0.1"); err == nil {
		t.Fatal("no releases should be an error")
	}
}
