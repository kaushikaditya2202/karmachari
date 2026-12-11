# KarmaChari — Documentation

KarmaChari is a staff sign-in / sign-out app. Staff mark their day from their phone, and the app captures their location at every sign-in and sign-out. Hours, bonus days and pay are tracked in a Google Sheet that the admin controls.

| Guide | Who it is for | What is in it |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Developers | How the pieces fit together, folder map, data flow |
| [BACKEND-SETUP.md](BACKEND-SETUP.md) | Admin / developer | Google Sheet + Apps Script setup, redeploying |
| [ADMIN-GUIDE.md](ADMIN-GUIDE.md) | Admin | Adding staff, bonus days, office location, reading logs |
| [USER-GUIDE.md](USER-GUIDE.md) | Staff | Logging in, signing in/out, what the screens show |
| [BUILD-APK.md](BUILD-APK.md) | Developer | Testing with Expo Go, building the Android APK |
| [API.md](API.md) | Developer | Request/response format of the backend |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Everyone | Common errors and fixes |
| [CHANGELOG.md](CHANGELOG.md) | Developer | What changed and when |

## Quick facts

- **App name:** KarmaChari
- **Android package / iOS bundle id:** `com.atreya.karmachari`
- **Mobile app:** Expo (React Native), folder `mobile/`
- **Backend:** Google Apps Script bound to a Google Sheet, file `code.gs`
- **Web page:** `index.html` (sign-ins from it are always recorded as remote, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md))
- **Time zone:** Asia/Kolkata
