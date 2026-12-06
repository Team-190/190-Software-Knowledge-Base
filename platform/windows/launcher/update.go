package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

// Updates come from this repo's GitHub Releases: CI (.github/workflows/training.yml, job
// windows-release) publishes every main build as the release "windows-v<version>", with
// frc190-training-setup.exe as an asset. GitHub lists each asset's SHA-256 ("digest"), which the
// download is checked against.
//
// Updates install the setup .exe, never the bare .msi: the setup registers itself as the one
// "FRC 190 Training Server" in Installed apps and hides its .msi, so a newer setup replaces the
// older one in place. A bare .msi installed over it would upgrade the files but add a second
// entry, leaving the setup's behind with the old version.
const (
	releasesURL      = "https://api.github.com/repos/Team-190/190-Software-Knowledge-Base/releases?per_page=30"
	releaseTagPrefix = "windows-v"
	setupAssetName   = "frc190-training-setup.exe"
)

// version is this build's version (1.0.<CI run number>), set by platform/windows/build.sh with
// -ldflags "-X main.version=...". The .msi and the setup .exe have the same one.
var version = "0.0.0"

type ghRelease struct {
	TagName    string    `json:"tag_name"`
	Draft      bool      `json:"draft"`
	Prerelease bool      `json:"prerelease"`
	Assets     []ghAsset `json:"assets"`
}

type ghAsset struct {
	Name   string `json:"name"`
	URL    string `json:"browser_download_url"`
	Digest string `json:"digest"` // "sha256:<hex>"
}

// updateInfo is what `app update-check` answers.
type updateInfo struct {
	Current   string `json:"current"`
	Latest    string `json:"latest"`
	Available bool   `json:"available"`

	setup  ghAsset
	sha256 string
}

// pickUpdate finds the newest published Windows release in a GitHub releases listing.
func pickUpdate(listing []byte, current string) (updateInfo, error) {
	var rels []ghRelease
	if err := json.Unmarshal(listing, &rels); err != nil {
		return updateInfo{}, fmt.Errorf("GitHub's release list isn't readable: %w", err)
	}
	info := updateInfo{Current: current}
	for _, r := range rels {
		v, ok := strings.CutPrefix(r.TagName, releaseTagPrefix)
		if !ok || r.Draft || r.Prerelease || !validVersion(v) {
			continue
		}
		if info.Latest != "" && !newerVersion(v, info.Latest) {
			continue
		}
		for _, a := range r.Assets {
			if strings.EqualFold(a.Name, setupAssetName) {
				sum, ok := strings.CutPrefix(a.Digest, "sha256:")
				if !ok || len(sum) != 64 {
					continue // no checksum to check the download against: skip this release
				}
				info.Latest, info.setup, info.sha256 = v, a, strings.ToLower(sum)
				break
			}
		}
	}
	if info.Latest == "" {
		return info, errors.New("no Windows release has been published yet")
	}
	info.Available = newerVersion(info.Latest, current)
	return info, nil
}

func validVersion(v string) bool {
	_, err := parseVersion(v)
	return err == nil
}

func parseVersion(v string) ([]int, error) {
	parts := strings.Split(v, ".")
	out := make([]int, len(parts))
	for i, p := range parts {
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 {
			return nil, fmt.Errorf("bad version %q", v)
		}
		out[i] = n
	}
	return out, nil
}

// newerVersion reports whether a is newer than b ("1.0.10" > "1.0.9"). An unreadable b (a
// development build) counts as older than any release.
func newerVersion(a, b string) bool {
	av, err := parseVersion(a)
	if err != nil {
		return false
	}
	bv, err := parseVersion(b)
	if err != nil {
		return true
	}
	for i := 0; i < len(av) || i < len(bv); i++ {
		var x, y int
		if i < len(av) {
			x = av[i]
		}
		if i < len(bv) {
			y = bv[i]
		}
		if x != y {
			return x > y
		}
	}
	return false
}
