# Contributing to Desk Critters

Try the [offline Studio](README.md#build-from-source) first. Most animation changes can be developed and reviewed there. You can build, test and propose a change without any signing credentials.

## Set up a checkout

Clone your fork, install Node.js 24.22.1 and pnpm 10.29.3, and run these commands from the root.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

Open `index.html` directly. The scene and pet can be selected with a query string such as `?dog=clementine&scene=pounce` or `?dog=all&scene=together`. Rebuild after editing the animation sources. Studio, the desktop app and the tests use the checked-in dog motion tracks.

## Find the right part of the app

| Area | Start here |
| --- | --- |
| Shared body, head, coat and limbs | [src/body.js](src/body.js), [src/head.js](src/head.js), [src/coat.js](src/coat.js), [src/legs.js](src/legs.js) |
| Molly's proportions, collar and point | [src/molly.js](src/molly.js), [src/field.js](src/field.js), [src/quail.js](src/quail.js) |
| Lady's brindle, feathered tail and belly rub | [src/lady.js](src/lady.js), [src/belly.js](src/belly.js) |
| Dutch's curls, ears and grin | [src/dutch.js](src/dutch.js), [src/dutch-head.js](src/dutch-head.js), [src/grin.js](src/grin.js) |
| Ziggy's shaggy coat, ears and head tilt | [src/ziggy.js](src/ziggy.js), [src/ziggy-head.js](src/ziggy-head.js), [src/tilt.js](src/tilt.js) |
| Shared play and Clementine's swats | [desktop/pair.cjs](desktop/pair.cjs), [src/play.js](src/play.js), [src/swat.js](src/swat.js) |
| Cat models and gestures | [src/cat/model.js](src/cat/model.js), [src/cat/actions.js](src/cat/actions.js) |
| Cat coats | [src/cat/coats.js](src/cat/coats.js), [src/cat/markings.js](src/cat/markings.js), [src/cat/calico.js](src/cat/calico.js), [src/cat/maine.js](src/cat/maine.js) |
| Cat gait, pickup and live routines | [src/cat/gait.js](src/cat/gait.js), [src/cat/live.js](src/cat/live.js), [src/cat/scenes.js](src/cat/scenes.js) |
| Captured movement, foot contacts and live behavior | [src/motion.js](src/motion.js), [src/gait.js](src/gait.js), [src/live.js](src/live.js) |
| Update checks and installation | [desktop/updates.cjs](desktop/updates.cjs), [desktop/update-feed.cjs](desktop/update-feed.cjs), [desktop/install.cjs](desktop/install.cjs) |
| Versioning and release downloads | [tools/version.js](tools/version.js), [tools/release.js](tools/release.js), [release guide](docs/RELEASING.md) |
| Interaction and play | [src/interaction.js](src/interaction.js), [src/play.js](src/play.js), [desktop/pair.cjs](desktop/pair.cjs) |
| Browser stage | [src/main.js](src/main.js), [src/studio.js](src/studio.js), [index.html](index.html) |
| Transparent desktop windows | [desktop/app.cjs](desktop/app.cjs), [desktop/pet.cjs](desktop/pet.cjs), [src/overlay.js](src/overlay.js) |
| First launch and settings | [desktop/controls.html](desktop/controls.html), [desktop/controls.js](desktop/controls.js), [desktop/controls.css](desktop/controls.css) |
| Preferences, placement and native helpers | [desktop/events.cjs](desktop/events.cjs), [desktop/placement.cjs](desktop/placement.cjs), [native/](native/) |

Each desktop pet has its own window. Group play and swats wait for the participants to reach their marks before starting a shared clock. The pets leave space for each other based on their order across the screen. Studio draws them on a single stage. Test both views if you change the timing.

### Proposing a new pet

Open a pet idea with a species, a few distinguishing features and one characteristic movement. For an implementation, include a neutral pose, movement, rest and a response to being picked up. Check that a click or a drag can interrupt an activity.

The cats use a feline skeleton, gait and gestures. They share the dogs' coat renderer, leg solver, pointer handling and movement planning. Start with [the roster](desktop/roster.cjs) for the supported selections. The saved `dogs` array contains the selected pet IDs. An empty array hides everyone. Preserve old selections such as `both` for Stella and Molly. Show species-specific actions only when they apply.

Include a 224 × 216 portrait at `desktop/<pet-id>.png`. [The packager](tools/package.js) includes a portrait for every ID in the roster. After `pnpm build`, try `pnpm review --dog blueboy --view face --scene blink --width 224 --height 216 --times 0` to render a portrait in `review/`.

Use references you have permission to share. Keep personal photos, source captures and private material outside Git. Credit any reusable data, models, sounds or artwork in [the notices](desktop/credits.txt) and describe their license in the pull request.

### Motion data

Run `pnpm compare` and open [compare.html](compare.html) directly from disk. Select a shared scene, scrub to a footfall and click a pet name to adjust its movement. Solo mode shows the selected pet at a larger size. Export settings saves a JSON reference for tuning. It does not change the desktop pets.

The shared activity catalog and preference validation are in [desktop/behavior.cjs](desktop/behavior.cjs). [src/routine.js](src/routine.js) chooses activities using recent behavior. [src/activities.js](src/activities.js) places the pet and prop on the same clock. [src/social.js](src/social.js) samples the shared scenes planned by [desktop/pair.cjs](desktop/pair.cjs). After packaging, run `pnpm check:mac --check-behavior` or `pnpm check:win --check-behavior` to exercise opt-in settings and cleanup in a temporary profile.

The [dataset credit](README.md#licenses-and-credits) covers the checked-in tracks. To rebuild them from version 1 of the dataset, extract `raw_bvh_data` under `review/capture/` and run `pnpm bake`. You can also pass the path to that directory as an argument. Check changes to `assets/motion.json` deliberately. Ordinary builds need no dataset download.

## Verify a change

- Run `pnpm test`. Add a focused regression test for a meaningful behavior change.
- For rendering or UI work, install Google Chrome and run `pnpm check:studio`. This uses Playwright against the local file, including a narrow viewport. Screenshots go to `review/`.
- After `pnpm build`, capture a pose with `pnpm review --dog molly --scene point --times 1.38,3.72,6.48` or `pnpm review --dog dutch --scene grin --times 1.2,3.34,4.79`. Video previews such as `pnpm dutch`, `pnpm ziggy`, `pnpm lady`, `pnpm clementine`, `pnpm clio` and `pnpm blueboy` also need FFmpeg with libx264.
- For a desktop change, build the [appropriate package](README.md#build-from-source). Run `pnpm check:mac --check-launch` or `pnpm check:win --check-launch` to confirm the first-run defaults and render every pet. Add `--review-frames` for a preview at `review/desktop-welcome.png` and `--universal` for a universal Mac build.
- To verify a Mac disk image, run `pnpm check:mac --dmg --check-launch`. It mounts the image read-only, verifies the app and Applications link, starts the pets and ejects the disk.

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
