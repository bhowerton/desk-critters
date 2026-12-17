# Download and verify the tools before any signing credentials are supplied.
param([switch]$WithSigning)
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'Run this step with PowerShell 7 on Windows.' }
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'This installs tools on a disposable runner. For local builds, use an installed copy of Inno Setup 7.' }
$tools = Join-Path $env:RUNNER_TEMP 'installer'
New-Item -ItemType Directory -Force -Path $tools | Out-Null

function Get-VerifiedPackage($Uri, $File, $Algorithm, $Digest) {
    Invoke-WebRequest -Uri $Uri -OutFile $File -MaximumRetryCount 3 -RetryIntervalSec 5
    if ((Get-FileHash -Path $File -Algorithm $Algorithm).Hash -ne $Digest) {
        throw "Unexpected $Algorithm checksum for $File"
    }
}

$setup = Join-Path $tools 'inno.exe'
Get-VerifiedPackage 'https://github.com/jrsoftware/issrc/releases/download/is-7_1_1/innosetup-7.1.1-x64.exe' $setup 'SHA256' '8a5a6711c3766a6e5fb74f280ba0e3551e719ce94538d901fdbd1f8f9920b3f0'
$inno = Join-Path $tools 'inno'
$parameters = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CURRENTUSER /NOICONS /DIR="{0}"' -f $inno
$process = Start-Process -FilePath $setup -ArgumentList $parameters -PassThru -Wait
if ($process.ExitCode -ne 0 -or -not (Test-Path "$inno\ISCC.exe")) { throw 'Could not install Inno Setup' }

if ($WithSigning) {
    $zip = Join-Path $tools 'client.zip'
    Get-VerifiedPackage 'https://www.nuget.org/api/v2/package/Microsoft.ArtifactSigning.Client/1.0.146' $zip 'SHA512' 'FC6D211BF543212EA9B16DB76F9B7557F3912209F43D500EB468FDC3E8643E602E238A5E9A97F0956E741361AD1EC727CFDFB9433DE16C2E2671BEDE8F6627D4'
    Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $tools 'client') -Force
}
