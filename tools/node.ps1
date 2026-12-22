# Runs a script with Node. Falls back to the Node runtime embedded in an installed
# Electron app because this machine has no standalone Node install.
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) {
    $node = "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe"
    if (-not (Test-Path $node)) { throw "Node.js not found. Install Node 22+ and retry." }
    $env:ELECTRON_RUN_AS_NODE = "1"
}
# Electron is a GUI-subsystem exe; piping forces PowerShell to wait for it and show its output.
& $node @args | Out-Host
exit $LASTEXITCODE
