<#
  End-to-end test of the Windows installer, for CI (windows-latest) or a spare Windows machine.
  Hosted runners can't run WSL2, so the MSI is installed with SETUPARGS="--skip-wsl", and the test
  checks everything up to the point where WSL would start (which it expects to fail, logged).
  The WSL distro itself is tested on Linux by platform/windows/rootfs/test.sh.

    pwsh -File test-installer.ps1 -OldMsi <older version .msi> -Msi <the .msi under test>

  Must run elevated. Leaves the machine as it found it (uninstalls at the end).
#>
param(
  [Parameter(Mandatory)] [string] $OldMsi,
  [Parameter(Mandatory)] [string] $Msi
)
$ErrorActionPreference = 'Stop'
$failures = 0
function Check([string] $what, [bool] $ok, [string] $detail = '') {
  if ($ok) { Write-Host "  ok   $what" }
  else { Write-Host "  FAIL $what $detail" -ForegroundColor Red; $script:failures++ }
}
function Section([string] $name) { Write-Host "`n== $name" }
function WaitFor([scriptblock] $cond, [int] $seconds) {
  for ($i = 0; $i -lt $seconds; $i += 2) { if (& $cond) { return $true }; Start-Sleep 2 }
  return [bool](& $cond)
}

$taskName = 'FRC190 Training Server'
$account = 'frc190svc'
$installDir = Join-Path $env:ProgramFiles 'FRC190Training'
$exe = Join-Path $installDir 'frc190-training.exe'
$dataDir = Join-Path $env:ProgramData 'FRC190Training'
$launcherLog = Join-Path $dataDir 'logs\launcher.log'
$appExe = Join-Path $installDir 'app\frc190-training-app.exe'
$programs = Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs'
$shortcut = Join-Path $programs 'FRC 190 Training Server.lnk'
$oldMenu = Join-Path $programs 'FRC 190 Training Server'   # the 8 shortcuts before the app

# `frc190-training.exe app <op>`: what the app runs. One line of JSON.
function App([string[]] $op) {
  $out = & $exe app @op | Out-String
  try { return ($out.Trim() -split "`n")[-1] | ConvertFrom-Json } catch { return [pscustomobject]@{ ok = $false; error = "not JSON: $out" } }
}

function LogText { if (Test-Path $launcherLog) { Get-Content $launcherLog -Raw } else { '' } }
function TaskState { (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue).State }
function Install([string] $path, [string] $log) {
  $p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList @('/i', "`"$path`"", '/qn', '/l*v', "`"$log`"", 'SETUPARGS="--skip-wsl"')
  return $p.ExitCode
}
# On failure: show the launcher's own log (msiexec only records "exit code 1") and keep all logs.
function SaveLogs {
  $setupLog = Join-Path $dataDir 'logs\setup.log'
  if (Test-Path $setupLog) { Write-Host "`n--- setup.log"; Get-Content $setupLog | Write-Host }
  else { Write-Host "`n(no setup.log: the launcher failed before it could open one)" }
  Copy-Item (Join-Path $dataDir 'logs') (Join-Path $logs 'server-logs') -Recurse -Force -ErrorAction SilentlyContinue
}
function Installed {
  Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall' |
    ForEach-Object { Get-ItemProperty $_.PSPath } |
    Where-Object { $_.DisplayName -eq 'FRC 190 Training Server' }
}

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { throw 'Run this elevated.' }
$logs = Join-Path (Get-Location) 'msi-logs'
New-Item -ItemType Directory -Force $logs | Out-Null

# ------------------------------------------------------------------ install (older version first)
Section 'install the older version'
$code = Install $OldMsi (Join-Path $logs 'install-old.log')
Check 'msiexec succeeded' ($code -in 0, 3010) "(got $code; see msi-logs\install-old.log)"
if ($code -notin 0, 3010) { SaveLogs; exit 1 }

Section 'files and shortcuts'
foreach ($f in 'frc190-training.exe', 'frc190-wsl.tar', 'env.example') {
  Check "installed $f" (Test-Path (Join-Path $installDir $f))
}
Check 'installed the app' (Test-Path $appExe)
foreach ($f in 'flutter_windows.dll', 'data\app.so', 'data\icudtl.dat', 'data\flutter_assets\assets\logo.png', 'vcruntime140.dll', 'msvcp140.dll') {
  Check "installed app\$f" (Test-Path (Join-Path $installDir "app\$f"))
}
$appVer = (Get-Item $appExe -ErrorAction SilentlyContinue).VersionInfo
Check 'app has its version info' ($appVer.ProductName -eq 'FRC 190 Training Server') "($($appVer.ProductName))"
$shell = New-Object -ComObject WScript.Shell
Check 'one Start-menu entry, the app' ((Test-Path $shortcut) -and $shell.CreateShortcut($shortcut).TargetPath -eq $appExe) "($($shell.CreateShortcut($shortcut).TargetPath))"
Check 'no Start-menu folder of commands' (-not (Test-Path $oldMenu))
Check 'the shortcut has the server logo' ($shell.CreateShortcut($shortcut).IconLocation -match 'AppIcon|frc190')
$machinePath = [Environment]::GetEnvironmentVariable('Path', 'Machine')
Check 'nothing added to PATH' ($machinePath -notmatch 'FRC190Training') $machinePath
# MSI keeps ARPPRODUCTICON with the product's Installer entry, not in the Uninstall key.
$product = Get-ChildItem 'HKLM:\SOFTWARE\Classes\Installer\Products' |
  ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.ProductName -eq 'FRC 190 Training Server' }
Check 'Programs and Features shows the logo' ($product -and $product.ProductIcon -match 'AppIcon') "($($product.ProductIcon))"
$ver = (Get-Item $exe).VersionInfo
Check 'exe has its version info' ($ver.ProductName -eq 'FRC 190 Training Server') "($($ver.ProductName))"
Check 'launcher is a GUI program (no console window when the app runs it)' ([BitConverter]::ToUInt16([IO.File]::ReadAllBytes($exe), [BitConverter]::ToInt32([IO.File]::ReadAllBytes($exe), 0x3C) + 0x5C) -eq 2)

Section 'service account'
$user = Get-LocalUser -Name $account -ErrorAction SilentlyContinue
Check "account $account exists and is enabled" ($user -and $user.Enabled)
Check 'its password never expires' ($user -and -not $user.PasswordExpires)
$adminMembers = @(Get-LocalGroupMember -SID 'S-1-5-32-544' | ForEach-Object { $_.SID.Value })
# An administrator so the server can install its own updates (run.go autoUpdate).
Check 'it is an administrator' ($user -and ($adminMembers -contains $user.SID.Value))
$hidden = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon\SpecialAccounts\UserList' -Name $account -ErrorAction SilentlyContinue
Check 'it is hidden from the sign-in screen' ($hidden -and $hidden.$account -eq 0)
$cfg = Join-Path $env:TEMP 'rights.inf'
secedit /export /cfg $cfg /areas USER_RIGHTS | Out-Null
$batch = (Select-String -Path $cfg -Pattern '^SeBatchLogonRight').Line
# secedit lists the account by name when it can resolve it, by *SID otherwise.
Check "it has 'log on as a batch job'" ($user -and ($batch -match [regex]::Escape($user.SID.Value) -or $batch -match "\b$account\b")) "($batch)"

Section 'startup task'
$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
Check 'task exists' ($null -ne $task)
if ($task) {
  Check 'runs as frc190svc' ($task.Principal.UserId -like "*$account")
  Check 'with a stored password (runs with nobody signed in)' ($task.Principal.LogonType -eq 'Password')
  Check 'with its full (admin) rights, to install updates' ($task.Principal.RunLevel -eq 'Highest')
  Check 'at boot' (@($task.Triggers | Where-Object { $_.CimClass.CimClassName -eq 'MSFT_TaskBootTrigger' }).Count -eq 1)
  Check 'no time limit' ($task.Settings.ExecutionTimeLimit -eq 'PT0S')
  Check 'restarts if it fails' ($task.Settings.RestartCount -ge 1)
  $sched = New-Object -ComObject Schedule.Service; $sched.Connect()
  $sddl = $sched.GetFolder('\').GetTask($taskName).GetSecurityDescriptor(4)   # 4 = DACL
  Write-Host "       task permissions: $sddl"
  Check 'administrators have full control of the task' ($sddl -match '\(A;[^;]*;FA;;;BA\)')
  Check 'action is "frc190-training.exe run"' ($task.Actions[0].Execute -eq $exe -and $task.Actions[0].Arguments -eq 'run')
}

Section 'config folder'
Check '.env created from the template' (Test-Path (Join-Path $dataDir '.env'))
$acl = Get-Acl $dataDir
Check 'not inherited (locked down)' ($acl.AreAccessRulesProtected)
$users = @($acl.Access | Where-Object { $_.IdentityReference -match 'Users$|Everyone' })
Check 'ordinary users get nothing on the folder with the key' ($users.Count -eq 0) ($users | Out-String)
$ctl = Get-Acl (Join-Path $dataDir 'control')
Check 'ordinary users can drop a stop request in control\' (@($ctl.Access | Where-Object { $_.IdentityReference -match 'Users$' -and $_.FileSystemRights -match 'Modify' }).Count -ge 1)

# ------------------------------------------------------------------ behavior
Section 'starts with nothing filled in (setup mode)'
# Nothing to wait for any more: it goes straight on to WSL. Hosted runners usually have no WSL, so
# there the run ends at once with "cannot start"; with WSL it keeps running the stack.
Check 'setup started the task, which goes straight on to WSL' (WaitFor { (LogText) -match 'starting the server stack|cannot start' } 300) (LogText)
$hasWSL = (LogText) -match 'starting the server stack'
Check 'state folder for the setup page' (Test-Path (Join-Path $dataDir 'state'))

Section "the app's interface (frc190-training.exe app ...)"
$st = App 'status'
Check 'status answers in JSON' ($st.ok -and $null -ne $st.status) ($st | ConvertTo-Json -Compress)
Check 'status: starts at boot' ($st.status.autostart -eq $true) ($st | ConvertTo-Json -Compress)
$r = App 'disable'
Check 'disable (control\autostart-off, which every user can change)' ($r.ok -and (Test-Path (Join-Path $dataDir 'control\autostart-off'))) ($r | ConvertTo-Json -Compress)
Check 'status: not at boot' ((App 'status').status.autostart -eq $false)
$r = App 'enable'
Check 'enable' ($r.ok -and -not (Test-Path (Join-Path $dataDir 'control\autostart-off'))) ($r | ConvertTo-Json -Compress)
Check 'Users may edit .env (Settings without UAC)' ((icacls (Join-Path $dataDir '.env') | Out-String) -match 'S-1-5-32-545|BUILTIN\\Users:\(M\)')
$env0 = (App 'env-get').output
Check 'env-get returns .env' ($env0 -eq (Get-Content (Join-Path $dataDir '.env') -Raw)) "($env0)"
$tmp = Join-Path $env:TEMP 'frc190-test.env'
Set-Content $tmp -NoNewline -Value ($env0 + "`r`n# from the app test`r`n")
$r = App @('env-set', '--in', $tmp)
Check 'env-set saves .env' ($r.ok -and ((Get-Content (Join-Path $dataDir '.env') -Raw) -match 'from the app test')) ($r | ConvertTo-Json -Compress)
Remove-Item $tmp
$r = App 'nope'
Check 'unknown op is an error, in JSON' (-not $r.ok -and $r.error -match 'unknown') ($r | ConvertTo-Json -Compress)

Section 'off switch: stop'
& $exe stop | Out-Null
Check 'task stops within 60 s' (WaitFor { (TaskState) -ne 'Running' } 60) "(state $(TaskState))"
if ($hasWSL) {
  Check 'stop request consumed' (WaitFor { -not (Test-Path (Join-Path $dataDir 'control\stop')) } 30)
} else {
  # The task had already ended, so nothing picked the request up; the next run clears it first.
  Write-Host '       (no WSL: the task had already ended; the next start clears the request)'
}

Section "off switch: don't start at boot"
& $exe disable | Out-Null
Check 'autostart-off marker written' (Test-Path (Join-Path $dataDir 'control\autostart-off'))
Start-ScheduledTask -TaskName $taskName    # what happens at boot
Check 'a boot-time run exits at once' (WaitFor { (LogText) -match 'autostart is off' } 60)
Check 'and is not left running' (WaitFor { (TaskState) -ne 'Running' } 30)
& $exe enable | Out-Null
Check 'enable removes the marker' (-not (Test-Path (Join-Path $dataDir 'control\autostart-off')))

Section 'with WSL caps in .env: starts WSL, or says why it cannot'
$secret = -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
Add-Content (Join-Path $dataDir '.env') "`r`n# test $secret`r`nWSL_MEMORY=3GB`r`nWSL_PROCESSORS=2`r`n"
& $exe start | Out-Null
Check 'start ran the task with the new caps' (WaitFor { (LogText) -match 'WSL limits: memory=3GB processors=2' } 90) (LogText)
$wslconfig = Join-Path "C:\Users\$account" '.wslconfig'
# The launcher logs the caps just before it writes the file.
Check '.wslconfig written for frc190svc with the caps' (WaitFor { (Test-Path $wslconfig) -and ((Get-Content $wslconfig -Raw) -match 'memory=3GB') -and ((Get-Content $wslconfig -Raw) -match 'processors=2') } 15)
# Hosted runners sometimes have working WSL2 and sometimes don't; both must be handled.
Check 'imports the distro and starts the stack, or logs why not' (WaitFor { (LogText) -match 'starting the server stack|cannot start' } 300) (LogText)
$allLog = Join-Path $dataDir 'logs\server.log'
Check 'the launcher logs to server.log too (one log for everything)' ((Test-Path $allLog) -and ((Get-Content $allLog -Raw) -match 'launcher: .*(starting the server stack|cannot start)'))
if ((LogText) -match 'starting the server stack') {
  Write-Host '       (this runner has WSL2: the distro was imported and started)'
  $serverLog = Join-Path $dataDir 'logs\server.log'
  Check 'Docker ran inside the distro (pulled the runner image)' (WaitFor { (Test-Path $serverLog) -and ((Get-Content $serverLog -Raw) -match 'frc190-training-runner') } 300)
} else {
  Write-Host '       (this runner has no WSL: the launcher logged "cannot start")'
}
& $exe stop | Out-Null
Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue

Section 'status'
$status = & $exe status | Out-String
Check 'status prints the task state and folders' ($status -match 'Server task:' -and $status -match [regex]::Escape($dataDir)) $status

# ------------------------------------------------------------------ upgrade
Section 'upgrade to the version under test'
$code = Install $Msi (Join-Path $logs 'install-upgrade.log')
Check 'msiexec succeeded' ($code -in 0, 3010) "(got $code; see msi-logs\install-upgrade.log)"
if ($code -notin 0, 3010) { SaveLogs; exit 1 }
$entries = @(Installed)
Check 'exactly one version installed' ($entries.Count -eq 1) "(found $($entries.Count))"
Check 'task still there' ($null -ne (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue))
Check 'account still there' ($null -ne (Get-LocalUser -Name $account -ErrorAction SilentlyContinue))
Check 'config kept (our .env survived)' ((Get-Content (Join-Path $dataDir '.env') -Raw) -match $secret)
& $exe stop | Out-Null
WaitFor { (TaskState) -ne 'Running' } 60 | Out-Null

# ------------------------------------------------------------------ uninstall
Section 'uninstall'
$p = Start-Process msiexec.exe -Wait -PassThru -ArgumentList @('/x', "`"$Msi`"", '/qn', '/l*v', "`"$(Join-Path $logs 'uninstall.log')`"")
Check 'msiexec succeeded' ($p.ExitCode -in 0, 3010) "(got $($p.ExitCode))"
Check 'task removed' ($null -eq (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue))
Check 'account removed' ($null -eq (Get-LocalUser -Name $account -ErrorAction SilentlyContinue))
Check 'program files removed' (-not (Test-Path $exe))
Check 'Start-menu entry removed' (-not (Test-Path $shortcut))
Check 'app removed' (-not (Test-Path (Join-Path $installDir 'app')))
Check 'WSL folder removed' (-not (Test-Path (Join-Path $dataDir 'wsl')))
Check 'config kept for a reinstall' (Test-Path (Join-Path $dataDir '.env'))
Check 'nothing left in Programs and Features' (@(Installed).Count -eq 0)

SaveLogs
Remove-Item $dataDir -Recurse -Force -ErrorAction SilentlyContinue

if ($failures) { Write-Host "`n$failures check(s) failed" -ForegroundColor Red; exit 1 }
Write-Host "`nPASS: Windows installer"
