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
$menu = Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\FRC 190 Training Server'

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
$shortcuts = @(Get-ChildItem $menu -Filter *.lnk -ErrorAction SilentlyContinue)
Check 'eight Start-menu shortcuts' ($shortcuts.Count -eq 8) "(found $($shortcuts.Count))"
$shell = New-Object -ComObject WScript.Shell
$stop = $shortcuts | Where-Object Name -like 'Stop*'
$iconless = @($shortcuts | Where-Object { $shell.CreateShortcut($_.FullName).IconLocation -notmatch 'AppIcon|frc190' })
Check 'every shortcut has the server logo' ($iconless.Count -eq 0) ($iconless.Name -join ', ')
# MSI keeps ARPPRODUCTICON with the product's Installer entry, not in the Uninstall key.
$product = Get-ChildItem 'HKLM:\SOFTWARE\Classes\Installer\Products' |
  ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object { $_.ProductName -eq 'FRC 190 Training Server' }
Check 'Programs and Features shows the logo' ($product -and $product.ProductIcon -match 'AppIcon') "($($product.ProductIcon))"
$ver = (Get-Item $exe).VersionInfo
Check 'exe has its version info' ($ver.ProductName -eq 'FRC 190 Training Server') "($($ver.ProductName))"
Check 'Stop shortcut runs "frc190-training.exe stop"' ($stop -and $shell.CreateShortcut($stop.FullName).Arguments -eq 'stop')

Section 'service account'
$user = Get-LocalUser -Name $account -ErrorAction SilentlyContinue
Check "account $account exists and is enabled" ($user -and $user.Enabled)
Check 'its password never expires' ($user -and -not $user.PasswordExpires)
$adminMembers = @(Get-LocalGroupMember -SID 'S-1-5-32-544' | ForEach-Object { $_.SID.Value })
Check 'it is NOT an administrator' ($user -and ($adminMembers -notcontains $user.SID.Value))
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
  Check 'without admin rights' ($task.Principal.RunLevel -eq 'Limited')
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
Check 'Set up shortcut' (Test-Path (Join-Path $menu 'Set up training server.lnk'))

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
Check 'no-autostart marker written' (Test-Path (Join-Path $dataDir 'no-autostart'))
Start-ScheduledTask -TaskName $taskName    # what happens at boot
Check 'a boot-time run exits at once' (WaitFor { (LogText) -match 'autostart is off' } 60)
Check 'and is not left running' (WaitFor { (TaskState) -ne 'Running' } 30)
& $exe enable | Out-Null
Check 'enable removes the marker' (-not (Test-Path (Join-Path $dataDir 'no-autostart')))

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
Check 'shortcuts removed' (-not (Test-Path $menu))
Check 'WSL folder removed' (-not (Test-Path (Join-Path $dataDir 'wsl')))
Check 'config kept for a reinstall' (Test-Path (Join-Path $dataDir '.env'))
Check 'nothing left in Programs and Features' (@(Installed).Count -eq 0)

SaveLogs
Remove-Item $dataDir -Recurse -Force -ErrorAction SilentlyContinue

if ($failures) { Write-Host "`n$failures check(s) failed" -ForegroundColor Red; exit 1 }
Write-Host "`nPASS: Windows installer"
