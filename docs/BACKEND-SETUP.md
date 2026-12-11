# Backend setup (Google Sheet + Apps Script)

## First-time setup

1. Create a new Google Sheet (for example "KarmaChari Data").
2. **Extensions → Apps Script**. Delete the default code and paste the full contents of [`code.gs`](../code.gs). Save.
3. In the function dropdown choose **setup** and click **Run**. Approve the permissions when asked.
   This creates the four tabs and header rows, and fills in the default office location (only if blank).
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the **Web app URL** (ends in `/exec`).
6. Paste that URL into:
   - `API_URL` in [`mobile/src/api.js`](../mobile/src/api.js)
   - `API_URL` in [`index.html`](../index.html) (near line 302)
7. Open the URL in a browser. You should see `{"ok":true,"message":"KarmaChari API is running","version":9}`.

## Sheet tabs

| Tab | Columns | Who edits |
|---|---|---|
| `Users` | `mobile_no`, `email`, `name`, `organisation`, `address`, `per_day` | Admin |
| `Advances` | `date`, `mobile_no`, `name`, `organisation`, `amount`, `note` (one row per advance given) | Admin |
| `BonusDates` | `bonus_date` (yyyy-mm-dd), `bonus_amount` | Admin |
| `Settings` | `key`, `value` — `office_lat`, `office_lng` (where "the site" is) | Admin |
| `LoginLogs` | `id`, `mobile_no`, `login_time`, `logout_time`, login/logout `_lat` `_lng` `_dist_m` `_mocked`, `login_mode` (`site`/`remote`), `organisation`, `auto_logout` (`YES` when signed out at midnight) | App (do not edit) |

`mobile_no` columns are stored as plain text so numbers are never auto-converted.

`setup` adds the `organisation`, `address` and `per_day` columns at the end of `Users`. The app reads columns by their header name, so you can drag them anywhere without breaking anything. The old `total_salary` and `paid_leaves` columns are ignored; delete them if you like. In **MonthlyEarnings** you can also delete the old `paid_leaves_allowed`, `paid_leaves_used` and `unpaid_leaves` columns.

`setup` also creates the **Advances** tab (where you type advances) and the **Earnings**, **MonthlyEarnings**, **WorkHours** and **MonthlyWorkHours** tabs. The readable **EarningsReport** tab (day-wise earnings with a total per month) and the **WorkHoursReport** tab (day-wise hours with a total per month) are created by `rebuildAllEarnings` (see the admin guide). After the first setup, run **`rebuildAllEarnings`** once to fill them for everyone, and **`installDailyTrigger`** once. That sets up the nightly job that signs out anyone still signed in at midnight and then refreshes the earnings. Run `installDailyTrigger` again after every code update; it replaces the old trigger.

## Updating the code later

After changing `code.gs` you must **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. Saving alone does not change the live URL. Keep the same deployment so the `/exec` URL does not change.

If the app shows "The sheet is out of date. Admin: run setup in Apps Script", run **setup** again — it only adds missing columns.
