# Exercise the compiled assets going into the Android package.
$ErrorActionPreference = 'Stop'
$previousRoot = $env:SPINO_BROWSER_ROOT
Push-Location (Split-Path $PSScriptRoot)
try {
    $env:SPINO_BROWSER_ROOT = (Resolve-Path android/app/src/main/assets/public).Path
    node --test --test-concurrency=1 tests/technique-patterns.test.js tests/technique-keyboards.browser.test.js tests/technique-display.browser.test.js tests/quick-piano.browser.test.js
    if ($LASTEXITCODE -ne 0) { throw 'Technique or quick practice checks failed on Android assets. Packaging stopped.' }
} finally {
    $env:SPINO_BROWSER_ROOT = $previousRoot
    Pop-Location
}
