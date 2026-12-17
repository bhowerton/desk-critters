[Setup]
AppId={#AppId}
AppName=Desk Critters
AppVersion={#AppVersion}
AppPublisher=The Desk Critters contributors
AppPublisherURL=https://github.com/bhowerton/desk-critters
AppSupportURL=https://github.com/bhowerton/desk-critters/issues
AppUpdatesURL=https://github.com/bhowerton/desk-critters/releases
VersionInfoVersion={#AppVersion}.0
DefaultDirName={localappdata}\Programs\Desk Critters
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
SetupArchitecture=x64
MinVersion=10.0
UninstallDisplayIcon={app}\Desk Critters.exe
SetupIconFile=..\assets\desk-critters.ico
OutputBaseFilename=Desk-Critters-Windows-x64
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
#ifdef SignRelease
SignTool=azure
SignedUninstaller=yes
#endif

[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\Desk Critters"; Filename: "{app}\Desk Critters.exe"; AppUserModelID: "{#AppId}"

[Run]
Filename: "{app}\Desk Critters.exe"; Description: "Launch Desk Critters"; Flags: nowait postinstall skipifsilent
