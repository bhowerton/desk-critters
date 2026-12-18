# Security

Please report vulnerabilities through [GitHub private vulnerability reporting](https://github.com/bhowerton/desk-critters/security/advisories/new). If the form is unavailable, open an issue requesting a private contact channel without describing the vulnerability.

Include the app version, operating system, installation source, impact and steps to reproduce. Remove any personal files, tokens and signing credentials from attachments. Please keep details private while maintainers investigate.

Security fixes target the latest release and the `main` branch. Download installers from [GitHub Releases](https://github.com/bhowerton/desk-critters/releases) and check their signatures. The accompanying `SHA256SUMS.txt` lists the expected SHA-256 hashes.

Desktop updates verify an Ed25519 signature over the release details and expected file digest, then check the downloaded bytes before installation. macOS checks the app’s code signature. Windows checks both the installed app and the installer for valid, timestamped signatures from the same publisher. If verification fails, stop and report the version and platform privately.

See [what data the app uses](docs/GUIDE.md#privacy-and-settings) and [how releases are signed](docs/RELEASING.md).
