# Admin guide

Everything is managed inside the Google Sheet. The app cannot add or change users, bonus days or settings.

## Add a staff member
Add a row in **Users**: `mobile_no`, `email`, `name`, `organisation`, `address`, `per_day`. The mobile number must match what the person types in the app (digits, optional leading `+`).

## Pay
`per_day` is the pay for each day worked (for example 500). The old `total_salary` and `paid_leaves` columns are no longer used. You can delete them.

**The rule is simple:**
- Each day a person signs in earns **`per_day`**. If that date is in **BonusDates** it earns `per_day` **plus** the bonus.
- Days with no sign-in earn nothing. There are no leaves to track and no deductions.
- A month's earning is the sum of its days. A new month starts again from zero, and the earlier months stay available.
- Signing in more than once on a day still earns that day once.
- Example (per_day 500): 20 days worked and one ₹300 bonus day = 20 x 500 + 300 = **₹10,300**.

## Advances (money given in advance)
Enter every advance in the **Advances** tab, one row each:

| date | mobile_no | name | organisation | amount | note |
|---|---|---|---|---|---|
| 2026-10-05 | 9876543210 | Aman | AK store | 1000 | festival |

- **date** is the day the money was given (`2026-10-05` or `5/10/2026`). **mobile_no** and **amount** are what the code uses. **name** is only for you to read. **organisation** is needed only if that number works for more than one organisation (leave it blank otherwise and it applies to all of them). **note** is optional.
- Type **plain numbers** in `amount` (1000, not ₹1,000). Several advances on one day are fine: add a row for each. To correct a mistake, add a row with a **negative** amount (-200) or delete the wrong row.
- Rows with no valid date, no number, or a blank amount are ignored. A date in the future is not counted until that day.
- The advance is **cut from the salary of the month its date falls in**: **balance = earned that month − advances dated in that month**. Earnings themselves do not change. The balance can be negative if more was given than earned so far, and nothing is carried to the next month.
- It shows everywhere: **Earnings** gets an `advance` column per day (an advance on a day with no sign-in appears as its own day, type `advance`), **MonthlyEarnings** gets `advance_total` and `balance`, and **EarningsReport** has an Advance column, a TOTAL row and a **BALANCE after advance** row for each month. The app shows the advance and balance on the Earning tab and on Home.
- These tabs refresh when someone signs in or out, and when `rebuildAllEarnings` runs (nightly). After typing an advance, run **`rebuildAllEarnings`** to see it everywhere straight away; the app shows it the next time it refreshes.

## Hours worked each day (separate tabs)
Three tabs, laid out like the earning ones, show **how long each person was signed in on each day**. Several sign-ins in a day are added together and the time they were signed out in between is **not** counted, so you see just "this person worked this much on this day".

- **WorkHoursReport** is the one to read or print. For every person and month it lists each day signed in: date, day, first sign-in, last sign-out (or "still in"), number of sign-ins, hours (for example 7.75) and time worked (7h 45m). A bold **TOTAL** row ends each month with the total hours and time.
- **WorkHours** has one row per person per day with the same figures (`first_in`, `last_out`, `sessions`, `hours`, `time_worked`).
- **MonthlyWorkHours** has one row per person per month: days worked, total hours, average hours per day and total time.

**A finished day with fewer than 10 hours is tinted light red** in **WorkHoursReport** and in **WorkHours**, so short days are easy to spot. A day someone is still working ("still in") is not tinted yet. The limit is `MIN_HOURS` at the top of `code.gs` (and `MIN_HOURS` in `mobile/src/utils.js` for the app); change both to use a different number. The colour is a visual flag only: pay is still per day.

They are rebuilt by the nightly job and whenever you run **`rebuildAllEarnings`** (it rebuilds the earnings and the hours together). Today's row shows the time so far for anyone still signed in. A sign-in left open at midnight counts up to 11:59:59 pm.

## Automatic sign-out at midnight
Anyone still signed in when the day ends is **signed out automatically at 11:59:59 pm** of the day they signed in. That day keeps its full time and its earning, and nothing carries into the next day. The sign-out records no location, and the row gets `auto_logout` = `YES` in **LoginLogs** (the app shows "signed out at midnight" in the journal).

- A nightly job (`nightlyJob`) does this just after 12:00 and then rebuilds the earnings. Apps Script cannot run to the exact second, so it can start up to about 15 minutes late.
- To cover that gap, anyone who opens the app is checked first: an old sign-in of theirs left open from an earlier day is closed on the spot.
- Set it up once by running **`installDailyTrigger`** in Apps Script (run it again after updating the code, it replaces the old trigger).
- A person who forgets to sign out is paid for the time up to midnight, so a sign-in at 9:45 that was never closed shows about 14 hours. Edit `logout_time` in LoginLogs if you need to correct a day.

## Earnings in the Sheet
Three tabs are filled in for you:
- **EarningsReport** is the one to read or print. For every person and every month it lists the **day-wise earnings** (date, day, type, per day, bonus, earned) followed by a bold **TOTAL** row that adds the days up with `=SUM`. Sorted by organisation, then employee, newest month first. Rebuilt from scratch each time `rebuildAllEarnings` runs (nightly, or by hand), so do not type in it.
- **Earnings** has one row per person per day: `month`, `date`, `mobile_no`, `name`, `organisation`, `day_type` (worked / bonus), `per_day`, `bonus`, `earned`, `hours`.
- **MonthlyEarnings** has the totals, one row per person per month: days worked, bonus days, `bonus_total` and `total_earned`. This is the row to read for a month's pay.

**Earnings** and **MonthlyEarnings** are updated the moment someone signs in or out. The **EarningsReport** is refreshed when `rebuildAllEarnings` runs. The last 12 months are kept. Run it by hand from Apps Script any time, or run `installDailyTrigger` once and it runs itself every night at about 1 am. Filter either tab by `month` and `mobile_no` to see one person.

## Organisations
After entering their number, staff choose their organisation from a list. The list is built from the `organisation` column of the **Users** tab (with `address` shown under the name, optional).

- A person who works for one organisation has one row.
- A person who works for several has **one row per organisation**, same `mobile_no`, different `organisation`. Each row can have its own `per_day`.
- If a number's rows have no `organisation`, the person skips the choice and goes straight in.
- Their sign-ins are saved with the organisation (`organisation` column in **LoginLogs**). Older rows with no organisation show for every organisation.

## Remove a staff member
Delete their row in **Users**. They can no longer log in. Their old `LoginLogs` rows stay.

## Add a bonus day
Add a row in **BonusDates**: the date and the extra amount. These formats all work: `2026-10-25`, `25/10/2026`, `25-10-2026`, `25.10.2026` (day first), `25 Oct 2026`. Anyone who signs in on that date earns the bonus once.

## Change the office location
In **Settings**, edit `office_lat` and `office_lng`. A sign-in within 100 m of this point is marked **site**; anything farther, or with no location, is marked **remote**. Nobody is ever blocked from signing in. The 100 m limit is `SITE_RADIUS_M` at the top of `code.gs`. To get coordinates, right-click the office pin in Google Maps and click the numbers to copy them.

## Reading attendance
**LoginLogs** has one row per sign-in. `logout_time` is blank while the person is still signed in.

- `login_mode` — `site` (within 100 m of the office) or `remote`.
- `login_dist_m` / `logout_dist_m` — distance from the office in metres.
- `login_mocked` / `logout_mocked` — `YES` means the phone reported a mock (fake) location. Check these rows.

## Someone is stuck "signed in"
Fill in `logout_time` for their open row in `LoginLogs` using the format `yyyy-MM-dd HH:mm:ss`.

## Good practice
- Keep a copy of the Sheet before bulk edits.
- Do not rename tabs or header names.
- Only share the Sheet with people who should see everyone's pay.
