# Architecture

```
 Phone (KarmaChari app, Expo)  ──POST JSON──►  Google Apps Script (code.gs)  ──►  Google Sheet
        mobile/                                   Web App /exec URL                 Users, BonusDates,
                                                                                    Settings, LoginLogs
```

There is no separate server. The Apps Script is the API, and the Google Sheet is the database and the admin panel.

## Folder map

```
crm_test/
├─ code.gs            Apps Script backend (paste into the Sheet's Apps Script editor)
├─ index.html         Single-file web version
├─ flash_1-3.jpeg    Original intro artwork (copies live in mobile/assets/)
├─ build-apk.bat      One-click cloud APK build, saves KarmaChari.apk here
├─ cmd.txt            Original quick notes (superseded by docs/BUILD-APK.md)
├─ docs/              This documentation
└─ mobile/            The Expo app
   ├─ App.js          Root: session, API calls, navigation
   ├─ app.json        App name, package id, permissions
   ├─ eas.json        EAS build profiles (preview = APK)
   └─ src/
      ├─ api.js       API_URL + fetch wrapper
      ├─ derive.js    Hours, bonus and day totals worked out from the server response
      ├─ location.js  GPS fix for sign in / sign out
      ├─ theme.js     Colours and fonts
      ├─ utils.js     Date / money / duration helpers
      ├─ components/  Backdrop, Blob, Digits (unused), FlipClock, Icon, Nav, Rows, Screen, Sheet, Toast
      └─ screens/     Login, Home, Lists
```

## Sign-in flow

1. User enters their mobile number. The app asks the backend for that number's organisations (`orgs`); an unregistered number stops here.
1b. If organisations are listed, a second step shows a dropdown (blank until tapped) to choose one, then **Continue**. With none listed the app goes straight in. The choice is saved on the phone with the number.
2. On **Sign in** the app reads the phone's GPS and sends `lat`, `lng`, `accuracy`, `mocked`.
3. The backend saves the location and the distance from the office (`login_dist_m`), and marks the sign-in `site` (within 100 m) or `remote` (`login_mode`). A sign-in is never rejected for distance, weak GPS or a missing location (that counts as remote).
4. A row is added to `LoginLogs`. Sign out is never blocked, but records where the user was.
5. Every response returns only that user's own logs, the bonus dates and their earnings, month by month, worked out on the server (`earningsFor_` in `code.gs`) so the app and the Sheet always agree.
6. After a sign-in or sign-out the server also writes that person's current month to the **Earnings** and **MonthlyEarnings** tabs.
7. At midnight everyone still signed in is signed out at 23:59:59 (`closeStale_`). The nightly job (`nightlyJob`, set up by `installDailyTrigger`) does it for everyone and then rebuilds all earnings, the hours worked per day (**WorkHours**, **MonthlyWorkHours**) and the two readable reports (**EarningsReport**, **WorkHoursReport**). A request from a person also closes that person's stale sign-in first, so a late trigger does no harm. The app ignores a sign-in from an earlier day and refreshes itself just after midnight.

## The journal
The app works from the sign-in rows the server sends (the last 12 months). `mobile/src/derive.js` groups them into **days** (every slot, the first sign-in, the last sign-out and the hours worked) and **months** (total hours and days). The Journal shows one month at a time and Home's "Days / Hours this month" use the current month only. Time signed out between slots is not counted, and a slot still open today counts up to now.

## Advances
Advances are typed into the **Advances** tab (not into the generated earnings tabs, which are rebuilt by code). `advanceRows_()` reads and cleans them, `advancesFor_()` picks one person's, and `earningsFor_` adds `advance` to each day and `advance_total` and `balance` (earned minus advance) to each month. They are never mixed into the earned amount.

## Reminders
Sign-in reminders (9:20, 9:30, 9:40, 9:50, 10:00 am) and sign-out reminders (9:30, 9:40, 9:50, 10:00 pm) are **local notifications scheduled on the phone** (`mobile/src/reminders.js`, times in `mobile/src/reminderPlan.js`). No server is involved, so they arrive with the app closed. The plan is rebuilt every time the app loads or the person signs in or out: sign-in reminders stop once they have signed in that day, and today's sign-out reminders only exist while they are signed in. Six days ahead are scheduled, so they keep arriving if the app is not opened, for up to six days. A switch in the account sheet turns them off.

## Pay logic

Each day with a sign-in earns `per_day`, plus the bonus on a bonus date (once per day, however many times they signed in). Days without a sign-in earn nothing. A month's earning is the sum of its days and each month starts from zero. Full rules in the admin guide.

## Security notes

- The only identifier is the mobile number. Anyone who knows a registered number can open that person's data. Treat this as a trust-based internal tool, not a high-security one.
- The `/exec` URL is public; the backend validates every request itself.
- Phones with mock-location apps are flagged (`login_mocked` = `YES`) in the sheet but not blocked.
