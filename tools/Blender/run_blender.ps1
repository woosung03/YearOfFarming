<#
.SYNOPSIS
  Resolves the YearOfFarming Blender 4.5 LTS executable and runs it with the given arguments.

.DESCRIPTION
  Path resolution order:
    1. $env:YEAROFFARMING_BLENDER_EXE
    2. tools/Blender/blender.local.json ("blenderExePath" field, machine-local, gitignored)
    3. Hardcoded fallback: C:\Program Files\Blender Foundation\Blender 4.5\blender.exe

  Warns (does not fail) if the resolved executable does not report version 4.5, since
  Blender 4.4 may also be installed on this machine and must not be used for this pipeline.

.EXAMPLE
  tools/Blender/run_blender.ps1 --background --factory-startup --python generators/calibration.py
#>
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$BlenderArgs
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$FallbackPath = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
$LocalConfigPath = Join-Path $ScriptDir 'blender.local.json'

function Resolve-BlenderPath {
    if ($env:YEAROFFARMING_BLENDER_EXE) {
        return $env:YEAROFFARMING_BLENDER_EXE
    }
    if (Test-Path $LocalConfigPath) {
        try {
            $config = Get-Content $LocalConfigPath -Raw | ConvertFrom-Json
            if ($config.blenderExePath) {
                return $config.blenderExePath
            }
        } catch {
            Write-Warning "Failed to parse $LocalConfigPath : $_"
        }
    }
    return $FallbackPath
}

$BlenderExe = Resolve-BlenderPath

if (-not (Test-Path $BlenderExe)) {
    Write-Error "Blender executable not found at '$BlenderExe'. Set `$env:YEAROFFARMING_BLENDER_EXE, or create $LocalConfigPath (copy blender.local.json.example)."
    exit 1
}

$VersionOutput = (& $BlenderExe --version | Out-String)
if ($VersionOutput -notmatch '4\.5') {
    Write-Warning "Resolved Blender at '$BlenderExe' does not report version 4.5 (got: $($VersionOutput.Trim())). YearOfFarming pipeline targets Blender 4.5.12 LTS specifically."
}

& $BlenderExe @BlenderArgs
exit $LASTEXITCODE
