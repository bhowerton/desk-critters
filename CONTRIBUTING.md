# Contributing to Desk Critters

Try the [offline Studio](README.md#build-from-source) first. Most animation changes can be developed and reviewed there. You can build, test and propose a change without any signing credentials.

## Set up a checkout

Clone your fork, install Node.js 24.22.1 and pnpm 10.29.3, and run these commands from the root.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Open `index.html` directly. The scene and pet can be selected with a query string such as `?dog=molly&scene=point`. Rebuild after editing the animation sources. Studio, the desktop app and the tests use the checked-in motion tracks.

## Find the right part of the app

| Area | Start here |
| --- | --- |
| Shared body, head, coat and limbs | [src/body.js](src/body.js), [src/head.js](src/head.js), [src/coat.js](src/coat.js), [src/legs.js](src/legs.js) |
| Molly's proportions, collar and point | [src/molly.js](src/molly.js), [src/field.js](src/field.js), [src/quail.js](src/quail.js) |
| Captured movement, foot contacts and live behavior | [src/motion.js](src/motion.js), [src/gait.js](src/gait.js), [src/live.js](src/live.js) |
| Interaction and play | [src/interaction.js](src/interaction.js), [src/play.js](src/play.js), [desktop/pair.cjs](desktop/pair.cjs) |
| Browser stage | [src/main.js](src/main.js), [src/studio.js](src/studio.js), [index.html](index.html) |
| Transparent desktop windows | [desktop/app.cjs](desktop/app.cjs), [desktop/pet.cjs](desktop/pet.cjs), [src/overlay.js](src/overlay.js) |
| Preferences, placement and native helpers | [desktop/events.cjs](desktop/events.cjs), [desktop/placement.cjs](desktop/placement.cjs), [native/](native/) |

Each desktop pet has its own window. Paired play waits for both pets to reach their marks before starting a shared clock. Studio draws the same choreography on a single stage. Test both views if you change the timing.

### Proposing a new pet

Open a pet idea with a species, a few distinguishing features and one characteristic movement. A cat might track a moving pointer with its ears and settle into a loaf. For an implementation, include a neutral pose, movement, rest and a response to being picked up. Check that a click or a drag can interrupt an activity.

The current rig and paired choreography were built for Stella and Molly. A new species may need its own skeleton, gait and gestures. The two selectors and saved `dogs` preference currently support `stella`, `molly` and `both`. Preserve those values or include a migration when expanding the selection model. Keep species-specific actions out of the shared menu when they do not apply.

Use references you have permission to share. Keep personal photos, source captures and private material outside Git. Credit any reusable data, models, sounds or artwork in [the notices](desktop/credits.txt) and describe their license in the pull request.

### Motion data

The [dataset credit](README.md#licenses-and-credits) covers the checked-in tracks. To rebuild them from version 1 of the dataset, extract `raw_bvh_data` under `review/capture/` and run `pnpm bake`. You can also pass the path to that directory as an argument. Check changes to `assets/motion.json` deliberately. Ordinary builds need no dataset download.

## Verify a change

- Run `pnpm test`. Add a focused regression test for a meaningful behavior change.
- For rendering or UI work, install Google Chrome and run `pnpm check:studio`. This uses Playwright against the local file, including a narrow viewport. Screenshots go to `review/`.
- After `pnpm build`, capture a pose with `pnpm review --dog molly --scene point --times 1.38,3.72,6.48`. For a video of the pair, `pnpm companions` also needs FFmpeg with libx264.
- For a desktop change, build the [appropriate package](README.md#build-from-source). Run `pnpm check:mac --check-launch` or `pnpm check:win --check-launch`. Add `--universal` to Mac checks when testing the universal build.
- To verify a Mac disk image, run `pnpm check:mac --dmg --check-launch`. It mounts the image read-only, verifies the app and Applications link, starts both pets and ejects the disk.

On a Mac, these longer checks cover rendering, placement, multiple displays, the activity menu and interacting pets.

```sh
pnpm package:mac
pnpm check:mac --review-frames
pnpm check:mac --review-frames --check-travel
pnpm check:mac --check-pair
```

Smoke checks use temporary preferences. Quit a running development build before packaging over it, or set `DESK_CRITTERS_OUTPUT` to a different directory for both packaging and checking. The first package build downloads the pinned Electron runtime. The Windows helper uses Go and can be cross-compiled from macOS. Local installer builds use Inno Setup 7 on Windows. If you used a custom installation folder, add the directory containing `ISCC.exe` to your PATH. CI downloads a checksum-verified compiler on a disposable runner.

## Send a pull request

Explain what changed, which checks you ran and any remaining limits. A small capture helps reviewers see a pose or a UI change. Crop out unrelated windows and remove personal information. Please keep feedback respectful and specific. CI checks the Studio, macOS package and Windows installer without signing secrets.

By contributing original work, you agree to make it available under the project's [dual license](README.md#licenses-and-credits). Use [private reporting](SECURITY.md) for vulnerabilities. Maintainers can follow the [release guide](docs/RELEASING.md).
