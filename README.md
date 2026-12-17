# Desk Critters

**Animated 3D pets for macOS and Windows.** Stella and Molly wander around your desktop, nap when things get quiet, and sometimes invite each other to play. Pick one up to move her to another display, or hold Shift and rub behind an ear.

[Download](#download) · [Controls](docs/GUIDE.md) · [Build from source](#build-from-source) · [Contribute](CONTRIBUTING.md)

![Desk Critters Studio showing Stella facing Molly, a black and white German Shorthaired Pointer doing a play bow](docs/studio.png)

## Download

Choose a file from the [latest GitHub release](https://github.com/bhowerton/desk-critters/releases/latest). The download links become active with the first published release.

| Platform | Download | How to start |
| --- | --- | --- |
| macOS 13 or later, Apple silicon and Intel | [Universal DMG](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-mac.dmg) | Open the disk image, drag **Desk Critters** to **Applications**, then open the app. |
| Windows 10 or 11, x64 | [Windows installer](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-Windows-x64.exe) | Run the installer, then open **Desk Critters** from Start. |
| Browser with WebGL 2 | [Offline Studio ZIP](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-Studio.zip) | Extract the entire ZIP and open `index.html`. The pets stay in the browser tab. |

The release workflow signs and notarizes the Mac app and disk image, signs the Windows app and installer, and includes a [SHA-256 checksum list](https://github.com/bhowerton/desk-critters/releases/latest/download/SHA256SUMS.txt). The expected publisher is **Point Dynamics, LLC**. To update, quit Desk Critters and install the new version.

## Meet the first two pets

- **Stella** is an Australian cattle dog and German shepherd mix. Choose **The stare** and see how long you can hold out before scratching her chin.
- **Molly** is a German Shorthaired Pointer. Choose **Find a bird** to watch her work a scent, lift a paw and hold her point as the quail takes flight.
- **Both** is the default. Choose **Play together** and watch them trade bows and take turns leading a chase.

Find the **paw** in the Mac menu bar or Windows notification area. Open **Settings → Pets** to switch companions or **Activities** to start a scene. Right-click either pet to select her. **Quiet mode** pauses surprises and reminders. **Click through pets** lets you work underneath them.

See the [desktop and Studio guide](docs/GUIDE.md) for gestures, keyboard shortcuts, walk reminders and multi-display controls.

## Privacy

The pets run locally without an account or a network connection. The app uses pointer position, local time, display layout and lock state. During window play a small helper reports the front window's rectangle. **Notice new downloads** is off by default. When enabled, it checks file metadata locally and sends a cue to the animation without reading file contents. [Details and settings locations](docs/GUIDE.md#privacy-and-settings)

## Build from source

Use Node.js 24.22.1 and pnpm 10.29.3. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Open `index.html` in a WebGL 2 browser to try Studio. It runs directly from disk.

| Target | Additional tools | Command |
| --- | --- | --- |
| Mac app for this Mac | Xcode Command Line Tools | `pnpm package:mac` |
| Universal Mac disk image | Xcode Command Line Tools | `pnpm package:mac --universal` then `pnpm dmg:mac` |
| Windows x64 app | Go | `pnpm package:win` |
| Windows installer | Windows, PowerShell 7, [Inno Setup 7](https://jrsoftware.org/isinfo.php) | `pnpm installer:win` after packaging |
| Offline Studio | `zip` or Windows `tar.exe` | `pnpm package:studio` |

Outputs go to `release/`. Local Mac builds use an ad hoc signature. Local Windows builds are unsigned. See [contributor instructions](CONTRIBUTING.md) for checks and [release setup](docs/RELEASING.md) for signed downloads.

## Contributing

New pets, animation improvements, bug reports and accessibility fixes are welcome. Start with [how to contribute](CONTRIBUTING.md), including how to propose a cat or another species. Please [report security issues privately](SECURITY.md).

## Licenses and credits

Choose the [MIT License](LICENSE-MIT) or [Apache License 2.0](LICENSE-APACHE) for the original code and artwork.

The motion tracks in `assets/motion.json` are adapted from [Lei Han and colleagues' dog motion capture dataset, version 1](https://doi.org/10.6084/m9.figshare.24968946.v1), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We trimmed, filtered, resampled, scaled, retimed and retargeted selected clips and adjusted poses, foot contacts and trajectories. The Studio preview shows these animations. See [full attribution and Three.js notices](desktop/credits.txt) and the [Go runtime license](native/GO-LICENSE.txt). Desktop packages also include the Electron and Chromium notices.
