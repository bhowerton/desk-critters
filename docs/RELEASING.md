# Releasing Desk Critters

The [Release workflow](../.github/workflows/release.yml) builds a universal Mac disk image, a Windows x64 installer and an offline Studio ZIP. Only a version tag can create a GitHub release. Publishing it is a separate manual step.

| Trigger | Result |
| --- | --- |
| Pull request, push to `main` or manual **CI** | Run tests, build and launch the local Mac app, create a DMG, then install, launch and uninstall on Windows. These jobs use no signing credentials. |
| **Actions → Release → Run workflow** on `main` | Build signed test downloads in the run's artifacts, retained for seven days. This uses the production signing services. |
| Push `vX.Y.Z` with repository variable `CI_RELEASES=true` | Check that the commit is on `main` and matches both manifests. Build and sign. When both platforms pass, create a draft with checksums. |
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
4. Add the eight [environment secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) below. Keep signing files outside the checkout. A separate repository needs its own secret configuration.
5. Run **Release** manually from `main` and approve the protected jobs. Download and test the artifacts on both operating systems. Once satisfied, set the repository **Actions variable** `CI_RELEASES` to `true`. Leave it unset to keep tag builds off.

### macOS signing and notarization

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

## Ship a version

1. Update `version` in both [package.json](../package.json) and [desktop/package.json](../desktop/package.json). Use three decimal components. Update the [changelog](../CHANGELOG.md), review third-party notices and merge the changes into `main`.
2. From the reviewed commit, tag the version. For the first release, use the following commands.

   ```sh
   git tag -a v0.6.0 -m "Desk Critters 0.6.0"
   git push origin v0.6.0
   ```

3. Approve the two signing jobs after reviewing the commit. Open the draft under **Releases**. Include the user-facing changelog entries in the release notes. Check for exactly these downloads.

   - `Desk-Critters-mac.dmg`
   - `Desk-Critters-Windows-x64.exe`
   - `Desk-Critters-Studio.zip`
   - `SHA256SUMS.txt`

4. Verify the files and test a fresh install. On macOS run `shasum -a 256 -c SHA256SUMS.txt` with all downloads in one directory. On Windows compare `Get-FileHash .\Desk-Critters-Windows-x64.exe` to the corresponding line and inspect `Get-AuthenticodeSignature .\Desk-Critters-Windows-x64.exe`. Confirm both pets load and the paw menu opens. Extract Studio and open `index.html`.
5. Publish the draft as the latest release. Check the [README download links](../README.md#download). The filenames stay constant across versions so visitors can use the same links.

To pause tag releases, clear `CI_RELEASES`. Manual signing still requires access to the release environment. If a credential is exposed, revoke it at the provider, replace the environment secret and review recent builds before resuming. For a published fix, issue a new version and tag.
