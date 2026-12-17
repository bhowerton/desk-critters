# Using Desk Critters

The desktop app opens as pets on a transparent layer. Look for the **paw** in the menu bar on macOS or the notification area on Windows. Check the hidden icons menu if Windows has tucked it away. Choose **About Desk Critters** to check the version and find the credits and licenses.

## Getting their attention

| Try | What happens |
| --- | --- |
| Click a pet or make a small rubbing motion | She leans into the scratch. Try the ears, chest and back. |
| Hold Shift and drag | Give a longer scratch without picking her up. Release to see her nudge toward the pointer. |
| Drag a pet | She tucks her paws, swings with the movement and settles where you let go. |
| Right-click a pet | Open the paw menu with that pet selected for individual activities. |
| Choose **Come here** | Call the selected pet over, even if she is asleep. |
| Choose **Hide** in the paw menu | The pets disappear until you choose **Show**. Use **Quit Desk Critters** to close the app. |

In **Settings → Pets**, choose **Stella**, **Molly** or **Both**. With both present, **Activities** also has a selector for individual actions.

**The stare** brings Stella to the center and keeps her gaze on you until you respond. **Find a bird** sends Molly looking for a quail. She slows down as she finds the scent, then holds one paw up and tracks the bird as it flies. **Play together** brings the pets to the same display for a shared game. On smaller screens, they trade bows in place. Petting or moving either one interrupts play.

## Space to work

- **Roam freely** lets the pets walk around the work area. **Stay at the bottom** in the paw menu keeps them near the Dock or taskbar. Window play pauses in this mode.
- With multiple displays connected, turn off **Walk between displays** to keep the pets on their respective screens. You can always drag a pet to another display or use **Move to display**.
- **Settings → More options → Click through pets** passes clicks to the app underneath. Use the paw menu to turn it off before trying to drag or pet them.
- **Rest on a window** and **Peek around a window** work best when the foreground window has room above or beside it. The pets can use a screen edge when no window fits. **Play around windows** controls spontaneous window play.

## Daily routines

Set **Walk reminder** to a local time or switch it off. The default is 6 PM. Once a day, if the app is visible and active during the first 15 minutes after that time, a pet brings you a red leash. This reminder happens inside Desk Critters.

**Quiet mode** pauses reminders and spontaneous activities. You can still select activities manually. Try **Take a nap**, **Stretch and yawn** or **Sweet dreams**.

## Offline Studio

Extract the full [Studio ZIP](https://github.com/bhowerton/desk-critters/releases/latest/download/Desk-Critters-Studio.zip), then open `index.html`. Studio runs in your browser and uses a sample window for window play. Select a pet or **Both** at the top. Use the timeline to scrub through a scene.

| Key | Action |
| --- | --- |
| 0 | Return to live interaction |
| 1 | Welcome home with one pet or Play together with both |
| 2 | The stare with Stella or Find a bird with Molly or both |
| 3 | Afternoon nap |
| 4 | The outside dance with a single pet |
| Space | Pause or resume a scene when a button does not have focus |
| R | Replay the scene |
| D | Toggle desktop size |
| F | Toggle full screen when supported |

Select a single pet and choose **More** for extra scenes. If the view is blank, check that the whole ZIP was extracted and the browser supports WebGL 2.

## Privacy and settings

Each pet checks the transparent pixels of its own canvas so clicks can reach the app underneath. Desk Critters uses the pointer position, display work areas, local time and screen lock state. During a window gesture, a short-lived native helper returns four numbers describing the front window. The animation receives no window titles or desktop screenshots.

**Notice new downloads** is optional and disabled initially. Enabling it may trigger a folder permission prompt. While the pets are visible and active, the watcher briefly uses names, sizes and modification times in the system Downloads folder to recognize completed files. It ignores common temporary extensions. Only a cue reaches the animation. It never opens, moves or uploads the files. Try **Activities → Sniff a download** without granting folder access.

Desk Critters stores your pet selection, size, placement, options and last reminder date in a local file.

| System | Preferences file |
| --- | --- |
| macOS | `~/Library/Application Support/Desk Critters/preferences.json` |
| Windows | `%APPDATA%\Desk Critters\preferences.json` |

Moving from **Stella**? Quit the old app before starting Desk Critters. If the new file is missing, the app imports recognized settings from the old `Stella/stella.json` in the same application data directory. The old file stays intact. To reset preferences, quit the app and move both settings files somewhere safe before relaunching.

To uninstall, quit from the paw menu. Move the Mac app to the Trash or use Windows **Settings → Apps**. You can keep the settings for a future installation.

[Back to the README](../README.md)
