# Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| "This mobile number is not registered" | Number not in `Users`, or typed differently | Add/fix the row in the Users tab |
| Sign-in shows "Remote" when you are at the office | No GPS fix or location permission denied | Allow location (Phone Settings → Apps → KarmaChari → Permissions) and go near a window |
| "You are N m from the office. Sign in within 50 m." | The old backend code is still deployed. The health URL says "Staff Ledger" or has no `version` | Paste the latest `code.gs`, then Deploy → Manage deployments → pencil → New version. Check the URL shows `"version":7` or higher |
| "You are not registered with <name>" | The number has no row for that organisation in Users | Add a row with that `organisation`, or pick the right one |
| The organisation list does not appear | Backend is older than version 4, or `organisation` is blank for that number | Redeploy `code.gs` and run setup; fill the `organisation` column |
| Earnings show ₹0 | `per_day` is blank for that person in Users | Fill `per_day` for them (the old `total_salary` is not used) |
| The EarningsReport tab is empty or out of date | `rebuildAllEarnings` has not run | Run it once, and run `installDailyTrigger` so it runs nightly |
| Someone is still shown as signed in after midnight | The nightly job is not set up, or it has not run yet | Run `installDailyTrigger` once. Opening the app also signs out that person's old session straight away |
| A day shows about 14 hours or more | The person forgot to sign out, so the midnight sign-out closed it at 23:59:59 | Correct `logout_time` for that row in LoginLogs if needed |
| No sign-in / sign-out reminders arrive | Notifications not allowed, the reminders switch is off, the phone's battery saver is stopping the app, or the APK is older than the reminders | Allow notifications for KarmaChari (phone Settings → Apps → KarmaChari → Notifications), turn the switch on in the account sheet, set the app's battery use to Unrestricted, and install the newest APK. Reminders can arrive a few minutes late on some phones |
| Reminders keep coming after signing in | The phone is on an old APK, or the sign-in was done outside this app | Install the newest APK. Reminders are re-planned each time the app opens |
| WorkHoursReport is empty or out of date | `rebuildAllEarnings` has not run | Run it (it rebuilds earnings and hours), and run `installDailyTrigger` so it runs nightly |
| Writing to a tab fails with "coordinates of the range are outside the dimensions of the sheet" | A tab ran out of rows (a new tab has about 1000) | Fixed in version 11: the code now adds rows as needed. Paste the latest `code.gs` and run `rebuildAllEarnings` |
| An advance does not show up | The row in **Advances** has no valid date, no valid `mobile_no`, a non-number `amount` (like ₹1,000), a different `organisation`, or a future date | Use a date like 2026-10-05, the person's exact mobile number, a plain number, the right organisation (or blank). Then run `rebuildAllEarnings` |
| "The sheet is out of date" after updating to the advances version | The Earnings and MonthlyEarnings tabs do not have the new columns yet | Run `setup` once, then `rebuildAllEarnings` |
| "You are already signed in since HH:MM" | An open row exists in `LoginLogs` | Sign out, or the admin fills `logout_time` |
| "The sheet is out of date. Admin: run setup" | Missing column | Run `setup` in Apps Script |
| "No internet connection" / "Could not reach the server" | Offline, or wrong `API_URL` | Check connection; check the URL is the latest `/exec` link |
| Code change has no effect | Apps Script not redeployed | Deploy → Manage deployments → New version |
| Play Protect says the app is "harmful", "blocked" or "not commonly downloaded" when installing | Google flags every APK installed outside the Play Store from a publisher it does not know yet. It is not a virus warning about the code | Tap **More details → Install anyway** (or **Install without scanning**). To remove the warning for good, publish through the Play Store internal testing track (see BUILD-APK.md) |
| APK will not install | Unknown sources blocked | Allow "Install unknown apps" for the app you opened the APK from |
| New APK installs beside the old "Attendance" app | Package id changed to `com.atreya.karmachari` | Uninstall the old app |

## Website sign-ins

`index.html` does not send the phone's location, so anything signed in from the website is saved as **remote**. Use the mobile app to record site sign-ins.
