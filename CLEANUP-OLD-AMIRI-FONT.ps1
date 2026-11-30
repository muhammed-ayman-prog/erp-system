$ErrorActionPreference = "Stop"
$ProjectRoot = $PSScriptRoot
if (!(Test-Path (Join-Path $ProjectRoot "src\App.jsx"))) {
    throw "Run this script from the extracted patch inside the APS project root."
}
$LegacyFont = Join-Path $ProjectRoot "src\assets\fonts\Amiri-Regular-normal.js"
if (Test-Path $LegacyFont) {
    Remove-Item -LiteralPath $LegacyFont -Force
    Write-Host "Removed obsolete embedded Amiri JavaScript font." -ForegroundColor Green
} else {
    Write-Host "Obsolete Amiri JavaScript font was not present." -ForegroundColor Yellow
}
