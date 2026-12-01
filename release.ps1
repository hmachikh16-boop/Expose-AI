param(
  [string]$Version = "1.0.0",
  [string]$Repo = "Expose-AI"
)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Owner = "hmaechikh16-boop"
$Tag = "v$Version"
$ExeFile = Get-ChildItem "src-tauri\target\release\bundle\nsis\*_x64-setup.exe" | Select-Object -First 1
if (-not $ExeFile) { Write-Host "Exe not found!" -ForegroundColor Red; exit 1 }
$ExePath = $ExeFile.FullName
Write-Host "Found: $ExePath"
$Headers = @{ Authorization = "Bearer $env:GITHUB_TOKEN"; Accept = "application/vnd.github+json"; "X-GitHub-Api-Version" = "2022-11-28" }
$Body = @{ tag_name = $Tag; name = $Tag; draft = $false; prerelease = $false } | ConvertTo-Json
Write-Host "Creating release $Tag..."
$Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Owner/$Repo/releases" -Method Post -Headers $Headers -Body $Body -ContentType "application/json"
Write-Host "Release created: $($Release.html_url)"
$UploadUrl = $Release.upload_url -replace "\{\?name,label\}", "?name=Expose-AI-Setup.exe"
Write-Host "Uploading exe..."
Invoke-RestMethod -Uri $UploadUrl -Method Post -Headers @{ Authorization = "Bearer $env:GITHUB_TOKEN"; "Content-Type" = "application/octet-stream" } -InFile $ExePath
Write-Host "DONE! Check: $($Release.html_url)" -ForegroundColor Green
