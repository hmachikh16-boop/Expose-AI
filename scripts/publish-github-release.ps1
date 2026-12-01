# Publish Expose AI release to GitHub (creates repo if missing + creates release + uploads assets)
# Usage:
#   $env:GITHUB_TOKEN = "ghp_..."   # PAT with 'repo' scope
#   .\scripts\publish-github-release.ps1 -Owner "hmachikh16-boop" -Repo "expose-ai" -Tag "v1.0.0" -BundleDir "src-tauri/target/release/bundle/nsis"

param(
  [string]$Owner = "hmachikh16-boop",
  [string]$Repo = "Expose-AI",
  [string]$Tag = "v1.0.0",
  [string]$BundleDir = "src-tauri/target/release/bundle/nsis",
  [string]$Version = "1.0.0"
)

if (-not $env:GITHUB_TOKEN) { throw "Set GITHUB_TOKEN env var (PAT with repo scope)" }

$headers = @{ Authorization = "Bearer $env:GITHUB_TOKEN"; "User-Agent" = "expose-ai-publisher" }

# 1. Create repo if it doesn't exist
try {
  Invoke-RestMethod -Uri "https://api.github.com/user/repos" -Method POST -Headers $headers -Body (@{ name = $Repo; private = $false; description = "Exposé AI - academic assistant desktop app" } | ConvertTo-Json) -ContentType "application/json" | Out-Null
  Write-Host "Created repo $Owner/$Repo"
} catch {
  Write-Host "Repo may already exist: $($_.Exception.Message)"
}

# 2. Create (or get) release
$releaseBody = @{ tag_name = $Tag; name = "Exposé AI $Version"; draft = $false; prerelease = $false } | ConvertTo-Json
try {
  $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Owner/$Repo/releases" -Method POST -Headers $headers -Body $releaseBody -ContentType "application/json"
} catch {
  # release may exist; fetch it
  $release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Owner/$Repo/releases/tags/$Tag" -Headers $headers
}
$uploadUrl = $release.upload_url -replace '\{\?name,label\}', ''
Write-Host "Release: $($release.html_url)"

# 3. Upload assets
Get-ChildItem $BundleDir -File | Where-Object { $_.Name -match '\.(exe|sig|json)$' } | ForEach-Object {
  $name = $_.Name
  $uri = "$uploadUrl`?name=$([Uri]::EscapeDataString($name))"
  Write-Host "Uploading $name ..."
  Invoke-RestMethod -Uri $uri -Method POST -Headers (@{ Authorization = "Bearer $env:GITHUB_TOKEN"; "Content-Type" = "application/octet-stream" }) -InFile $_.FullName | Out-Null
  Write-Host "  uploaded"
}

$latestUrl = "https://github.com/$Owner/$Repo/releases/latest/download/latest.json"
Write-Host ""
Write-Host "DONE. Set this endpoint in src-tauri/tauri.conf.json:"
Write-Host "  $latestUrl"
">
