# Memora

Memora is an Expo app for keeping everyday memories close at hand. It stores notes, photos, people, item locations, and reminder details on the phone. It requires no account or API key.

## Run locally

Install Node.js and the Android SDK with JDK 17, or use macOS with Xcode for iOS.

```sh
npm ci
npm run android
# On macOS, for iOS:
npm run ios
```

After the development build is installed, run `npm start` for subsequent JavaScript changes. Memora uses native speech recognition, camera access, and an Android accessibility service, so use the development build. Run `npm run check` for TypeScript validation.

## Try the main flows

1. On Today, tap **Speak a note** and say “I left my purse in the drawer.” Review the suggested item and location, then save. Use **Write a note** to enter it manually.
2. Open **Find**, search for “Where did I leave my purse?” or tap **Ask by voice**. Open the matching item and tap **Read aloud**.
3. Open **People**, add a familiar person with a photo and a few details, and find the card by name. Entries that share words with the open entry’s title appear under **Related entries**.
4. Tap **Set reminder** and pick a delay. The phone shows a generic notification. Tapping it opens the saved reminder.
5. On Android, open Memora **Settings → Open Accessibility settings** and enable **Memora volume shortcut**. On the home screen or in Memora, double-press Volume Up to open **Capture the moment**. The camera opens while audio recording starts; take a photo, then press Volume Down to stop and automatically save the photo, recording, and transcript.

Android requires you to enable the accessibility service manually. The volume shortcut works when Memora has an active task and the home screen or Memora is visible; unlock the phone first. Dictation uses the phone’s on-device English speech model and requires Android 13 or later on Android. Typing works without a speech model.

The app also supports looking up people by name and finding items from locations you save. Locked-screen volume shortcuts, continuous camera-based item tracking, and caregiver sync are outside this build.

## Project references

- Photo memories and related stories from [EverRemember](https://devpost.com/software/everremember-9zo7ls)
- Everyday logs and reminders from [CogNivo](https://devpost.com/software/cognivo-vd6wyt)
- Familiar-person context from [Anchor](https://devpost.com/software/imc4good#updates)
- Spoken item lookup from [Claudio](https://github.com/AhmadAl-Jabi/Claudio)
