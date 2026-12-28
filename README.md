# Desk Critters

**Animated 3D pets for macOS and Windows.** Stella, Molly, Lady, Dutch, Ziggy, Clementine, Clio and Blue Boy wander around your desktop and nap when things get quiet. Pick up a pet to move to another display, or hold Shift and rub behind an ear.

[Download](#download) · [Controls](docs/GUIDE.md) · [Build from source](#build-from-source) · [Contribute](CONTRIBUTING.md)

![Stella, Clementine, Lady, Blue Boy, Dutch, Clio, Molly and Ziggy sit together for a family portrait in Studio](docs/studio.png)

## Download

Choose a download below or [read the latest release notes](https://github.com/bhowerton/desk-critters/releases/latest).

| Platform | Download | How to start |
| --- | --- | --- |
| macOS 13 or later, Apple silicon and Intel | [Universal DMG](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-mac.dmg) | Drag **Desk Critters** to **Applications** and open it there, or double-click the app on the disk image and choose **Install**. |
| Windows 10 or 11, x64 | [Windows installer](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-Windows-x64.exe) | Run the installer, then open **Desk Critters** from Start. |
| Browser with WebGL 2 | [Offline Studio ZIP](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-Studio.zip) | Extract the entire ZIP and open `index.html`. The pets stay in the browser tab. |

The release workflow signs and notarizes the Mac app and disk image, signs the Windows app and installer, and includes a [SHA-256 checksum list](https://github.com/bhowerton/desk-critters/releases/latest/download/SHA256SUMS.txt). The expected publisher is **Point Dynamics, LLC**.

**Updates** are in the paw menu under **About Desk Critters**. Signed desktop releases check for a newer version at launch and daily. You choose when to install by default. Select **Install when idle** for automatic installation or **Off** to check only on request. [How updates work](docs/GUIDE.md#updates)

## Meet the pets

- **Stella** is an Australian cattle dog and German shepherd mix. Choose **The stare** and see how long you can hold out before scratching her chin.
- **Molly** is a German Shorthaired Pointer. Choose **Find a bird** to watch her work a scent, lift a paw and hold her point as the quail takes flight.
- **Lady** has a dark brindle coat, spotted white paws and a long, feathery tail. Try **Belly rub** or watch her settle with her chin on her paws.
- **Dutch** is a Goldendoodle with white curls and floppy cream ears. At about 75 pounds, he’s roughly Lady’s size. Choose **Big grin** to see him trot over, tilt his head and flash a smile.
- **Ziggy** is a small, shaggy black terrier mix with a brown beard, an underbite and feathery, fringed ears. Choose **Head tilt** to see him trot over, sit down and work out what you just said, one ear at a time.
- **Clementine** is a brown tabby with a ringed tail and a blue paw tag. Watch her wiggle before she pounces on yarn, knead with alternating paws or curl up with a paw over her eyes.
- **Clio** is a green-eyed calico with a black patch over her right eye. Choose **Loaf and watch** to see her tuck in her white paws, prick an ear and follow something only she can see.
- **Blue Boy** is a large, silver-gray Maine Coon with sea-green eyes, a plumed tail and a blue star tag. Choose **Lounge** to see him stretch out one front paw and tilt his head.

When a curious dog gets too close, Clementine may swat a few times. The dog usually backs away at the first tap.

Open **Activities → More activities** to throw a tennis ball, chase a laser dot, start a round of zoomies or introduce two pets on the same display. Try **Molly → A family of quail**, **Dutch → Steal a sock** or **Blue Boy → Cardboard box**. In Studio, choose **More** under any pet or group.

Under **Settings → Behavior**, choose the pace for everyone or customize one pet. Sounds and bathroom breaks start turned off. Pets take care of themselves, even when you leave them alone. Over a few visits, each one learns where you like to scratch and leans that way when your hand comes over.

The first time you open the desktop app, choose your pets and their size. All eight are selected at **Small** to start. Click a portrait to switch that pet on or off, then confirm your choices. Pets stay along the bottom of the screen by default. Choose **Settings → Movement → Roam freely** to let them explore the rest of the desktop.

Find the **paw** in the Mac menu bar or Windows notification area. Open **Settings** to change the size or show and hide pets. Right-click a pet for a short menu of its favorites. **Quiet mode** pauses surprises and reminders. **Click through pets** lets you work underneath them.

In Studio, choose **All → Family portrait** to see everyone together. In **Cats → Play together**, Blue Boy reaches for the yarn as Clementine and Clio pass it back and forth. For a quieter moment, try **Blue Boy → More → Lounge** or **Clio → More → Loaf and watch**.

See the [desktop and Studio guide](docs/GUIDE.md) for gestures, keyboard shortcuts, walk reminders and multi-display controls.

## Privacy

The pets work offline without an account. Desktop update checks contact GitHub. Studio runs entirely offline. The app uses pointer position, local time, display layout, lock state and the time since your last keyboard or mouse input, but not what you type. On a Mac it also counts key presses, without seeing which keys, so pets can step aside while you type. You can turn that off. During window play a small helper reports the front window's rectangle. [Details and settings locations](docs/GUIDE.md#privacy-and-settings)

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
| Universal Mac disk image | Xcode Command Line Tools, Python 3.11+ with pip | `pnpm package:mac --universal` then `pnpm dmg:mac` |
| Windows x64 app | Go | `pnpm package:win` |
| Windows installer | Windows, PowerShell 7, [Inno Setup 7](https://jrsoftware.org/isinfo.php) | `pnpm installer:win` after packaging |
| Offline Studio | `zip` or Windows `tar.exe` | `pnpm package:studio` |

Outputs go to `release/`. Local Mac builds use an ad hoc signature. Local Windows builds are unsigned. See [contributor instructions](CONTRIBUTING.md) for checks and [release setup](docs/RELEASING.md) for signed downloads.

## Contributing

New pets, animation improvements, bug reports and accessibility fixes are welcome. Start with [how to contribute](CONTRIBUTING.md), including how to propose a new species. Please [report security issues privately](SECURITY.md).

## Licenses and credits

Choose the [MIT License](LICENSE-MIT) or [Apache License 2.0](LICENSE-APACHE) for the original code and artwork.

The motion tracks in `assets/motion.json` are adapted from [Lei Han and colleagues' dog motion capture dataset, version 1](https://doi.org/10.6084/m9.figshare.24968946.v1), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We trimmed, filtered, resampled, scaled, retimed and retargeted selected clips and adjusted poses, foot contacts and trajectories. The cats' models, coats and movements are built in code. See [full attribution and Three.js notices](desktop/credits.txt) and the [Go runtime license](native/GO-LICENSE.txt). Desktop packages also include the Electron and Chromium notices.
