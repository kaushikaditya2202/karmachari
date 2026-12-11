# Changelog

## 2026-12-11 — Code on GitHub, APK built by GitHub Actions
- The project is now in a public GitHub repository (github.com/kaushikaditya2202/karmachari). `.github/workflows/build-apk.yml` builds the APK on every push to `main` (and on demand from the Actions tab): it runs `expo prebuild` and Gradle on GitHub's machines, so no Expo login is needed. Download **KarmaChari-apk** from the run's Artifacts. Pushing a tag such as `v1.0.1` also attaches the APK to a GitHub Release.
- Signing: without secrets the APK is signed with the Android debug key, so a phone that has the EAS-built app must uninstall it first. To install as an update, add the EAS keystore as the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` (see BUILD-APK.md).
- The empty template git folder inside `mobile/` was removed so `mobile/` is part of the one repository. `KarmaChari.apk` and other build output are not committed.

## 2026-10-24 — "Today" tab renamed Home
- The first tab in the bottom bar is now called **Home** and uses a **house icon** (it was "Today" with a clock). Nothing else changed. All screenshots retaken.

## 2026-10-23 — Fewer risky permissions to help with the Play Protect warning
- **Inspected the built APK** (permissions, target SDK, signing). Found it requested `SYSTEM_ALERT_WINDOW` ("draw over other apps", a classic scanner red flag) and `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE`, none of which the app uses (they come from Expo's default template).
- **`mobile/app.json`:** those three permissions are now blocked (`android.blockedPermissions`, checked in the generated manifest as `tools:node="remove"`), and `android.allowBackup` is `false`. **Rebuild the APK for this to take effect.** The app still asks only for location, internet, vibration, notifications and start-after-reboot (for reminders).
- This lowers the chance of a harsh "harmful" block but cannot make Google Play Protect trust a brand-new sideloaded app: only the Play Store internal-testing route guarantees no warning. `BUILD-APK.md` now explains what was checked, the "Scan app" option, and the Xiaomi/HyperOS security-scan variant.

## 2026-10-23 — Advances cut from the month's salary (backend version 12)
- **New `Advances` tab** (date, mobile_no, name, organisation, amount, note): one row for each advance given. It is a separate input tab so nothing typed there is lost when the generated earnings tabs are rebuilt, it allows several advances on one day, and it works for a day the person did not sign in.
- **Month balance = earned that month − advances dated in that month.** Earned amounts are unchanged. Advances for another organisation, rows with a bad date or amount, and future dates are ignored.
- **Sheet:** `Earnings` gets an `advance` column (an advance on a day with no sign-in is its own row, type `advance`), `MonthlyEarnings` gets `advance_total` and `balance`, and `EarningsReport` gets an **Advance** column, a TOTAL row and a **BALANCE after advance** row per month. **Run setup (adds the columns), then rebuildAllEarnings.**
- **App:** the Earning tab shows each month's advance taken and balance, marks days with an advance, and ends with Total, Advance and Balance; Home's earning card shows this month's advance and balance and the advance taken in all months; the by-month list shows each month's advance and balance.
- Screenshots 06, 13, 13b, 13c and 15 updated.

## 2026-10-23 — Short days tinted light red (backend version 11)
- **App:** in the Journal and in Home's recent days, a **finished day with less than 10 hours** has a very light red background. A note under the month card says how many days are under 10 hours. A day still in progress (signed in today) is not tinted yet.
- **Sheet:** the same rule in **WorkHoursReport** (those day rows are shaded) and in **WorkHours** (a conditional-formatting rule on the `hours` column, so it also follows manual edits). The limit is `MIN_HOURS` = 10 in `code.gs` and in `mobile/src/utils.js`. It is only a colour: pay is unchanged.
- **Fix:** a new tab starts with about 1000 rows, so writing the earnings or hours for a larger team failed with "outside the dimensions of the sheet". The code now adds rows and columns as needed before every large write.
- Screenshots 08 and 14 updated.

## 2026-10-23 — Journal: arrow only
- The small button on each journal day (and on Home's recent days) is now just a **down arrow**, without the "1 slot" / "2 slots" text. It turns into an up arrow when the day is open. Screenshots 08 and 14 series updated.

## 2026-10-23 — Journal by day and month, with sign-in slots (backend version 10)
- **Journal** now shows **one month at a time** (this month first; chips for earlier months). The top card is the month's **total hours worked and days worked**. Below, **one row per day worked**: the very first sign-in, the very last sign-out and the **hours worked that day**. A small **"N slots" button** on each day opens every sign-in/sign-out slot of that day with its own hours (time signed out in between is not counted). A midnight auto sign-out is shown on the day.
- **Home:** "Days worked" and "Total hours" became **"Days this month"** and **"Hours this month"**. "Recent days" shows the last 3 days (one row each, same slots button). The account sheet shows **this month's bonus** instead of the all-time total.
- **Server:** the sign-in rows sent to the app are limited to the last 12 months (the same months as the earnings), so the response stays small however long someone has worked there.
- Removed the old per-sign-in journal row and the unused hour helpers. Screenshots 08, 14, 14b and 14c updated.

## 2026-10-23 — Sign-in / sign-out reminders and hours worked per day (backend version 9)
- **Reminders (app):** a notification asks the person to **sign in at 9:20 am, then every 10 minutes (9:30, 9:40, 9:50, 10:00)** until they do, and to **sign out at 9:30 pm, then 9:40, 9:50, 10:00 pm** while they are still signed in. They are local notifications scheduled on the phone (`src/reminders.js`, times in `src/reminderPlan.js`), re-planned whenever the app loads or the person signs in or out, six days ahead. Switch on/off in the account sheet. New package `expo-notifications` and a notification icon, so **a new APK build is required**.
- **Sheet: hours worked each day.** New tabs **WorkHours** (one row per person per day: first sign-in, last sign-out, number of sign-ins, hours, time worked), **MonthlyWorkHours** (days, total hours, average per day) and the printable **WorkHoursReport** (day-wise hours with a TOTAL row per month, like EarningsReport). A day's hours are all its sign-ins added together; time signed out in between is not counted. Rebuilt by `rebuildAllEarnings` and the nightly job. **Run setup, then rebuildAllEarnings, then deploy a New version and rebuild the APK.**
- `rebuildAllEarnings` now writes each tab once for everyone (faster than one write per person).

## 2026-10-23 — Automatic sign-out at midnight (backend version 8)
- **Everyone still signed in at midnight is signed out automatically**, recorded at **23:59:59 of the day they signed in** (no location; new `auto_logout` = `YES` column in LoginLogs). That day keeps its full time and earning, and the clock starts the next day from 0 at the first sign-in.
- **Nightly job:** `installDailyTrigger` now sets up `nightlyJob` (just after 12:00): midnight sign-out, then the earnings rebuild. Replaces the old 1 am trigger. **Run `installDailyTrigger` again after pasting the new code.** Apps Script can start up to ~15 minutes late, so a person's own request also closes that person's old sign-in first.
- **App:** a sign-in from an earlier day is treated as closed (shows Signed out and the current-time clock); the app refreshes itself just after midnight; the journal shows "signed out at midnight". The flip clock follows the phone's IST date so it turns over at midnight.
- Speed: LoginLogs is read once per request instead of up to three times.
- Screenshots 14 and 16 added/updated.

## 2026-10-23 — Play Protect warning explained
- Installing the APK shows a Google Play Protect "harmful / blocked" warning. It is shown for any app installed outside the Play Store from an unknown publisher; the app only requests fine and coarse location. No code change. Added the steps to continue (**More details → Install anyway**) to the user guide and troubleshooting, and the permanent fix (Play Store internal testing) to `BUILD-APK.md`.

## 2026-10-23 — Paid leaves removed: earning is just per day (backend version 7)
- **Pay rule is now simply:** each day signed in earns `per_day`, plus the bonus on a bonus date. Days without a sign-in earn nothing. A month's earning is the sum of its days and every month starts from zero (earlier months stay available, 12 kept).
- **Removed:** the `paid_leaves` column and everything about leaves, paid/unpaid leave days and the Sunday holiday. The Earning tab and the by-month list only show days that were worked, and the account sheet shows just the per-day rate.
- **Sheet:** `Earnings.day_type` is now `worked` or `bonus`. `MonthlyEarnings` no longer has the leave columns, and `EarningsReport` titles show only the per-day rate. The old columns (`paid_leaves` in Users, `paid_leaves_allowed` / `paid_leaves_used` / `unpaid_leaves` in MonthlyEarnings) can be deleted; the code ignores them. **Paste the new code.gs, run setup, then rebuildAllEarnings, deploy a New version and rebuild the APK.**
- Screenshots retaken; docs updated.

## 2026-10-22 — Fix: installDailyTrigger
- `installDailyTrigger` failed with "inTimeZone is not a function". The Apps Script method is `inTimezone` (lowercase z). Fixed in `code.gs`. No change to the web app, so no redeploy is needed, only the editor must have the corrected line.

## 2026-10-22 — Day-wise report with totals, Home sections, earning by month (backend version 6)
- **Sheet:** new **EarningsReport** tab: for every person and month, the day-wise earnings followed by a bold **TOTAL** row that adds them up (`=SUM`). Rebuilt by `rebuildAllEarnings` (nightly via `installDailyTrigger`, or by hand). The live **Earnings** (per day) and **MonthlyEarnings** (totals) tabs are unchanged. The last **12** months are kept (was 6).
- **Home:** upcoming bonus days now show the **next 3** (See all opens the Earning tab, which lists all of them). New **"Last month's earning"** row; **See all** opens an **"Earning by month"** sheet listing every month's earning, and tapping a month opens it in the Earning tab. Recent days still shows 3.
- Screenshots updated (08, 15 new, 13 series).

## 2026-10-22 — Earning tab, per-day pay and paid leaves (backend version 5)
- **Earning tab** replaces the Bonus tab: choose a month and see what was earned on each day (per day; per day + bonus on a bonus day; paid leave; unpaid leave; Sunday holiday), a month summary, and a **total at the bottom**. Upcoming bonus days, with amounts, are listed too.
- **Home:** "Your payment" is now **"Your earning so far"**: this month's total, per day plus bonus plus paid leaves.
- **Users tab:** `total_salary` is replaced by `per_day` and `paid_leaves` (per month). Set 500 and 6 to start.
- **Pay rules:** Sunday is a holiday. Days off are the person's choice with no application. The first `paid_leaves` leaves each month are still paid; later ones are not. Counting starts from the first sign-in.
- **Sheet:** new **Earnings** (one row per person per day) and **MonthlyEarnings** (totals per person per month) tabs, filled automatically at sign-in/out and by `rebuildAllEarnings`. `installDailyTrigger` makes that run nightly. **Run setup, then rebuildAllEarnings and installDailyTrigger, then deploy a New version.**
- Account sheet shows per-day pay and paid leaves. Screenshots updated (13, 13b, 13c; 13-bonus-tab removed).

## 2026-10-22 — One consistent clock, in the app's colours
- The flip clock now uses the app's deep greens with cream digits instead of black, so it sits naturally on the cream screens. It is the same clock everywhere; only a small accent shows the state: green pulsing dot "Working time" (signed in), amber dot "Worked today · paused" (signed out after working), pale dot "Time now" (no sign-in yet). The date moved into the clock's header, and the rim lights up once when you sign in or out.
- All screenshots in `screenshot/` were retaken so none still shows the old blob clock.

## 2026-10-22 — Flip clock on Home
- The blob clock is replaced by a split-flap clock (black panel, white flip cards, HOURS / MINUTES / SECONDS). Cards flip when a digit changes.
- **Signed in:** "Working time", today's worked total counting up. **Signed out after working:** "Worked today · paused", the total held still; it carries on from there at the next sign-in the same day. **No sign-in yet today:** "Time now", the current time. Resets each IST day; a session that started before midnight counts only from midnight (`workedTodaySecs` in `mobile/src/utils.js`).
- New `mobile/src/components/FlipClock.js`. `Digits.js` is no longer used. Screenshots 06, 06b and 09 updated.

## 2026-10-22 — Compact organisation list
- The organisation list on the login screen now uses small text and tight rows (name 14 px, address 11 px, 6 px padding), so each row is about half its old height. The selected organisation in the box keeps the larger text. Screenshot 05c updated.

## 2026-10-22 — Choose your organisation at login
- **Login flow:** after the mobile number, a second step shows "Choose your organisation" (a dropdown, blank until tapped, with name and address). Home and the account sheet show the chosen organisation. The choice is saved on the phone; logging out clears it. If a number has no organisation set, the step is skipped.
- **Backend (`code.gs`, version 4):** new `organisation` and `address` columns in **Users**, `organisation` column in **LoginLogs**, new `orgs` action. A number can have several Users rows, one per organisation, each with its own salary. Sign-ins and history are kept per organisation (older rows with no organisation show for all). **Run setup, then deploy a New version.**
- Docs and `screenshot/` updated (05b–05d).

## 2026-10-22 — UI screenshots
- Added `screenshot/` with 14 images of every screen (rendered in Chrome with sample data) and an index in `screenshot/README.md`. No app code changed.

## 2026-10-21 — Backend version marker
- `code.gs` now has `VERSION = 3`. The health URL shows `"version":3`, and the app's account sheet (tap the avatar) shows "Server v3", or "Server is an old version" when the live backend is still the old code. Use this to confirm a redeploy took effect.

## 2026-10-21 — Site / remote sign-ins, always allowed
- **Backend (`code.gs`):** signing in never fails. Within 100 m of the office (`SITE_RADIUS_M`) it is saved as `site`, farther away or with no location as `remote`, in a new `login_mode` column (run **setup** to add it). `radius_m` and the office-radius error are gone. **Redeploy (New version).**
- **App:** sign-in and sign-out go ahead even if the location cannot be read. Home and the journal show a Site / Remote tag; the toast says so when remote or when no location was captured. The app no longer jumps to phone Settings on denied permission.
- **Website:** sign-ins from `index.html` now work and are saved as remote.

## 2026-10-21 — Location is captured, never blocks; launch progress bar
- **Backend (`code.gs`):** sign-in no longer refuses for distance from the office or weak GPS. It saves the location and the distance (`login_dist_m`). A location must still be sent. `radius_m` is no longer used. **Redeploy the Apps Script (New version) for this to apply.**
- **App:** location permission text now says KarmaChari records your location at sign-in and sign-out.
- **Intro:** the "Get started" button moved from the top to where the page dots are, on the last slide only. The top "Skip" button was removed.
- **Launch flash:** the page dots are replaced by a progress bar filling 0 to 100 % in 2 s (`mobile/assets/flash_launch.jpeg` is flash_1 with the dots painted out).

## 2026-10-21 — New backend deployment
- `API_URL` in `mobile/src/api.js` and `index.html` now points to the new Apps Script deployment (version 1, deployed 15:38). Rebuild the APK to use it.

## 2026-10-21 — New logo
- App icon, Android adaptive/monochrome icons, splash icon, favicon and the login-screen logo now use the KarmaChari "K" shop mark (source: `logo-clean.png`; transparent version in `mobile/assets/logo-mark.png`). Adaptive icon background is cream (`#EDE0C5`).

## 2026-10-21 — Intro screens and upcoming bonus days
- First install: three intro slides (`mobile/assets/flash_1-3.jpeg`) that swipe, auto-advance every 5 s, and can be skipped. The "seen" flag is stored on the phone (`introSeen`), so they show once.
- Every launch after that: `flash_1` for 2 s while the app starts.
- Home screen: "Upcoming bonus days" (next 5, with amount and an **Upcoming** tag). Status tags on the Bonus tab are now pills.

## 2026-10-21 — Renamed to KarmaChari
- App display name: "Attendance" → **KarmaChari** (`mobile/app.json`).
- Android package / iOS bundle id: `com.atreya.attendance` → `com.atreya.karmachari`.
- Location permission text, web page title/heading, backend name ("Staff Ledger"), npm package name and APK output name (`KarmaChari.apk`) updated.
- KarmaChari name shown on the mobile login screen.
- `slug` intentionally left as `attendance` (tied to the EAS project id).
- Added the `docs/` folder.
