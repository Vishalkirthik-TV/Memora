# NeoMemory

NeoMemory is an Expo app for keeping everyday memories close at hand, with an optional caregiver website and API. The mobile app stores entries on the phone first. With your consent, people and memories sync through the API; photos can also sync to private Neon Object Storage after a separate opt-in. Items, reminders, and recordings remain on the phone.

## Run locally

Install Node.js and the Android SDK with JDK 17, or use macOS with Xcode for iOS.

```sh
npm ci
npm run android
# On macOS, for iOS:
npm run ios
```

After the development build is installed, run `npm start` for subsequent JavaScript changes. NeoMemory uses native speech recognition, camera access, and an Android accessibility service, so use the development build. Run `npm run check` for TypeScript validation.

## Run the caregiver website and API

The web dashboard is a separate Vite app, and the API uses PostgreSQL (Neon works). These services are optional and do not change the mobile app's current local-only storage.

1. Create a Neon project and copy its connection string.
2. Install the two apps:

   ```sh
   npm --prefix server install
   npm --prefix web install
   ```

3. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` to the Neon connection string. Keep this file private and out of source control.
4. Create the tables and start the API:

   ```sh
   npm --prefix server run db:migrate
   npm --prefix server run dev
   ```

5. In another terminal, start the website:

   ```sh
   npm --prefix web run dev
   ```

   Open the Vite URL (normally `http://localhost:5173`). Set `WEB_ORIGIN` in `server/.env` if the site uses a different origin. For a deployed frontend, set `VITE_API_URL` to the public API origin before building.

The website requires account creation and clearly asks for consent before saving person or memory details to the cloud database. The mobile app uses the same email/password account, asks separately before syncing people and memories, and requires another explicit choice before uploading photos. Photos are kept in a private Neon Object Storage bucket and shown on the website through short-lived signed URLs. The API does not accept audio recordings or video.

To enable photo sync, create a private Neon Object Storage bucket in a supported Neon project region and create a credential with `storage:read` and `storage:write` scopes. Copy `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` from the Neon Console's **Connect → Storage** panel into `server/.env`, then set `NEON_STORAGE_BUCKET` to the bucket name. Keep the bucket private and never expose these values to the mobile app or website. Neon documents 5 GB of Object Storage on the Free plan. Restart the API after configuring it.

To connect the Android app to the API, set `EXPO_PUBLIC_API_URL` in the project-root `.env` file (for example, `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000`) before starting Expo or rebuilding the development client. Use the API's HTTPS origin in production. For local testing, use `http://10.0.2.2:4000` from the Android emulator, or your computer's LAN IP and API port from a physical phone on the same Wi-Fi network. Do not use `localhost` on a physical phone; it refers to the phone itself. After changing the URL, restart Expo with its cache cleared (`npx expo start --dev-client --clear`). Rebuild/install the Android development client (`npm run android`) when native dependencies or app plugins change. Run `npm --prefix server run db:migrate` after deploying the API and before the first sync to apply all database migrations.

Sign-in tokens are stored in Android SecureStore. The account profile and sync metadata are stored locally; synced people and memories continue to be available offline. Signing out removes the token from this device but does not delete the account or its cloud data.

The website also includes all 13 activities from the mobile app: 8 games, 3 quick prompts, and 2 calm activities. Completion history is kept in the current browser only; answers and scores are not saved, and activity history is not synced to the mobile app.

Run `npm --prefix web test` and `npm run web:build` for the website, and `npm --prefix server test` plus `npm run server:check` for the API. A live database connection is required to run migrations or exercise authenticated API routes.

## Try the main flows

1. On Today, tap **Speak a note** and say “I left my purse in the drawer.” Review the suggested item and location, then save. Use **Write a note** to enter it manually.
2. Open **Find**, search for “Where did I leave my purse?” or tap **Ask by voice**. Open the matching item and tap **Read aloud**.
3. Open **People**, add a familiar person with a photo and a few details, and find the card by name. Entries that share words with the open entry’s title appear under **Related entries**.
4. Tap **Set reminder** and pick a delay. The phone shows a generic notification. Tapping it opens the saved reminder.
5. On Android, open NeoMemory **Settings → Open Accessibility settings** and enable **NeoMemory volume shortcut**. On the home screen or in NeoMemory, double-press Volume Up to open **Capture the moment**. The camera opens while audio recording starts; take a photo, then press Volume Down to stop and automatically save the photo, recording, and transcript.

Android requires you to enable the accessibility service manually. The volume shortcut works when NeoMemory has an active task and the home screen or NeoMemory is visible; unlock the phone first. Dictation uses the phone’s on-device English speech model and requires Android 13 or later on Android. Typing works without a speech model.

The app also supports looking up people by name and finding items from locations you save. Locked-screen volume shortcuts and continuous camera-based item tracking are outside this build.

## Project references

- Photo memories and related stories from [EverRemember](https://devpost.com/software/everremember-9zo7ls)
- Everyday logs and reminders from [CogNivo](https://devpost.com/software/cognivo-vd6wyt)
- Familiar-person context from [Anchor](https://devpost.com/software/imc4good#updates)
- Spoken item lookup from [Claudio](https://github.com/AhmadAl-Jabi/Claudio)
