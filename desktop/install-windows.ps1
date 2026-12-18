# Executed from inside app.asar by the installed app, with fixed arguments.
# The parent keeps running until this process has validated the download.
$ErrorActionPreference = 'Stop'
$parent = [Diagnostics.Process]::GetProcessById([int]$env:DC_PARENT)
$exe = $env:DC_EXE
$setup = $env:DC_SETUP
$dir = Split-Path -LiteralPath $exe

function Get-Publisher($path) {
    $signature = Get-AuthenticodeSignature -LiteralPath $path
    if ($signature.Status -ne 'Valid' -or -not $signature.TimeStamperCertificate) {
        throw 'Invalid or untimestamped signature'
    }
    return $signature.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
}

# Deny modification or replacement until the installer has finished.
$lock = [IO.File]::Open($setup, 'Open', 'Read', 'Read')
try {
    $publisher = Get-Publisher $exe
    if (-not $publisher -or (Get-Publisher $setup) -ne $publisher) { throw 'Wrong publisher' }
    $v = [Diagnostics.FileVersionInfo]::GetVersionInfo($setup)
    $version = $v.FileMajorPart, $v.FileMinorPart, $v.FileBuildPart, $v.FilePrivatePart -join '.'
    if ($version -ne $env:DC_VERSION) { throw 'Wrong installer version' }
    if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne $env:DC_SHA256) { throw 'Wrong digest' }
    [Console]::WriteLine('ready')
    if ([Console]::ReadLine() -ne 'install') { exit 0 }
    if (-not $parent.WaitForExit(60000)) { exit 1 }

    try {
        $flags = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /NOCLOSEAPPLICATIONS /NORESTARTAPPLICATIONS /DIR="{0}"' -f $dir
        $install = Start-Process -FilePath $setup -ArgumentList $flags -Wait -PassThru
        if ($install.ExitCode -ne 0) { throw 'Installer failed' }
    } finally {
        # Reopen the previous version too if Setup rolled back. The app
        # compares its own version to the pending one before reporting success.
        $lock.Dispose()
        Remove-Item -LiteralPath $setup -ErrorAction SilentlyContinue
        $folder = Split-Path -LiteralPath $setup
        if ((Split-Path -Leaf $folder) -like 'update-??????') {
            try { [IO.Directory]::Delete($folder) } catch { }
        }
        if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe -WorkingDirectory $dir }
    }
} finally {
    $lock.Dispose()
}
