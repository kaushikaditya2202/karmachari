# Build and test the app

All commands run inside the `mobile/` folder unless stated.

## Test on your phone (Expo Go)
1. Install **Expo Go** from the Play Store.
2. Run:
   ```
   cd mobile
   npm install
   npx expo start
   ```
3. Scan the QR code with Expo Go. Phone and PC must be on the same Wi-Fi. If not, use `npx expo start --tunnel`.

The project uses Expo SDK 58. If the Play Store's Expo Go is older and will not open it, install the APK instead.

## Build the Android APK

### On GitHub (no setup on your PC)
Every push to `main` builds the APK in GitHub Actions (`.github/workflows/build-apk.yml`). Open the repository's **Actions** tab, pick the latest **Build APK** run and download **KarmaChari-apk** under Artifacts (a zip with `KarmaChari.apk` inside). To build without pushing, use **Run workflow** on that page. Pushing a tag such as `v1.0.1` also puts the APK on a GitHub Release.

Signing: with no secrets set, the APK is signed with the Android debug key. It installs fine, but a phone that has the EAS-built app must uninstall that first. To make GitHub builds install as updates, use the EAS key:
1. In `mobile/`, run `eas credentials`, choose Android → preview → **Download credentials**. Note the keystore password, key alias and key password it shows.
2. Turn the keystore into text: `base64 -w0 keystore.jks` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("keystore.jks"))`).
3. In GitHub: Settings → Secrets and variables → Actions → add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Delete the local keystore copy afterwards; never commit it.

### Easiest: one click
Double-click [`build-apk.bat`](../build-apk.bat) in the project root. It installs dependencies, logs you in to Expo if needed, builds in the cloud and saves **`KarmaChari.apk`** next to the script.

To re-download the most recent finished build without rebuilding:
```
build-apk.bat download
```

### Manual
```
npm i -g eas-cli
eas login
cd mobile
eas build -p android --profile preview
```
`eas.json` already builds an APK for the `preview` profile (`production` builds an `.aab` for the Play Store).

## Things to know
- **App name** is set in `mobile/app.json` (`expo.name`).
- **Package id** is `com.atreya.karmachari`. Changing it later makes Android treat it as a different app.
- **`slug`** is kept as `attendance` on purpose: it is tied to the existing EAS project id. Changing it needs the project to be recreated or updated on expo.dev.
- **Version:** bump `expo.version` in `app.json` for each release you hand out.
- **Backend URL:** `mobile/src/api.js`. See [BACKEND-SETUP.md](BACKEND-SETUP.md).
- The first build with the new package id creates a new Android keystore. Installing it will not update an old "Attendance" install; uninstall that one first.

## Rebuild needed for reminders
Reminders use the `expo-notifications` package, which changes the native app. A new **APK build** (`build-apk.bat`) is needed for them to work, and Android 13 or newer will ask for notification permission the first time.

## The "Play Protect" warning when installing the APK
Phones show a Google Play Protect warning (often worded "harmful" or "blocked") for any app installed from an APK file. It appears because the app did not come from the Play Store and its publisher is new to Google. It is not a sign of a problem in the app.

**What was checked and fixed (APK inspected, version 1.0.0):** the app is not debuggable, targets Android 16 (API 36), has no SMS, contacts, camera, microphone, accessibility or install-packages access, and is signed with a proper release key. But the build was also asking for three permissions the app never uses, which scanners treat as suspicious: **"draw over other apps"** (`SYSTEM_ALERT_WINDOW`, a typical adware/malware flag) and **read and write storage**. These came from Expo's default template. They are now **removed** in `mobile/app.json` (`android.blockedPermissions`), and phone backups of the app's data are switched off (`allowBackup: false`). **A new APK build is needed for this to take effect.** What the app still asks for: location (to record sign-in/out), internet, vibration and notifications (reminders), and start-after-reboot (so reminders survive a restart).

**What cannot be changed in the code:** whether Google Play Protect trusts a brand-new APK. Play Protect judges the signing certificate and the app's reputation, and a new certificate that has never been in the Play Store has none yet. Fewer risky permissions lowers the chance of a harsh "harmful" block, but only the Play Store route below guarantees no warning.


- **Quick way (what staff do now):** if the dialog offers **Scan app** (or **Send for scanning**), tap it first: Google checks the app and the warning usually clears. Otherwise **More details → Install anyway** (or **Install without scanning**).
- **On Xiaomi / Redmi / Poco (HyperOS or MIUI) phones**, the message can come from the phone maker's own **Security scan** instead of Google. Tap **Install anyway** there too, or turn off "Security scan / Virus scan before install" for the install in **Security → Settings**.
- **Permanent fix: use the Play Store.** The warning goes away when people install from the Play Store. The easy route is **internal testing**: it needs a Google Play developer account (one-time US$25), no public listing and no review for a small test group.
  1. `eas build -p android --profile production` (builds an `.aab`).
  2. In the Play Console create the app `com.atreya.karmachari`, open **Testing → Internal testing**, upload the `.aab`, and add your staff's Google email addresses as testers.
  3. Staff install from the link the Console gives you. Updates arrive through the Play Store too.
- Keep using the same signing key for every build. EAS stores it for the project, so it stays the same unless you delete it.
