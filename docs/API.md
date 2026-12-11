# API

One endpoint: the Apps Script Web App URL (`.../exec`).

- `GET` returns `{ "ok": true, "message": "KarmaChari API is running" }` (health check).
- `POST` with a JSON body. Send it as plain text (no `Content-Type: application/json` header) so the browser skips a CORS preflight.

## Request

```json
{
  "action": "profile | login | logout",
  "mobile_no": "9876543210",
  "lat": 18.5635,
  "lng": 73.7662,
  "accuracy": 12,
  "mocked": false
}
```

| Field | Needed for | Notes |
|---|---|---|
| `action` | all | `orgs` lists the organisations for a number; `me` loads data; `login` signs in; `logout` signs out |
| `organisation` | optional | Which organisation's row to use. Omit it for numbers with no organisation |
| `mobile_no` | all | Must exist in `Users` |
| `lat`, `lng` | optional | Numbers within valid ranges. Without them a sign-in is saved as `remote` |
| `accuracy` | optional | Metres. Informational only; sign-in is never refused for it |
| `mocked` | optional | `true` is recorded as `YES` in the sheet |

## Success response

```json
{
  "ok": true,
  "today": "2026-10-21",
  "user": { "name": "Asha", "mobile_no": "9876543210", "payment": 9450, "per_day": 500, "organisation": "AK store", "address": "Bank Road, Raxaul" },
  "logs": [ { "login_time": "2026-10-21 09:58:10", "logout_time": "", "login_mode": "site", "auto_logout": "" } ],
  "bonus": [ { "bonus_date": "2026-10-25", "bonus_amount": 500 } ]
}
```

## Logs

`logs` holds only the last 12 months of sign-ins (the same months as `earnings`), however long the person has worked there. The app groups them by day and by month.

## Earnings

Every profile response also has `earnings`: an array of months, latest first (at most 12), each
`{ month, per_day, days_worked, bonus_days, base_total, bonus_total, total, advance_total, balance, total_hours, days: [...] }`.
Each day is `{ date, type, base, bonus, amount, advance, hours, first_in, last_out, sessions }` (`hours` is the total time signed in that day; `last_out` is empty while still signed in) with `type` `worked`, `bonus`, or `advance` (a day with an advance but no sign-in). `balance` is `total - advance_total`.
`user.payment` is this month's total so far. See the pay rules in the admin guide.

## Organisations (`action: "orgs"`)

Send only `mobile_no`. The reply is `{ "ok": true, "orgs": [ { "name": "AK store", "address": "Bank Road, Raxaul" } ] }`. `orgs` is empty when the number has no organisation set. An unregistered number gives the usual error.

## Error response

```json
{ "ok": false, "error": "You are already signed in since 09:58" }
```

`auto_logout` is `YES` on a sign-in the server closed at midnight (logout time 23:59:59).

`login_mode` is `site` when the sign-in was within 100 m of the office and `remote` otherwise (older rows have no mode).

Common errors: not registered, not registered with that organisation, already signed in, not signed in, sheet out of date. Distance and missing location never cause an error.
