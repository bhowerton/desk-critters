param([switch]$Sign, [switch]$TestInstall)
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'Run this step with PowerShell 7 on Windows.' }
$root = Split-Path $PSScriptRoot
if ($env:GITHUB_ACTIONS -eq 'true') {
    $tools = Join-Path $env:RUNNER_TEMP 'installer'
    $iscc = Join-Path $tools 'inno\ISCC.exe'
    if (-not (Test-Path $iscc)) { throw 'Run tools/prepare-windows.ps1 first' }
} else {
    if ($Sign -or $TestInstall) { throw 'Signing and unattended installation run on the release and CI runners.' }
    $iscc = @(
        (Get-Command ISCC.exe -CommandType Application -ErrorAction SilentlyContinue).Source
        (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 7\ISCC.exe')
        (Join-Path $env:ProgramFiles 'Inno Setup 7\ISCC.exe')
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
    if (-not $iscc) { throw 'Install Inno Setup 7 and add its ISCC.exe directory to PATH.' }
}
$manifest = Get-Content -Raw (Join-Path $root 'desktop\package.json') | ConvertFrom-Json
$out = if ($env:DESK_CRITTERS_OUTPUT) { [IO.Path]::GetFullPath($env:DESK_CRITTERS_OUTPUT, $PWD.Path) } else { Join-Path $root 'release' }
$payload = Join-Path $out 'Desk Critters-win32-x64'
$setup = Join-Path $out 'Desk-Critters-Windows-x64.exe'
$binaries = @('Desk Critters.exe', 'resources\critter-window.exe')
$compilerArgs = @('/Qp', "/O$out", "/DPayload=$payload", "/DAppId=$($manifest.appId)", "/DAppVersion=$($manifest.version)")

function Assert-Publisher($File) {
    $signature = Get-AuthenticodeSignature -LiteralPath $File
    if ($signature.Status -ne 'Valid' -or -not $signature.TimeStamperCertificate) {
        throw "Missing, invalid or untimestamped signature on $File"
    }
    $subject = $signature.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
    if ($subject -ne $publisher) { throw "Unexpected publisher on $File ($subject)" }
    Write-Host "Verified $File ($subject)"
}

if ($Sign) {
    if (-not ($env:AZURE_TENANT_ID -and $env:AZURE_CLIENT_ID -and $env:AZURE_CLIENT_SECRET)) {
        throw 'Missing Azure Artifact Signing credentials'
    }
    $publisher = $env:AZURE_SIGN_SUBJECT ?? 'Point Dynamics, LLC'
    $sdk = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10\bin'
    $signTool = Get-ChildItem "$sdk\10.*\x64\signtool.exe" |
        Sort-Object { [version]$_.Directory.Parent.Name } -Descending |
        Select-Object -First 1 -ExpandProperty FullName
    $dll = Join-Path $tools 'client\bin\x64\Azure.CodeSigning.Dlib.dll'
    if (-not $signTool -or -not (Test-Path $dll)) { throw 'Missing Windows SDK or Artifact Signing client' }
    $metadata = Join-Path $tools 'signing.json'
    @{
        Endpoint = 'https://eus.codesigning.azure.net'
        CodeSigningAccountName = $env:AZURE_SIGN_ACCOUNT ?? 'pointdynamics'
        CertificateProfileName = $env:AZURE_SIGN_PROFILE ?? 'PointDynamicsPublic'
    } | ConvertTo-Json | Set-Content -Encoding utf8NoBOM -LiteralPath $metadata
    $timestamp = 'http://timestamp.acs.microsoft.com'
    foreach ($name in $binaries) {
        $file = Join-Path $payload $name
        & $signTool sign /fd SHA256 /tr $timestamp /td SHA256 /dlib $dll /dmdf $metadata $file
        if ($LASTEXITCODE -ne 0) { throw "SignTool failed on $file" }
        Assert-Publisher $file
    }
    # ISCC expands $q to a quote and $f to the quoted path of each binary.
    $command = '$q{0}$q sign /fd SHA256 /tr {1} /td SHA256 /dlib $q{2}$q /dmdf $q{3}$q $f' -f $signTool, $timestamp, $dll, $metadata
    $compilerArgs += @('/DSignRelease', "/Sazure=$command")
}
Write-Host 'Compiling the Windows installer'
& $iscc @compilerArgs (Join-Path $PSScriptRoot 'windows.iss')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $setup)) { throw 'Inno Setup failed' }
if ($Sign) {
    Assert-Publisher $setup
    # Never pass signing credentials into the app or installer smoke checks.
    Remove-Item Env:AZURE_TENANT_ID, Env:AZURE_CLIENT_ID, Env:AZURE_CLIENT_SECRET
}

if ($TestInstall) {
    $target = Join-Path $env:RUNNER_TEMP 'Test Desk Critters'
    $silent = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
    Write-Host 'Testing a clean installation'
    $install = Start-Process $setup -ArgumentList ('{0} /DIR="{1}"' -f $silent, $target) -Wait -PassThru
    if ($install.ExitCode -ne 0) { throw 'Installation failed' }
    $uninstall = Join-Path $target 'unins000.exe'
    if ($Sign) {
        foreach ($name in $binaries) { Assert-Publisher (Join-Path $target $name) }
        Assert-Publisher $uninstall
    }
    $exe = Join-Path $target 'Desk Critters.exe'
    if ($Sign) {
        # Verify the same native handoff that a download uses, including the
        # timestamp, publisher, file version and hash. Cancel before restart.
        $env:DC_PARENT = "$PID"
        $env:DC_EXE = $exe
        $env:DC_SETUP = $setup
        $env:DC_VERSION = "$($manifest.version).0"
        $env:DC_SHA256 = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash
        $script = Get-Content -Raw -LiteralPath (Join-Path $root 'desktop\install-windows.ps1')
        $shell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
        $ready = 'cancel' | & $shell -NoLogo -NoProfile -NonInteractive -Command $script
        if ($LASTEXITCODE -ne 0 -or $ready -ne 'ready') { throw 'Update handoff failed' }
        Remove-Item Env:DC_PARENT, Env:DC_EXE, Env:DC_SETUP, Env:DC_VERSION, Env:DC_SHA256
    }
    # Apply over an existing per-user install in a path containing spaces.
    $flags = '{0} /NOCLOSEAPPLICATIONS /NORESTARTAPPLICATIONS /DIR="{1}"' -f $silent, $target
    Write-Host 'Testing an in-place upgrade'
    $upgrade = Start-Process $setup -ArgumentList $flags -Wait -PassThru
    if ($upgrade.ExitCode -ne 0) { throw 'In-place update failed' }
    Write-Host 'Launching the installed app and checking the pet windows'
    & node (Join-Path $PSScriptRoot 'check-desktop.js') win32 --installed $target --check-launch
    if ($LASTEXITCODE -ne 0) { throw 'Installed app failed to load the pets' }
    Write-Host 'Testing removal of the installed app'
    $remove = Start-Process $uninstall -ArgumentList $silent -Wait -PassThru
    if ($remove.ExitCode -ne 0 -or (Test-Path $exe)) { throw 'Uninstall failed' }
}
Write-Host $setup
