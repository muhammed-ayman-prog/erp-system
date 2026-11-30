$ErrorActionPreference = "Stop"

$appPath = Join-Path (Get-Location) "src\App.jsx"
if (-not (Test-Path -LiteralPath $appPath)) {
    throw "src\App.jsx was not found. Run this script from the APS project root."
}

$content = [System.IO.File]::ReadAllText($appPath)
$oldHook = 'const { lang } = useTranslate();'
$newHook = 'const { lang, ready: translationsReady } = useTranslate();'
$oldGuard = 'if (loading) return <AppLoading />;'
$newGuard = 'if (loading || !translationsReady) return <AppLoading />;'

$hookAlreadyApplied = $content.Contains($newHook)
$guardAlreadyApplied = $content.Contains($newGuard)
if ($hookAlreadyApplied -and $guardAlreadyApplied) {
    Write-Host "APS locale lazy-loading App gate is already applied." -ForegroundColor Green
    exit 0
}

if (-not $hookAlreadyApplied -and -not $content.Contains($oldHook)) {
    throw "Could not find the expected useTranslate declaration in src/App.jsx. No App.jsx changes were written."
}
if (-not $guardAlreadyApplied -and -not $content.Contains($oldGuard)) {
    throw "Could not find the expected App loading guard in src/App.jsx. No App.jsx changes were written."
}

$updated = $content
if (-not $hookAlreadyApplied) {
    $updated = $updated.Replace($oldHook, $newHook)
}
if (-not $guardAlreadyApplied) {
    $updated = $updated.Replace($oldGuard, $newGuard)
}

[System.IO.File]::WriteAllText($appPath, $updated, [System.Text.UTF8Encoding]::new($false))
Write-Host "Applied locale readiness gate to src/App.jsx." -ForegroundColor Green
