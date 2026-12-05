# Testing on the pit computer (Windows)

What CI can't test: WSL2 itself, and the desktop app with a real person signed in. Do this once on
the pit computer, and again after big changes to `platform/windows/` or `platform/desktop/`. You
need the `frc190-training-setup` artifact from a "Training platform" workflow run, an admin account,
and (for step 4) the setup file exported from the Linux server and its passphrase.

Tick each box; note anything odd next to it.

## 1. Install

- [ ] Run `frc190-training-setup.exe`. It asks for admin once.
- [ ] If it asks to restart (it just turned on Virtual Machine Platform), restart. After signing in,
      open **FRC 190 Training Server** from the Start menu: the Server page shows *Starting…* or
      *Running, not set up yet* within a few minutes, not an error.
- [ ] Otherwise, **Launch** at the end opens the app on its **Setup** page.
- [ ] The Start menu has **one** entry, *FRC 190 Training Server*, with the logo; there is no
      *FRC 190 Training Server* folder of shortcuts.
- [ ] In a new terminal, `where frc190-training` finds nothing (nothing on PATH).

## 2. No console windows

- [ ] With the app open on the Server page for a minute, no black console window flashes up (the
      app checks the server every 3 seconds).
- [ ] Clicking **Stop**, **Start**, and the **Start at boot** switch shows no console window: only the
      UAC prompt where expected (below).

## 3. Admin prompts (UAC)

| Action | Expect |
| --- | --- |
| Stop | no prompt |
| Start, Restart | one UAC prompt each |
| Start at boot on/off | one UAC prompt |
| Setup → Unlock setup | one UAC prompt, then it waits for the server (minutes on the first start) |
| Settings → Edit settings, Save | one UAC prompt each |
| Clicking **No** on any prompt | nothing happens, no error message |

- [ ] All of the above as in the table.
- [ ] Signed in as a **standard (non-admin) user**, the prompts ask for an admin's password and the
      actions still work.

## 4. Setup

- [ ] **Unlock setup** works and shows the steps.
- [ ] **Import…** the file from the Linux server with its passphrase: both steps turn green, or
      the tunnel says it reaches *a different server* while the Linux server is still running (stop
      that one first; only one should run).
- [ ] **Open the setup page in a browser** opens `http://localhost:8787/setup` and shows the same
      status (WSL's localhost forwarding works for the signed-in user's browser).
- [ ] Once set up, the Server page shows **Running**, and a student can sign in on the training
      site and build.

## 5. Off switch (events)

- [ ] **Stop**: the page shows *Stopped* within about 30 seconds.
- [ ] Turn **Start at boot** off, restart Windows: the server stays stopped and the switch is still
      off when the app opens (also when opened by a non-admin user).
- [ ] **Start** works with start at boot off. Turn the switch back on, restart Windows: it starts
      by itself, with nobody signed in (check from another computer, or sign in after a few minutes).

## 6. Settings and logs

- [ ] Settings → set **Memory limit** to `6GB` → Save → **Restart now**. Logs → *Launcher* shows
      `WSL limits: memory=6GB` after the restart. Put it back afterwards.
- [ ] Logs → *Server* shows new lines while a student builds; Pause, Copy all and Clear work.

## 7. Upgrade and uninstall

- [ ] Install a newer `frc190-training-setup.exe` over this one: the app still opens, the setup is
      kept (Setup still green), and start at boot is unchanged.
- [ ] Settings → Apps → Installed apps → *FRC 190 Training Server* → Uninstall: the Start-menu entry
      and `C:\Program Files\FRC190Training` are gone; `C:\ProgramData\FRC190Training` (setup and
      `.env`) is kept.

Record the result (date, Windows version, artifact run number, anything that failed) in PLAN.md
item 7.
