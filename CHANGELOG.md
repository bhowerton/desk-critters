# Changelog

## Unreleased

- Pets are much easier on your computer, using a third to a half less processor time in our tests. Resting and sleeping pets redraw only when something visibly moves, and the app no longer wakes for every refresh of the screen.
- On battery power, trots and games run at half the frame rate to save energy. A pet you're holding or petting stays smooth.

## 0.15.0

- On a Mac, pets in front of your window now walk aside while you type. They come back 10 seconds after you stop. The app counts key presses without seeing which keys, so there's no permission to grant. To keep pets where they are, turn off Settings → More options → Make room while I type.

## 0.14.0

- Meet Ziggy, a small, shaggy black terrier mix with a brown beard, an underbite and feathery, fringed ears. If you already have a saved selection, add him under Settings → Pets on screen.
- Choose Activities → Ziggy → Head tilt to see him trot over, sit down and tip his head from side to side. Each ear moves on its own.
- All five dogs can play together. The bigger ones lower the rope when Ziggy joins a game of tug.
- In Studio, choose All → Family portrait to see all eight pets.
- The names on the welcome screen, in Studio and in Settings now follow the order the pets line up in.

## 0.13.0

- Pets stay awake while you type, even when the mouse is still. They save their welcome back for when you've actually been away.
- Right-click a pet to open a short menu right beside it. Each pet has three favorites, and Surprise me picks something new.
- Choose Hide for an hour before a call or presentation. The pets come back on their own.
- Walk reminders wait for you if you're away or the screen is locked. Choose Let's go! for a happy spin and a greeting when you return, or 10 more minutes to be asked once more.
- Pets learn where you scratch them most. After a few visits they lean that way when your pointer comes over slowly. Settings → Behavior shows each pet's favorite spot and lets you start over.
- Bathroom breaks, if you've turned them on, no longer get skipped when a pet is busy.

## 0.12.0

- Mac users can now install Desk Critters from the first launch prompt. Your pets and settings come with you. If you already have the same or a newer version in Applications, Desk Critters opens that copy.
- The Mac disk image now shows exactly where to drag the app. After a one-click install, Desk Critters reopens from Applications and tries to eject the disk image.
- On Mac, choose Settings → Open at login to start your pets when you sign in. About Desk Critters shows where the app is running and offers to move it before you install updates.

## 0.11.0

- All seven pets have new walking styles, resting poses and reactions. Try Zoomies to see how each pet accelerates, turns and catches their breath.
- Dutch takes longer, lower strides across the desktop. His ears bounce with each landing and his paws stay planted as he stops.
- Open Activities → More activities to play fetch, watch Molly spot a family of quail, help Clio investigate a mirror or see Blue Boy fit into a cardboard box.
- Pets on the same display can invite each other to play, share a nap, follow a butterfly or join in a sprint. Some invitations get a slow blink.
- Settings → Behavior lets you change the pace for the household or an individual pet. Sounds and bathroom breaks are off by default.
- Studio’s More menu includes solo and group scenes. Developers can compare all seven pets side by side with `pnpm compare`.

## 0.10.0

- Meet Dutch, a white Goldendoodle with floppy cream ears. Add him under Settings → Pets on screen, then choose Activities → Dutch → Big grin to see him trot over, tilt his head and wink.
- Clementine has a softer expression thanks to rounder eyes and gentler tabby markings above them.
- All four dogs can play together. In Studio, choose All → Family portrait to see all seven pets.

## 0.9.0

- Meet Blue Boy, a large silver-gray Maine Coon with a full ruff and a blue star tag. Choose Lounge to see him stretch out a paw and tilt his head.
- Meet Clio, a green-eyed calico with a banded tail. Choose Loaf and watch to see her tuck in her white paws and turn an ear toward a sound.
- In Studio, choose Cats → Play together to watch Blue Boy reach for the yarn as Clio and Clementine pass it back and forth. All three cats can also pose for a portrait or settle in for a nap together.
- If you already have a saved selection, add Blue Boy or Clio under Settings → Pets on screen.
- We removed the “Notice new downloads” setting. Desk Critters no longer watches your Downloads folder.

## 0.8.0

- Meet Lady, a brindle dog with spotted white socks and a feathery tail. Give her a belly rub or watch her fall asleep with her chin on her paws.
- Molly has a fuller muzzle, a speckled chin and soft folds along her upper lip that lift as she pants.
- Choose your critters and their size on first launch. Pets start small and stay along the bottom of the screen by default. Use Settings to change movement or show and hide pets individually or together.
- Watch Clementine plant her paws as she turns, spring after yarn and land on her front feet. She sometimes swats a dog who comes too close.
- Play with any pair of dogs or all three. See all four pets together in Studio.
- Each pet now chooses her own pace, pauses and gestures. The dogs take turns answering a play bow and settle down for naps at different times.
- Check for updates and read release notes in the paw menu under About. Signed desktop releases can install updates automatically when the pets are idle.

## 0.7.0

- Meet Clementine, a green-eyed tabby. Pet her, watch her stalk a ball of yarn, wash her face, make biscuits and curl up with a paw over her eyes.
- Choose any single pet, pair or all three on the desktop. Fresh installs start with all three. Existing selections and placements carry over.
- Open Studio for six cat activities, a family portrait, a shared nap and a game of yarn with the dogs.

## 0.6.0

Open-source preparation for Desk Critters, formerly Stella.

- Choose Stella, Molly or both from the paw menu. The same pair is available in the offline Studio.
- Watch Molly point at a quail, start a game of chase or settle in for an afternoon nap.
- Move pets across displays, keep them near the bottom edge, or turn on quiet mode and click-through while you work.
- Import existing Stella preferences once. The previous settings file remains available.
- Build a universal macOS disk image, a Windows x64 installer and a portable Studio ZIP through GitHub Actions.
