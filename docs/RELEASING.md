# Releasing Desk Critters

The [Release workflow](../.github/workflows/release.yml) builds signed desktop downloads, a signed update feed, checksums and an offline Studio ZIP. The same version appears in the app, both installers, the tag and the update feed. Publishing a draft is the manual step that makes an update available.

| Trigger | Result |
| --- | --- |
| Push to `main` | Quick version, syntax and test checks. |
| Pull request or manual **CI** | Run tests and Studio checks, launch the universal Mac DMG and verify the Mac updater ZIP. Install, upgrade, launch and uninstall on Windows. No signing credentials are used. Tick **Save the unsigned Windows test installer** on a manual run to download the installer. |
| **Actions → Release → Run workflow** on `main` | Use production signing services. Save the signed downloads and verified updater files as workflow artifacts for seven days. This does not create a release. |
| Push `vX.Y.Z` with repository variable `CI_RELEASES=true` | Check the commit is on `main` and the tag matches both manifests and the changelog. Run tests alongside the protected builds. Create a draft only after the checks and both signatures pass. |
| Push a tag with `CI_RELEASES` unset or false | Skip release jobs. |

## First-time setup

1. Create the empty GitHub repository with `main` as the default branch. The links assume [bhowerton/desk-critters](https://github.com/bhowerton/desk-critters). If the owner or slug changes, update the links in the manifests, docs, GitHub templates, installer and credits before publication. Choose the desktop app ID before the first public build and keep it stable for upgrades.
2. Push the source on `main` and confirm **CI** passes. For an existing local repository with no remote, use these commands after creating the empty GitHub repository.

   ```sh
   git remote add origin https://github.com/bhowerton/desk-critters.git
   git push -u origin main
   ```

   Enable [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository). Protect `main` and limit creation and updates of `v*` tags to release maintainers.
3. Create a GitHub [environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) named **release**. Under deployment branches and tags, select the branch `main` and a separate tag rule `v*`. Set required reviewers. Check the commit, dependencies and workflow changes before approving a signing job.
4. Add the nine [environment secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) below. Keep signing files outside the checkout. A separate repository needs its own secret configuration.
5. Run **Release** manually from `main` and approve the protected jobs. Test the signed downloads on both operating systems. Check that the **Desk-Critters-updates** artifact contains `latest.json`, `notes.md` and `SHA256SUMS.txt`. The two partial JSON files stay in the native job artifacts. Once satisfied, set the repository **Actions variable** `CI_RELEASES` to `true`. Leave it unset to keep tag builds off.

### macOS signing and notarization

Use Python 3.11 or later with pip for the disk image. The build installs the hash-pinned Finder layout tools in a temporary directory. The artwork uses the family portrait in `docs/studio.png`. If you change the portrait, check the result of `swift tools/dmg-background.swift review` against the icon positions in `tools/dmg.json`.

The Mac install helper verifies the app ID and Developer ID team before it can replace another copy. Keep the requirement in `native/install.m` in sync with the signing identity. The signed build checks its own identity before creating the disk image. Test a fresh install and a running upgrade on a separate Mac account, including declining the prompt, opening an existing newer installation, and opting into login. Development builds and smoke checks skip the prompt and never change login items.

| Environment secret | Value |
| --- | --- |
| `APPLE_CERTIFICATE` | Base64-encoded PKCS#12 export containing one Developer ID Application identity and its private key |
| `APPLE_CERTIFICATE_PASSWORD` | Password used to export that file |
| `APPLE_API_KEY` | App Store Connect team API key ID |
| `APPLE_API_ISSUER` | Issuer ID associated with that key |
| `APPLE_API_KEY_P8` | Raw multiline contents of the App Store Connect `.p8` key |

For example, the following GitHub CLI commands read the certificate and private key directly from files. Run them from a checkout linked to the intended repository, replacing the paths with yours.

```sh
base64 < /secure/path/developer-id.p12 | gh secret set APPLE_CERTIFICATE --env release
gh secret set APPLE_API_KEY_P8 --env release < /secure/path/AuthKey_ID.p8
```

[The Mac packaging script](../tools/mac-dmg.sh) imports the certificate into a temporary keychain, signs the nested code and app with the hardened runtime, verifies the timestamp, and submits the app to [Apple's notary service](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow). It staples the accepted ticket to the app before creating the disk image. It signs, notarizes and staples the disk image, checks both with Gatekeeper and cleans up the temporary keychain and files. A rejection stops the release. Use the submission ID in the logs with `xcrun notarytool log` to investigate.

### Windows signing

| Environment secret | Value |
| --- | --- |
| `AZURE_TENANT_ID` | Microsoft Entra directory ID |
| `AZURE_CLIENT_ID` | Application ID for the signing service principal |
| `AZURE_CLIENT_SECRET` | Current client secret value |

Grant the service principal [Artifact Signing Certificate Profile Signer](https://learn.microsoft.com/en-us/azure/artifact-signing/tutorial-assign-roles) on the intended certificate profile. The workflow defaults to the existing East US account. These optional environment variables identify the public signing configuration.

| Variable | Default |
| --- | --- |
| `AZURE_SIGN_ACCOUNT` | `pointdynamics` |
| `AZURE_SIGN_PROFILE` | `PointDynamicsPublic` |
| `AZURE_SIGN_SUBJECT` | `Point Dynamics, LLC` (exact certificate simple name) |

The [installer script](../tools/windows-installer.ps1) uses [Microsoft SignTool and the Azure signing client](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations) to timestamp the app and window helper. [Inno Setup](https://jrsoftware.org/ishelp/topic_setup_signtool.htm) signs the uninstaller and installer with the same profile. The job checks the publisher, timestamp and signature validity, then installs, launches and removes the packaged app on a fresh runner. A missing secret or a failed verification blocks the draft.

### Update signing

The ninth environment secret is **UPDATER_PRIVATE_KEY**, the raw multiline Ed25519 private key in PKCS#8 PEM format. The matching public key is pinned in [update-feed.cjs](../desktop/update-feed.cjs). Keep an encrypted backup of the private key. Use the same pair for every release. A new private key alone cannot sign updates for existing installations.

Before configuring the secret, compare the following command’s public output with the base64 public key in the app.

```sh
openssl pkey -in ~/.config/desk-critters/updater.key -pubout -outform DER | openssl base64 -A
```

When ready to provision the protected environment, send the private key directly from its file.

```sh
gh secret set UPDATER_PRIVATE_KEY --repo bhowerton/desk-critters --env release < ~/.config/desk-critters/updater.key
```

Each native job signs the final bytes’ SHA-256 digest together with the app ID, platform, version, download URL, file size, build time and changelog notes. The Mac ZIP contains the stapled app. Windows reuses the signed per-user installer. The merge job independently verifies both signatures and hashes before creating one `latest.json`. The draft job alone has write permission and checks the tag again before creating the draft.

Installed copies check [the latest release feed](https://github.com/bhowerton/desk-critters/releases/latest/download/latest.json). A missing feed is normal before the first release. The app verifies the signature, downloads a version-specific asset and checks its length and digest. [Electron’s native macOS updater](https://www.electronjs.org/docs/latest/api/auto-updater) stages the verified local ZIP. On Windows, the updater checks the timestamped Authenticode signatures, matches the publisher and installer version, waits for exit and runs [Inno Setup silently](https://jrsoftware.org/ishelp/topic_setupcmdline.htm) in the original directory. Neither platform installs an older or equal version.

## Ship a version

1. Finish the first [changelog](../CHANGELOG.md) entry. For subsequent releases add a `## Unreleased` section at the top with the notes users should see. Choose a stable, increasing three-part version. The preparation command promotes those notes and updates [package.json](../package.json) and [desktop/package.json](../desktop/package.json) locally. Review the diff and third-party notices, then commit and merge into `main`.

   ```sh
   pnpm release:prepare 0.8.0
   pnpm release:check v0.8.0
   pnpm test
   ```

2. From the reviewed commit, tag the version. For the first release, use the following commands.

   ```sh
   git tag -a v0.8.0 -m "Desk Critters 0.8.0"
   git push origin v0.8.0
   ```

3. Approve the two signing jobs after reviewing the commit. Open the draft under **Releases**. Review the notes from the changelog and GitHub. Editing the draft description only changes the GitHub page. Changing in-app notes requires rebuilding the signed feed. Check for these six assets.

   - `Desk-Critters-mac.dmg`
   - `Desk-Critters-mac.zip`
   - `Desk-Critters-Windows-x64.exe`
   - `Desk-Critters-Studio.zip`
   - `latest.json`
   - `SHA256SUMS.txt`

4. Verify the files and test a fresh install. On macOS run `shasum -a 256 -c SHA256SUMS.txt` with all downloads in one directory. On Windows compare `Get-FileHash .\Desk-Critters-Windows-x64.exe` to the corresponding line and inspect `Get-AuthenticodeSignature .\Desk-Critters-Windows-x64.exe`. Confirm every pet loads, the paw menu opens and the visibility buttons work. Extract Studio and open `index.html`.
5. Publish as the latest full release. Check the [README download links](../README.md#download) and feed. From the second release on, check for updates from a previous signed installation, review the notes, install, and confirm the version and preserved preferences on both systems. Automatic installation is opt-in and waits two days after [public release](https://docs.github.com/en/rest/releases/releases#get-the-latest-release), even if the draft is older.

To pause tag releases, clear `CI_RELEASES`. This leaves the current published feed active. Manual signing still requires access to the release environment. If a credential is exposed, pause distribution, revoke affected service credentials, replace the environment secrets and review recent builds. A compromised updater key requires a trusted reinstallation path with a new public key. For a published fix, issue a higher version and a new tag.
