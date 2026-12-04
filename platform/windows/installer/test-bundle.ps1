# Runs frc190-training-setup.exe the way a person would (but quietly), on a clean Windows machine:
# Virtual Machine Platform, WSL and the training server get installed. Then uninstalls it and
# checks that WSL stays (other programs may use it). CI runs this after test-installer.ps1.
#   platform/windows/installer/test-bundle.ps1 -Setup frc190-training-setup.exe
param([Parameter(Mandatory)] [string] $Setup)
$ErrorActionPreference = 'Stop'
$Setup = (Resolve-Path $Setup).Path
$logs = Join-Path (Get-Location) 'msi-logs'
New-Item -ItemType Directory -Force $logs | Out-Null
$failures = 0
function Check([string] $what, [bool] $ok, [string] $detail = '') {
  if ($ok) { Write-Host "  ok   $what" } else { Write-Host "  FAIL $what $detail" -ForegroundColor Red; $script:failures++ }
}
function Section([string] $name) { Write-Host "`n== $name" }
$exe = Join-Path $env:ProgramFiles 'FRC190Training\frc190-training.exe'
$taskName = 'FRC190 Training Server'
function WslInstalled { & "$env:SystemRoot\System32\wsl.exe" --version *> $null; return $LASTEXITCODE -eq 0 }

Section 'before'
$hadWSL = WslInstalled
Write-Host "       WSL already installed on this runner: $hadWSL"

Section 'install with the setup .exe'
$p = Start-Process $Setup -Wait -PassThru -ArgumentList @('-quiet', '-norestart', '-log', "`"$(Join-Path $logs 'setup-exe.log')`"")
# 3010: done, and Windows wants a restart (Virtual Machine Platform was just turned on).
Check 'setup .exe succeeded (0, or 3010 = restart needed)' ($p.ExitCode -in 0, 3010) "(got $($p.ExitCode); see msi-logs\setup-exe.log)"
Check 'WSL is installed' (WslInstalled)
Check 'the training server is installed' (Test-Path $exe)
Check 'its startup task exists' ($null -ne (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue))
$setupLog = Join-Path $env:ProgramData 'FRC190Training\logs\setup.log'
$log = if (Test-Path $setupLog) { Get-Content $setupLog -Raw } else { '' }
Check 'setup turned on (or found) Virtual Machine Platform' ($log -match 'Virtual Machine Platform (is on|turned on)') $log
Check 'setup found WSL' ($log -match 'WSL is installed') $log
if ($p.ExitCode -eq 3010) {
  Check 'restart-needed marker written' (Test-Path (Join-Path $env:ProgramData 'FRC190Training\restart-needed'))
}

Section 'uninstall with the setup .exe'
$p = Start-Process $Setup -Wait -PassThru -ArgumentList @('-uninstall', '-quiet', '-norestart', '-log', "`"$(Join-Path $logs 'setup-exe-uninstall.log')`"")
Check 'uninstall succeeded' ($p.ExitCode -in 0, 3010) "(got $($p.ExitCode))"
Check 'training server removed' (-not (Test-Path $exe))
Check 'startup task removed' ($null -eq (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue))
Check 'WSL kept (other programs may use it)' (WslInstalled)

Copy-Item $setupLog (Join-Path $logs 'bundle-setup.log') -ErrorAction SilentlyContinue
Remove-Item (Join-Path $env:ProgramData 'FRC190Training') -Recurse -Force -ErrorAction SilentlyContinue
if ($failures) { Write-Host "`n$failures check(s) failed" -ForegroundColor Red; exit 1 }
Write-Host "`nPASS: setup .exe"
