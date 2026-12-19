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

   Open the Vite URL (normally `http://localhost:5173`). Set `WEB_ORIGIN` in `server/.env` if the site uses a different origin. For Vercel, follow the [independent Vercel CLI deployment guide](VERCEL.md). The production website forwards /api requests to API_ORIGIN.

The website requires account creation and clearly asks for consent before saving person or memory details to the cloud database. The mobile app uses the same email/password account, asks separately before syncing people and memories, and requires another explicit choice before uploading photos. Photos are kept in a private Neon Object Storage bucket and shown on the website through short-lived signed URLs. The API does not accept audio recordings or video.

To enable photo sync, create a private Neon Object Storage bucket in a supported Neon project region and create a credential with `storage:read` and `storage:write` scopes. Copy `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` from the Neon Console's **Connect → Storage** panel into `server/.env`, then set `NEON_STORAGE_BUCKET` to the bucket name. Keep the bucket private and never expose these values to the mobile app or website. Neon documents 5 GB of Object Storage on the Free plan. Restart the API after configuring it.

To connect the Android app to the API, set `EXPO_PUBLIC_API_URL` in the project-root `.env` file (for example, `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000`) before starting Expo or rebuilding the development client. Use the API's HTTPS origin in production. For local testing, use `http://10.0.2.2:4000` from the Android emulator, or your computer's LAN IP and API port from a physical phone on the same Wi-Fi network. Do not use `localhost` on a physical phone; it refers to the phone itself. After changing the URL, restart Expo with its cache cleared (`npx expo start --dev-client --clear`). Rebuild/install the Android development client (`npm run android`) when native dependencies or app plugins change. Run `npm --prefix server run db:migrate` after deploying the API and before the first sync to apply all database migrations.

Sign-in tokens are stored in Android SecureStore. The account profile and sync metadata are stored locally; synced people and memories continue to be available offline. Signing out removes the token from this device but does not delete the account or its cloud data.

The website also includes all 13 activities from the mobile app: 8 games, 3 quick prompts, and 2 calm activities. Completion history is kept in the current browser only; answers and scores are not saved, and activity history is not synced to the mobile app.

Run `npm --prefix web test` and `npm run web:build` for the website, and `npm --prefix server test` plus `npm run server:check` for the API. A live database connection is required to run migrations or exercise authenticated API routes.

## Profile setup and Care Circles

New accounts choose a role after registration on web or Android. Both roles require private photo storage, a name, birthday and relation. Choose one clear face in a JPG, PNG or WebP photo (at least 160 × 160 pixels, up to 8 MB). Profile photos are separate from optional library photo sync. A replacement in Settings takes effect when you approve the upload. Existing accounts can opt into setup from Care Circle settings.

- Patients confirm their profile to create a circle. Open **Care Circle** on web or **Profile → Care Circle and profile** on Android to share, pause or replace the 8-character code and link. Both expire after 30 days. Replace them after removing someone who still has a copy.
- Caregivers choose a type and enter their own international phone number. A valid invitation grants access on confirmation. Email requests wait for approval. Sign in to the same account to resume completed steps. An active caregiver is linked to the matching phone within that patient's People list, preserving existing memories. Phone numbers are self-reported. Check the person before approving.
- For cross-device links, set the server's WEB_ORIGIN to the reachable web origin. Point API_ORIGIN on Vercel and EXPO_PUBLIC_API_URL in Expo at the API. VITE_API_URL is for local Vite development. INVITE_ORIGIN defaults to WEB_ORIGIN. The web app handles /auth#invite=… and offers **Open in mobile app** when signed out. A localhost link works on the development computer only. On a phone, paste the link or enter the join code.
- Pending or removed caregivers have no directory access. Removing access keeps the existing People record and memories. Previously synced local copies remain on the device.

## Patient sync for calls

1. Apply the server migrations above and start the API and website. Create a **Patient** account on web or mobile. Finish patient setup before syncing. Caregiver and unclassified accounts cannot authorize a call sync. Use the same patient account on each surface. A phone or desktop already linked to another account cannot transfer its directory to the new one.
2. On mobile, choose **Profile → Choose sync settings**. Add a person with an international phone number such as +1 202 555 0100. Open their profile, tap **Add memory**, enter a detail and optionally enter comma-separated call cues. Use **Sync now**.
3. Start the local engine in a separate PowerShell terminal with the existing Python 3.11 environment.

   ```powershell
   Set-Location neo/backend
   .venv/Scripts/python.exe -m app --debug
   ```

   The engine uses http://127.0.0.1:4000 by default. For a hosted API set `NEOMEMORY_API_URL` to its HTTPS origin before starting the engine. Use the same service for the mobile and web API URLs.
4. Load or reload `neo/extension` as an unpacked extension. Choose **Sync to Cloud** in the debug panel or [local caregiver dashboard](http://localhost:8080/caregiver/). Chrome's extension options also open the [sync form](http://localhost:8080/account/). Enter the patient credentials each time. The server verifies the role and consumes a single-use grant. No session is saved by the companion.
5. In the local directory, supply missing phone numbers and enroll faces with permission. On the website open **People → Refresh** to see changes. Add another fact on the desktop, sync again and pull on the phone to see the return trip.

The first sync with data links the local SQLite directory to that patient. One normalized phone can identify one person per account. Check shared phone numbers before syncing. Existing cloud details win on a first match. The patient's profile syncs separately to local Self. The desktop skips other people without numbers, unlinked memories and unapproved suggestions. Empty syncs still check for remote additions. Deletions do not propagate through the desktop bridge. A deleted local copy can reappear from the cloud. Call media, transcripts and face embeddings stay on the computer.

Desktop photo exchange is optional. Enable face enrollment with permission to process the patient and familiar people locally during sync. Mobile photo sync and the desktop checkboxes are separate. Only attached display photos can be uploaded from the desktop. Profile photo enrollment requires a single visible face. Keep the desktop offline from photo exchange by leaving both boxes clear.

To test the routes with temporary PostgreSQL tables and an in-memory call directory, run from the repo root.

```powershell
$env:TEST_NEO_PYTHON = (Resolve-Path neo/backend/.venv/Scripts/python.exe).Path
npm --prefix server run test:sync
```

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
