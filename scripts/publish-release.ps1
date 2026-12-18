<#
.SYNOPSIS
  Builds hardened EtellyAI.Windows.exe, computes SHA-256, signs windows/latest.json
  with your ECDSA P-256 private key, and optionally uploads to Cloudflare R2.

.EXAMPLE
  # Local dry-run (builds + signs manifest in release-out/ and updates website/public/downloads/)
  .\scripts\publish-release.ps1 -Version "1.0.1" -ReleaseNotes "Fluent UI + Edge Collapse"

.EXAMPLE
  # Full Cloudflare R2 upload (requires `npx wrangler login` or CLOUDFLARE_API_TOKEN)
  .\scripts\publish-release.ps1 -Version "1.0.1" -ReleaseNotes "Fluent UI + Edge Collapse" -UploadToR2 -BucketName "etellyai-releases"
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^\d+\.\d+\.\d+$')]
  [string]$Version,

  [string]$ReleaseNotes = "Performance improvements and fixes.",
  [string]$MinRequiredVersion = "1.0.0",
  [string]$PrivateKeyPath = "backend\EtellyAI.Api\secrets\license_private.pem",
  [string]$BucketName = "etellyai-releases",
  [switch]$UploadToR2
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$csproj = Join-Path $RepoRoot "src\EtellyAI.Windows\EtellyAI.Windows.csproj"
$outRoot = Join-Path $RepoRoot "release-out\windows\v$Version"
$publishDir = Join-Path $RepoRoot "release-out\_publish_tmp"

Write-Host "[1/5] Updating version to $Version in EtellyAI.Windows.csproj..." -ForegroundColor Cyan
$xmlText = Get-Content $csproj -Raw
$xmlText = $xmlText -replace '<Version>[^<]+</Version>', "<Version>$Version</Version>"
$xmlText = $xmlText -replace '<AssemblyVersion>[^<]+</AssemblyVersion>', "<AssemblyVersion>$Version.0</AssemblyVersion>"
$xmlText = $xmlText -replace '<FileVersion>[^<]+</FileVersion>', "<FileVersion>$Version.0</FileVersion>"
Set-Content -Path $csproj -Value $xmlText -NoNewline

Write-Host "[2/5] Publishing hardened Release single-file EtellyAI.Windows.exe..." -ForegroundColor Cyan
if (Test-Path $publishDir) { Remove-Item $publishDir -Recurse -Force }
dotnet publish $csproj -c Release -r win-x64 --self-contained false `
  -p:PublishSingleFile=true -p:DebugType=none -p:DebugSymbols=false `
  -o $publishDir
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }

$exeSrc = Join-Path $publishDir "EtellyAI.Windows.exe"
if (-not (Test-Path $exeSrc)) { throw "Published EtellyAI.Windows.exe not found at $exeSrc" }

New-Item -ItemType Directory -Force -Path $outRoot | Out-Null
$exeDst = Join-Path $outRoot "EtellyAI.Windows.exe"
Copy-Item $exeSrc $exeDst -Force
Remove-Item $publishDir -Recurse -Force -ErrorAction SilentlyContinue

# Also update local website/public/downloads/ for local testing
$webDlDir = Join-Path $RepoRoot "website\public\downloads"
New-Item -ItemType Directory -Force -Path $webDlDir | Out-Null
Copy-Item $exeDst (Join-Path $webDlDir "EtellyAI.Windows.exe") -Force

Write-Host "[3/5] Computing SHA-256 & signing windows/latest.json (ECDSA P-256)..." -ForegroundColor Cyan
$sha256 = (Get-FileHash -Path $exeDst -Algorithm SHA256).Hash.ToLowerInvariant()
$sizeBytes = (Get-Item $exeDst).Length
$downloadPath = "/windows/v$Version/EtellyAI.Windows.exe"
$canonical = "$Version|$sha256|$downloadPath"

$pemText = $env:ETELLY_LICENSE_PRIVATE_KEY
if ([string]::IsNullOrWhiteSpace($pemText)) {
  $resolvedPem = Join-Path $RepoRoot $PrivateKeyPath
  if (-not (Test-Path $resolvedPem)) {
    throw "ECDSA private key not found at $resolvedPem (or set ETELLY_LICENSE_PRIVATE_KEY)."
  }
  $pemText = Get-Content $resolvedPem -Raw
}

$signJs = @"
const crypto = require('crypto');
const pem = process.env.ETELLY_SIGN_PEM;
const canonical = process.env.ETELLY_SIGN_CANONICAL;
const sig = crypto.sign('sha256', Buffer.from(canonical, 'utf8'), { key: pem, dsaEncoding: 'ieee-p1363' });
process.stdout.write(sig.toString('base64url'));
"@
$env:ETELLY_SIGN_PEM = $pemText
$env:ETELLY_SIGN_CANONICAL = $canonical
try {
  $sigB64Url = (& node -e $signJs)
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($sigB64Url)) {
    throw "Node ECDSA P-256 signing failed."
  }
} finally {
  Remove-Item Env:ETELLY_SIGN_PEM -ErrorAction SilentlyContinue
  Remove-Item Env:ETELLY_SIGN_CANONICAL -ErrorAction SilentlyContinue
}

$manifestObj = [ordered]@{
  version            = $Version
  minRequiredVersion = $MinRequiredVersion
  downloadPath       = $downloadPath
  sha256             = $sha256
  sizeBytes          = $sizeBytes
  releaseNotes       = $ReleaseNotes
  publishedAtUtc     = [DateTimeOffset]::UtcNow.ToString("O")
  signature          = $sigB64Url
}

$manifestPath = Join-Path $RepoRoot "release-out\windows\latest.json"
$manifestObj | ConvertTo-Json -Depth 4 | Set-Content -Path $manifestPath -Encoding UTF8

Write-Host "[4/5] Manifest ready at $manifestPath" -ForegroundColor Green
Write-Host "      SHA-256: $sha256 ($sizeBytes bytes)" -ForegroundColor Gray

if ($UploadToR2) {
  Write-Host "[5/5] Uploading artifacts to Cloudflare R2 bucket '$BucketName'..." -ForegroundColor Cyan

  npx wrangler r2 object put "$BucketName/windows/v$Version/EtellyAI.Windows.exe" `
    --file "$exeDst" `
    --content-type "application/vnd.microsoft.portable-executable" `
    --cache-control "public, max-age=31536000, immutable"
  if ($LASTEXITCODE -ne 0) { throw "Failed uploading versioned .exe to R2" }

  npx wrangler r2 object put "$BucketName/windows/latest/EtellyAI.Windows.exe" `
    --file "$exeDst" `
    --content-type "application/vnd.microsoft.portable-executable" `
    --cache-control "public, max-age=300, must-revalidate"
  if ($LASTEXITCODE -ne 0) { throw "Failed uploading latest .exe to R2" }

  npx wrangler r2 object put "$BucketName/windows/latest.json" `
    --file "$manifestPath" `
    --content-type "application/json; charset=utf-8" `
    --cache-control "public, max-age=60, must-revalidate"
  if ($LASTEXITCODE -ne 0) { throw "Failed uploading latest.json to R2" }

  Write-Host "Cloudflare R2 release v$Version published successfully!" -ForegroundColor Green
} else {
  Write-Host "[5/5] Local build complete (skipped R2 upload; pass -UploadToR2 when your Cloudflare R2 bucket is ready)." -ForegroundColor Yellow
}
