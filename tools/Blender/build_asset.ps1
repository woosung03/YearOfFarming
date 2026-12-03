<#
.SYNOPSIS
  Top-level entry point for the Farmdefense Blender CLI art pipeline.

.DESCRIPTION
  Runs Tools/Blender/generators/<Item>.py through Blender in background mode via run_blender.ps1.
  Tools/Blender is put on sys.path (via Blender --python-expr) before the generator runs, so
  generator scripts can `from common.generator import run_generator` with no per-file bootstrap.

.EXAMPLE
  Tools/Blender/build_asset.ps1 -Item calibration
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Item
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$GeneratorScript = Join-Path $ScriptDir "generators\$Item.py"
$RunBlender = Join-Path $ScriptDir 'run_blender.ps1'

if (-not (Test-Path $GeneratorScript)) {
    Write-Error "No generator script found at '$GeneratorScript'."
    exit 1
}

# Blender ignores $env:PYTHONPATH unless --python-use-system-env is passed (which would also pull
# in the whole system Python env and break --factory-startup's reproducibility), so inject the
# Tools/Blender directory onto sys.path directly, before the generator's --python runs.
$BootstrapExpr = "import sys; _p = r'$ScriptDir'; (_p in sys.path) or sys.path.insert(0, _p)"

# --python-exit-code 1: without it Blender exits 0 even when the generator raises (e.g. ValidationError),
# so a failed build looked green by exit code (found while porting to Farmdefense, 2026-11-06).
$BlenderArgs = @('--background', '--factory-startup', '--python-exit-code', '1', '--python-expr', $BootstrapExpr, '--python', $GeneratorScript)

& $RunBlender @BlenderArgs
exit $LASTEXITCODE
