# Build the Windows EXE installer for Exposé AI.
# Prerequisites: Rust (stable MSVC), Visual Studio Build Tools with C++ workload,
# WebView2 Runtime (preinstalled on Windows 11, often on Windows 10).
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Test-Command($name) {
  try { Get-Command $name -ErrorAction Stop | Out-Null; return $true } catch { return $false }
}

if (-not (Test-Command 'rustc') -or -not (Test-Command 'cargo')) {
  Write-Error 'Rust toolchain not found. Install rustup from https://rustup.rs with the MSVC host toolchain, then rerun.'
}
if (-not (Test-Command 'cl')) {
  Write-Warning 'MSVC cl.exe not found on PATH. Install Visual Studio Build Tools (C++ workload) or the build will fail.'
}

$nodeDir = "$env:LOCALAPPDATA\Temp\opencode\tools\node-v26.13.1-win-x64"
if (Test-Path $nodeDir) { $env:Path = "$nodeDir;$env:Path" }

Write-Host 'Installing/updating npm dependencies...'
& npm.cmd install
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host 'Generating application icons...'
& npm.cmd run icons
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host 'Building NSIS installer (EXE)...'
& npm.cmd run tauri:build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host 'Installer location:'
Get-ChildItem -Recurse -Filter '*-setup.exe' -Path 'src-tauri/target/release/bundle/nsis' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName
