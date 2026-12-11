/**
 * KarmaChari — Apps Script backend (bound to a Google Sheet).
 *
 * The ADMIN manages everything inside the sheet:
 *   Users      : mobile_no | email | name | organisation | address | per_day
 *                One row per person per organisation. A number listed under several organisations picks one at login.
 *                per_day = pay for each day worked.
 *   BonusDates : bonus_date (yyyy-mm-dd) | bonus_amount (paid extra to anyone who signs in that day)
 *   Advances   : date (yyyy-mm-dd) | mobile_no | name (just for you to read) | organisation | amount | note
 *                One row for each advance given. It is cut from the salary of the month the date falls in.
 *   Settings   : key | value   -> office_lat and office_lng (where "the site" is)
 *   LoginLogs  : id | mobile_no | login_time | logout_time | login/logout _lat _lng _dist_m _mocked | login_mode   (filled by the app)
 *                login_mode = site (within SITE_RADIUS_M of the office) or remote (farther away, or no location available).
 *                Signing in always succeeds; the mode only says where the person was.
 *                Anyone still signed in at midnight is signed out automatically at 23:59:59 of that day (auto_logout = YES).
 *
 *   Earnings        : one row per person per day (filled by the app and by rebuildAllEarnings): month | date | mobile_no | name |
 *                     organisation | day_type | per_day | bonus | earned | hours
 *   MonthlyEarnings : one row per person per month with the totals: days worked, bonus, total_earned
 *   WorkHours       : one row per person per day: how long they were signed in that day in total, however many times they
 *                     signed out and in: month | date | mobile_no | name | organisation | first_in | last_out | sessions | hours | time_worked
 *   MonthlyWorkHours: one row per person per month: days worked, total hours, average per day
 *   WorkHoursReport : a readable report (same layout as EarningsReport): day-wise hours followed by a TOTAL row per month
 *                     In WorkHours and WorkHoursReport a finished day under MIN_HOURS (10) hours is tinted light red.
 *   EarningsReport  : a readable report rebuilt by rebuildAllEarnings: for every person and month, the day-wise earnings
 *                     followed by a TOTAL row that adds them up (a =SUM formula)
 *
 * PAY RULE. Each day the person signs in earns per_day, plus the bonus if that date is in BonusDates. Nothing else is
 * counted: days without a sign-in simply earn nothing. The month's earning is the sum of its days, and a new month starts
 * from zero.
 *
 * ADVANCES. Money given in advance is entered in the Advances tab. A month's balance = what was earned that month minus the
 * advances dated in that month. (Earnings are never changed by an advance: the app and the Sheet show earned, advance and balance.)
 *
 * The WEBSITE only lets a listed user: sign in / sign out, see their own times,
 * the bonus days, and their earnings. It cannot add or change users or bonus days.
 */

const VERSION = 12;   // bump when the code changes; the app shows it so you can tell which version is live
const TZ = 'Asia/Kolkata';

const SCHEMA = {
  Users:      ['mobile_no', 'email', 'name', 'organisation', 'address', 'per_day'],
  BonusDates: ['bonus_date', 'bonus_amount'],
  Settings:   ['key', 'value'],
  LoginLogs:  ['id', 'mobile_no', 'login_time', 'logout_time',
               'login_lat', 'login_lng', 'login_dist_m', 'login_mocked',
               'logout_lat', 'logout_lng', 'logout_dist_m', 'logout_mocked', 'login_mode', 'organisation', 'auto_logout'],
  Advances:   ['date', 'mobile_no', 'name', 'organisation', 'amount', 'note'],
  Earnings:   ['month', 'date', 'mobile_no', 'name', 'organisation', 'day_type', 'per_day', 'bonus', 'earned', 'hours', 'advance'],
  MonthlyEarnings: ['month', 'mobile_no', 'name', 'organisation', 'per_day', 'days_worked', 'bonus_days', 'bonus_total', 'total_earned', 'advance_total', 'balance'],
  WorkHours:  ['month', 'date', 'mobile_no', 'name', 'organisation', 'first_in', 'last_out', 'sessions', 'hours', 'time_worked'],
  MonthlyWorkHours: ['month', 'mobile_no', 'name', 'organisation', 'days_worked', 'total_hours', 'avg_hours_per_day', 'total_time']
};
const MIN_HOURS = 10;       // a finished day with fewer hours than this is tinted light red (Sheet and app)
const LOW_COLOR = '#fbe4e1';
const MONTHS_KEPT = 12;   // how many months of earnings the app shows and the Sheet keeps
const SITE_RADIUS_M = 100;   // within this distance of the office a sign-in counts as "site", otherwise "remote"
const TEXT_COLS = {   // kept as plain text so numbers/dates are not auto-converted
  Users: ['mobile_no'], BonusDates: ['bonus_date'], Settings: [], LoginLogs: ['mobile_no', 'login_time', 'logout_time'],
  Advances: ['date', 'mobile_no'], Earnings: ['month', 'date', 'mobile_no'], MonthlyEarnings: ['month', 'mobile_no'],
  WorkHours: ['month', 'date', 'mobile_no', 'first_in', 'last_out', 'time_worked'], MonthlyWorkHours: ['month', 'mobile_no', 'total_time']
};

/** Run once from the editor (Run > setup). Safe to run again: it only adds missing columns. */
function setup() {
  Object.keys(SCHEMA).forEach(function (name) {
    const sh = sheet_(name);
    const have = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
    SCHEMA[name].forEach(function (h) {
      if (have.indexOf(h) === -1) {
        sh.getRange(1, have.filter(String).length + 1).setValue(h).setFontWeight('bold');
        have.push(h);
      }
    });
    formatText_(sh, name);
  });
  markShortDays_();
  // Settings rows: added if missing, and filled in only if blank — a value the admin already set is never overwritten.
  // Office = Teerth Realties (the pin on Google Maps). Change the values in the Settings sheet to move it.
  const existing = {};
  rows_('Settings').forEach(function (r) { existing[r.key] = r; });
  [['office_lat', 18.5635408], ['office_lng', 73.7662377]].forEach(function (kv) {
    const row = existing[kv[0]];
    if (!row) sheet_('Settings').appendRow(kv);
    else if (row.value === '') sheet_('Settings').getRange(row._row, 2).setValue(kv[1]);
  });
}

/** Office position from the Settings sheet. */
function settings_() {
  const m = {};
  rows_('Settings').forEach(function (r) { m[r.key] = r.value; });
  const lat = parseFloat(m.office_lat), lng = parseFloat(m.office_lng);
  if (!isFinite(lat) || !isFinite(lng)) throw new Error('The office location has not been set yet. Ask your admin.');
  return { lat: lat, lng: lng };
}

/** Straight-line distance in metres between two lat/lng points (haversine). */
function distance_(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180, R = 6371000;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** The position the app sent, or null if it sent none / garbage. */
function readLoc_(req) {
  if (typeof req.lat !== 'number' || typeof req.lng !== 'number' || Math.abs(req.lat) > 90 || Math.abs(req.lng) > 180) return null;
  return { lat: req.lat, lng: req.lng, acc: typeof req.accuracy === 'number' ? req.accuracy : null, mocked: req.mocked === true };
}

/** Appends a row by header name, so extra/reordered columns never shift data. */
function appendRow_(name, obj) {
  const sh = sheet_(name);
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  Object.keys(obj).forEach(function (k) {
    if (headers.indexOf(k) === -1) throw new Error('The sheet is out of date. Admin: run setup in Apps Script.');
  });
  sh.appendRow(headers.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
  if (name === 'LoginLogs') dropLogsCache_();
}

/** Makes sure the tab has room for rows x cols (a new tab has only ~1000 rows) before a big write. */
function ensureSize_(sh, rows, cols) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}

/** Plain-text format for the columns that must never be auto-converted to numbers or dates. */
function formatText_(sh, name) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  TEXT_COLS[name].forEach(function (h) {
    const c = headers.indexOf(h) + 1;
    if (c > 0) sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    formatText_(sh, name);
  }
  return sh;
}

/** Reads a sheet by header NAME (column order doesn't matter; unknown columns are ignored). */
function rows_(name) {
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  if (!values.length) return [];
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const o = { _row: i + 1 };
    let any = false;
    headers.forEach(function (h, j) {
      let v = values[i][j];
      if (v instanceof Date) v = Utilities.formatDate(v, TZ, h.indexOf('time') > -1 ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
      v = (v === null || v === undefined) ? '' : String(v).trim();
      if (h === 'bonus_date' || (name === 'Advances' && h === 'date')) v = normDate_(v);
      if (v !== '') any = true;
      o[h] = v;
    });
    if (any) out.push(o);
  }
  return out;
}

/** Accepts 2026-10-25, 25/10/2026, 25-10-2026, 25.10.2026 (day first) and returns yyyy-mm-dd. */
function normDate_(s) {
  s = String(s).trim();
  let m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  const d = new Date(s);   // e.g. "25 Oct 2026"
  if (s && !isNaN(d)) return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
  return s;
}

function colIndex_(name, header) {
  const sh = sheet_(name);
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String).indexOf(header) + 1;
}

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function clean_(m) { return String(m || '').replace(/[^\d+]/g, ''); }
function org_(s) { return String(s || '').trim(); }
function sameOrg_(a, b) { return org_(a).toLowerCase() === org_(b).toLowerCase(); }
/** Every advance in the Advances tab, cleaned: [{ date, mobile, org, amount }]. Rows without a valid date, number or amount are ignored. */
function advanceRows_() {
  return rows_('Advances').map(function (r) {
    return { date: r.date, mobile: clean_(r.mobile_no), org: org_(r.organisation), amount: Number(r.amount) };
  }).filter(function (a) { return /^\d{4}-\d{2}-\d{2}$/.test(a.date) && a.mobile && isFinite(a.amount) && a.amount !== 0; });
}
/** The advances that belong to one person. A row with no organisation applies to every organisation that number works for. */
function advancesFor_(all, mobile, org) {
  return all.filter(function (a) { return a.mobile === mobile && (a.org === '' || sameOrg_(a.org, org)); });
}

/** LoginLogs is read once per request and reused; anything that writes to it drops the copy. */
let logsCache_ = null;
function loginRows_() { if (!logsCache_) logsCache_ = rows_('LoginLogs'); return logsCache_; }
function dropLogsCache_() { logsCache_ = null; }

/** This person's log rows for one organisation. Older rows with no organisation count for every organisation. */
function myLogs_(mobile, org) {
  return loginRows_().filter(function (l) {
    return clean_(l.mobile_no) === mobile && (org_(l.organisation) === '' || sameOrg_(l.organisation, org));
  });
}
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return json_({ ok: true, message: 'KarmaChari API is running', version: VERSION }); }

/**
 * Signs out everyone still signed in from an earlier day. The sign-out is recorded at 23:59:59 of the day they signed in,
 * so that day keeps its full time and nothing spills into the next day. No location is recorded. Returns how many were closed.
 */
function closeStale_(rows) {
  const today = today_();
  const stale = rows.filter(function (l) { return !l.logout_time && l.login_time && l.login_time.slice(0, 10) < today; });
  if (!stale.length) return 0;
  const sh = sheet_('LoginLogs');
  const cOut = colIndex_('LoginLogs', 'logout_time'), cAuto = colIndex_('LoginLogs', 'auto_logout');
  if (!cOut) throw new Error('The sheet is out of date. Admin: run setup in Apps Script.');
  stale.forEach(function (l) {
    sh.getRange(l._row, cOut).setValue(l.login_time.slice(0, 10) + ' 23:59:59');
    if (cAuto) sh.getRange(l._row, cAuto).setValue('YES');
  });
  dropLogsCache_();
  return stale.length;
}

/** Admin / nightly: signs out everyone who was still signed in when the day ended. */
function closeAllStale() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return closeStale_(rows_('LoginLogs')); } finally { lock.releaseLock(); }
}

/** The nightly job: midnight sign-out first, then the earnings are rebuilt so the new day starts clean. */
function nightlyJob() {
  closeAllStale();
  rebuildAllEarnings();
}

/** A finished day with fewer than MIN_HOURS hours. A day still in progress (last_out empty) is not flagged yet. */
function isShortDay_(d) { return !!d.last_out && d.hours < MIN_HOURS; }

/** Column number (0-based) -> letter: 0 = A, 25 = Z, 26 = AA. */
function colLetter_(n) {
  let s = '';
  for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
}

/** WorkHours tab: tints any finished day under MIN_HOURS light red (a rule, so it also follows edits made by hand). */
function markShortDays_() {
  const sh = sheet_('WorkHours');
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const iHours = h.indexOf('hours'), iOut = h.indexOf('last_out');
  if (iHours < 0 || iOut < 0) return;
  const hours = '$' + colLetter_(iHours) + '2', out = '$' + colLetter_(iOut) + '2';
  const rule = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND(ISNUMBER(' + hours + '),' + hours + '<' + MIN_HOURS + ',' + out + '<>"still in")')
    .setBackground(LOW_COLOR)
    .setRanges([sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), sh.getLastColumn())])
    .build();
  sh.setConditionalFormatRules([rule]);
}

// <earnings>
function pad2_(n) { return ('0' + n).slice(-2); }
function dow_(ymd) { const p = ymd.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }   // 0 = Sunday
function prevMonth_(ym) {
  let y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1;
  if (m < 1) { m = 12; y--; }
  return y + '-' + pad2_(m);
}
function stampMs_(t) {   // "yyyy-MM-dd HH:mm:ss" -> ms, only ever used for differences
  const a = String(t).split(/[- :]/).map(Number);
  return Date.UTC(a[0], a[1] - 1, a[2], a[3] || 0, a[4] || 0, a[5] || 0);
}
function hm_(hours) {   // 8.4166 -> "8h 25m"
  const min = Math.round(hours * 60);
  return Math.floor(min / 60) + 'h ' + pad2_(min % 60) + 'm';
}

/**
 * Earnings, hours worked and advances, month by month (latest month first, at most maxMonths). See PAY RULE at the top:
 * every day with a sign-in earns perDay, plus the bonus on a bonus date. A month's total is the sum of its days.
 * logs: this person's LoginLogs rows. bonusRows: [{ bonus_date, bonus_amount }]. today: "yyyy-MM-dd" (IST).
 * nowStamp: "yyyy-MM-dd HH:mm:ss" (IST), so a sign-in still open today counts up to now (without it, it counts 0).
 * advances: this person's [{ date, amount }]. Each is cut from the balance of the month its date falls in.
 * Each month: { month, per_day, days_worked, bonus_days, base_total, bonus_total, total, advance_total, balance, total_hours,
 *               days: [{ date, type, base, bonus, amount, advance, hours, first_in, last_out, sessions }],
 *               work_days: the days with a sign-in } with days oldest first.
 * type is worked | bonus | advance (a day with an advance but no sign-in). balance = total - advance_total.
 * hours is the total time signed in that day however many times they signed out and in.
 * last_out is '' while still signed in. A sign-in left open on an earlier day counts to 23:59:59 of that day.
 */
function earningsFor_(perDay, logs, bonusRows, today, maxMonths, nowStamp, advances) {
  const bonusMap = {};
  bonusRows.forEach(function (b) { if (b.bonus_date) bonusMap[b.bonus_date] = Number(b.bonus_amount) || 0; });
  const advMap = {};   // date -> money given that day (advances dated in the future are not counted yet)
  (advances || []).forEach(function (a) { if (a.date && a.date <= today) advMap[a.date] = (advMap[a.date] || 0) + a.amount; });
  const day = {};   // date -> { hours, sessions, first, last, open }; a date counts as worked if it is a key
  let first = '';
  logs.forEach(function (l) {
    const d = String(l.login_time).slice(0, 10);
    if (!d) return;
    if (!first || d < first) first = d;
    const a = day[d] || (day[d] = { hours: 0, sessions: 0, first: '', last: '', open: false });
    a.sessions++;
    const inAt = String(l.login_time).slice(11, 16);
    if (!a.first || inAt < a.first) a.first = inAt;
    let end = l.logout_time;
    if (!end) {
      if (d === today) { a.open = true; end = nowStamp || ''; }
      else end = d + ' 23:59:59';
    }
    if (l.logout_time || d !== today) { const outAt = String(end).slice(11, 16); if (outAt > a.last) a.last = outAt; }
    if (end) a.hours += (stampMs_(end) - stampMs_(l.login_time)) / 36e5;
  });
  const advDates = Object.keys(advMap);
  advDates.forEach(function (d) { if (!first || d < first) first = d; });   // the months start at the earliest sign-in or advance
  const dates = Object.keys(day).concat(advDates.filter(function (d) { return !(d in day); })).sort();

  const months = [];
  let ym = today.slice(0, 7);
  while (months.length < maxMonths) {
    const m = { month: ym, per_day: perDay, days_worked: 0, bonus_days: 0, base_total: 0, bonus_total: 0, total: 0,
                advance_total: 0, balance: 0, total_hours: 0, days: [], work_days: [] };
    dates.forEach(function (d) {
      if (d.slice(0, 7) !== ym || d > today) return;
      const a = day[d], bonus = bonusMap[d] || 0, adv = advMap[d] || 0;
      if (a) {
        const hrs = Math.round(a.hours * 100) / 100;
        const e = { date: d, type: bonus ? 'bonus' : 'worked', base: perDay, bonus: bonus, amount: perDay + bonus, advance: adv,
                    hours: hrs, first_in: a.first, last_out: a.open ? '' : a.last, sessions: a.sessions };
        m.days.push(e); m.work_days.push(e);
        m.days_worked++;
        if (bonus) m.bonus_days++;
        m.base_total += perDay; m.bonus_total += bonus; m.total += perDay + bonus; m.total_hours += a.hours;
      } else {
        m.days.push({ date: d, type: 'advance', base: 0, bonus: 0, amount: 0, advance: adv, hours: 0, first_in: '', last_out: '', sessions: 0 });
      }
      m.advance_total += adv;
    });
    m.total_hours = Math.round(m.total_hours * 100) / 100;
    m.advance_total = Math.round(m.advance_total * 100) / 100;
    m.balance = Math.round((m.total - m.advance_total) * 100) / 100;
    months.push(m);
    ym = prevMonth_(ym);
    if (!first || ym < first.slice(0, 7)) break;
  }
  return months;
}
// </earnings>

/** The Sheet rows for one person's months: earnings (Earnings, MonthlyEarnings) and hours worked (WorkHours, MonthlyWorkHours). */
function sheetRows_(user, org, months, currentOnly) {
  const mobile = clean_(user.mobile_no), name = user.name || '';
  const list = currentOnly ? months.slice(0, 1) : months;
  const r = { daily: [], monthly: [], workDaily: [], workMonthly: [] };
  list.forEach(function (m) {
    m.days.forEach(function (d) {
      r.daily.push({ month: m.month, date: d.date, mobile_no: mobile, name: name, organisation: org, day_type: d.type,
                     per_day: d.base, bonus: d.bonus, earned: d.amount, hours: d.hours, advance: d.advance });
    });
    m.work_days.forEach(function (d) {
      r.workDaily.push({ month: m.month, date: d.date, mobile_no: mobile, name: name, organisation: org, first_in: d.first_in,
                         last_out: d.last_out || 'still in', sessions: d.sessions, hours: d.hours, time_worked: hm_(d.hours) });
    });
    r.monthly.push({ month: m.month, mobile_no: mobile, name: name, organisation: org, per_day: m.per_day, days_worked: m.days_worked,
                     bonus_days: m.bonus_days, bonus_total: m.bonus_total, total_earned: m.total,
                     advance_total: m.advance_total, balance: m.balance });
    r.workMonthly.push({ month: m.month, mobile_no: mobile, name: name, organisation: org, days_worked: m.days_worked,
                         total_hours: m.total_hours, avg_hours_per_day: m.days_worked ? Math.round(m.total_hours / m.days_worked * 100) / 100 : 0,
                         total_time: hm_(m.total_hours) });
  });
  return r;
}

/** After a sign-in or sign-out: updates this person's current month in Earnings and MonthlyEarnings. */
function saveEarnings_(user, org, months, currentOnly) {
  const r = sheetRows_(user, org, months, currentOnly);
  upsert_('Earnings', ['month', 'date', 'mobile_no', 'organisation'], r.daily);
  upsert_('MonthlyEarnings', ['month', 'mobile_no', 'organisation'], r.monthly);
}

/** Updates rows that match on keyCols, appends the rest. Rows that did not change are not touched. */
function upsert_(name, keyCols, objs) {
  if (!objs.length) return;
  const sh = sheet_(name);
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });
  keyCols.concat(Object.keys(objs[0])).forEach(function (k) {
    if (headers.indexOf(k) === -1) throw new Error('The sheet is out of date. Admin: run setup in Apps Script.');
  });
  const cell = function (v, h) {
    if (v instanceof Date) return Utilities.formatDate(v, TZ, h === 'month' ? 'yyyy-MM' : 'yyyy-MM-dd');
    return String(v === null || v === undefined ? '' : v).trim();
  };
  const at = {};
  for (let i = 1; i < values.length; i++) {
    at[keyCols.map(function (k) { return cell(values[i][headers.indexOf(k)], k); }).join('|')] = i;
  }
  const add = [];
  objs.forEach(function (o) {
    const row = headers.map(function (h) { return o[h] === undefined ? '' : o[h]; });
    const i = at[keyCols.map(function (k) { return cell(o[k], k); }).join('|')];
    if (i === undefined) { add.push(row); return; }
    const same = headers.every(function (h, j) { return o[h] === undefined || cell(values[i][j], h) === cell(o[h], h); });
    if (!same) sh.getRange(i + 1, 1, 1, headers.length).setValues([row.map(function (v, j) { return o[headers[j]] === undefined ? values[i][j] : v; })]);
  });
  if (add.length) {
    ensureSize_(sh, sh.getLastRow() + add.length, headers.length);
    sh.getRange(sh.getLastRow() + 1, 1, add.length, headers.length).setValues(add);
  }
}

/**
 * Admin: rebuilds everything that is calculated, for every person and every kept month: Earnings, MonthlyEarnings,
 * WorkHours, MonthlyWorkHours and the two readable reports (EarningsReport, WorkHoursReport).
 * Run it from the editor any time, or let the nightly job do it.
 */
function rebuildAllEarnings() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const allLogs = rows_('LoginLogs');
    const bonusRows = rows_('BonusDates').filter(function (b) { return b.bonus_date; })
      .map(function (b) { return { bonus_date: b.bonus_date, bonus_amount: Number(b.bonus_amount) || 0 }; });
    const today = today_(), nowStamp = now_(), advAll = advanceRows_();
    const people = [], all = { daily: [], monthly: [], workDaily: [], workMonthly: [] };
    rows_('Users').forEach(function (u) {
      const mobile = clean_(u.mobile_no);
      if (!mobile) return;
      const org = org_(u.organisation);
      const logs = allLogs.filter(function (l) {
        return clean_(l.mobile_no) === mobile && (org_(l.organisation) === '' || sameOrg_(l.organisation, org));
      });
      const months = earningsFor_(Number(u.per_day) || 0, logs, bonusRows, today, MONTHS_KEPT, nowStamp, advancesFor_(advAll, mobile, org));
      const r = sheetRows_(u, org, months, false);
      Object.keys(all).forEach(function (k) { all[k] = all[k].concat(r[k]); });
      people.push({ name: u.name || '', mobile: mobile, org: org, months: months });
    });
    upsert_('Earnings', ['month', 'date', 'mobile_no', 'organisation'], all.daily);
    upsert_('MonthlyEarnings', ['month', 'mobile_no', 'organisation'], all.monthly);
    upsert_('WorkHours', ['month', 'date', 'mobile_no', 'organisation'], all.workDaily);
    upsert_('MonthlyWorkHours', ['month', 'mobile_no', 'organisation'], all.workMonthly);
    writeReport_(people);
    writeWorkReport_(people);
    markShortDays_();
  } finally {
    lock.releaseLock();
  }
}

const MONTH_NAMES_ = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES_ = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPE_NAMES_ = { worked: 'Worked', bonus: 'Bonus day', advance: 'Advance only' };

/**
 * Rebuilds the EarningsReport tab from scratch: for every person and month a title row, the day-wise earnings and advances,
 * a TOTAL row that adds the days up with =SUM, and a BALANCE row (earned minus advance). Organisation, then employee,
 * then newest month first.
 */
function writeReport_(people) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('EarningsReport') || ss.insertSheet('EarningsReport');
  const W = 10, rows = [['Organisation', 'Employee', 'Mobile', 'Date', 'Day', 'Type', 'Per day', 'Bonus', 'Earned', 'Advance']];
  const head = ['A1:J1'], titles = [], totals = [], balances = [];
  people.slice().sort(function (a, b) {
    return (a.org + '|' + a.name).toLowerCase() < (b.org + '|' + b.name).toLowerCase() ? -1 : 1;
  }).forEach(function (p) {
    p.months.forEach(function (m) {
      if (!m.days.length) return;
      const label = MONTH_NAMES_[+m.month.slice(5, 7) - 1] + ' ' + m.month.slice(0, 4);
      rows.push([p.org, p.name, p.mobile, label, '', 'Per day ' + m.per_day, '', '', '', '']);
      titles.push('A' + rows.length + ':J' + rows.length);
      const first = rows.length + 1;
      m.days.forEach(function (d) {
        rows.push([p.org, p.name, p.mobile, d.date, DAY_NAMES_[dow_(d.date)], TYPE_NAMES_[d.type] || d.type, d.base, d.bonus, d.amount, d.advance || 0]);
      });
      const last = rows.length, sum = function (c) { return '=SUM(' + c + first + ':' + c + last + ')'; };
      rows.push(['', '', '', 'TOTAL ' + label, '', '', sum('G'), sum('H'), sum('I'), sum('J')]);
      totals.push('A' + rows.length + ':J' + rows.length);
      const t = rows.length;
      rows.push(['', '', '', 'BALANCE after advance', '', '', '', '', '=I' + t + '-J' + t, '']);
      balances.push('A' + rows.length + ':J' + rows.length);
      rows.push(new Array(W).fill(''));
    });
  });
  sh.clear();
  ensureSize_(sh, rows.length, W);
  sh.getRange(1, 3, rows.length, 2).setNumberFormat('@');   // mobile and date stay text
  sh.getRange(1, 1, rows.length, W).setValues(rows);
  sh.getRangeList(head.concat(titles, totals, balances)).setFontWeight('bold');
  if (titles.length) sh.getRangeList(titles).setBackground('#e4ecd6');
  if (totals.length) sh.getRangeList(totals).setBackground('#f6e8c3');
  if (balances.length) sh.getRangeList(balances).setBackground('#d6ead4');
  sh.setFrozenRows(1);
}

/**
 * Rebuilds the WorkHoursReport tab from scratch, laid out like EarningsReport: for every person and month a title row, the
 * day-wise hours worked (all sessions of the day added together), and a TOTAL row. Organisation, employee, newest month first.
 */
function writeWorkReport_(people) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('WorkHoursReport') || ss.insertSheet('WorkHoursReport');
  const W = 10, rows = [['Organisation', 'Employee', 'Mobile', 'Date', 'Day', 'First in', 'Last out', 'Sessions', 'Hours', 'Time worked']];
  const titles = [], totals = [], low = [];
  people.slice().sort(function (a, b) {
    return (a.org + '|' + a.name).toLowerCase() < (b.org + '|' + b.name).toLowerCase() ? -1 : 1;
  }).forEach(function (p) {
    p.months.forEach(function (m) {
      if (!m.work_days.length) return;
      const label = MONTH_NAMES_[+m.month.slice(5, 7) - 1] + ' ' + m.month.slice(0, 4);
      rows.push([p.org, p.name, p.mobile, label, '', 'Hours worked', '', '', '', '']);
      titles.push('A' + rows.length + ':J' + rows.length);
      const first = rows.length + 1;
      m.work_days.forEach(function (d) {
        rows.push([p.org, p.name, p.mobile, d.date, DAY_NAMES_[dow_(d.date)], d.first_in, d.last_out || 'still in', d.sessions, d.hours, hm_(d.hours)]);
        if (isShortDay_(d)) low.push('A' + rows.length + ':J' + rows.length);
      });
      const last = rows.length, sum = 'SUM(I' + first + ':I' + last + ')';
      rows.push(['', '', '', 'TOTAL ' + label, '', '', '', '=SUM(H' + first + ':H' + last + ')', '=' + sum,
                 '=INT(ROUND(' + sum + '*60,0)/60)&"h "&TEXT(MOD(ROUND(' + sum + '*60,0),60),"00")&"m"']);
      totals.push('A' + rows.length + ':J' + rows.length);
      rows.push(new Array(W).fill(''));
    });
  });
  sh.clear();
  ensureSize_(sh, rows.length, W);
  sh.getRange(1, 3, rows.length, 5).setNumberFormat('@');   // mobile, date, day, first in and last out stay text
  sh.getRange(1, 1, rows.length, W).setValues(rows);
  sh.getRangeList(['A1:J1'].concat(titles, totals)).setFontWeight('bold');
  if (titles.length) sh.getRangeList(titles).setBackground('#e4ecd6');
  if (totals.length) sh.getRangeList(totals).setBackground('#f6e8c3');
  if (low.length) sh.getRangeList(low).setBackground(LOW_COLOR);   // days under MIN_HOURS
  sh.setFrozenRows(1);
}

/**
 * Admin: run once. Sets up the nightly job (nightlyJob) to run just after midnight: it signs out anyone still signed in and
 * rebuilds the earnings. Apps Script cannot run to the exact second, so it may start up to about 15 minutes after 12:00.
 * Anyone who opens the app in that gap is signed out on the spot (see doPost). Replaces any earlier trigger.
 */
function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    const f = t.getHandlerFunction();
    if (f === 'rebuildAllEarnings' || f === 'nightlyJob' || f === 'closeAllStale') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('nightlyJob').timeBased().everyDays(1).atHour(0).nearMinute(1).inTimezone(TZ).create();
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const req = JSON.parse(e.postData.contents);
    const mobile = clean_(req.mobile_no);
    const mine = rows_('Users').filter(function (u) { return clean_(u.mobile_no) === mobile; });
    if (!mobile || !mine.length) throw new Error('This mobile number is not registered. Ask your admin to add you.');
    if (req.action === 'orgs') {   // the organisations to choose from at login (none listed = the app skips the choice)
      const seen = {}, orgs = [];
      mine.forEach(function (u) {
        const name = org_(u.organisation);
        if (name && !seen[name.toLowerCase()]) { seen[name.toLowerCase()] = 1; orgs.push({ name: name, address: org_(u.address) }); }
      });
      return json_({ ok: true, v: VERSION, orgs: orgs });
    }
    const want = org_(req.organisation);
    const user = want ? mine.filter(function (u) { return sameOrg_(u.organisation, want); })[0] : mine[0];
    if (!user) throw new Error('You are not registered with ' + want + '. Ask your admin.');
    const org = org_(user.organisation);
    // A sign-in left open from an earlier day is closed first (the nightly job may not have run yet).
    try { closeStale_(myLogs_(mobile, org)); } catch (err) {}
    if (req.action === 'login')  doLogin_(mobile, org, readLoc_(req));
    if (req.action === 'logout') doLogout_(mobile, org, readLoc_(req));
    const out = profile_(user, mobile, org);
    if (req.action === 'login' || req.action === 'logout') {
      // keep the Sheet's earnings current; a problem here must never stop someone signing in or out
      try { saveEarnings_(user, org, out.earnings, true); } catch (err) {}
    }
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

/** Signing in always succeeds. Within SITE_RADIUS_M of the office it is a "site" sign-in, otherwise "remote". */
function doLogin_(mobile, org, loc) {
  const open = myLogs_(mobile, org).filter(function (l) { return !l.logout_time; });
  if (open.length) throw new Error('You are already signed in since ' + open[0].login_time.slice(11, 16));
  let dist = '', mode = 'remote';   // no location, or no office set, counts as remote
  if (loc) {
    try {
      const o = settings_();
      dist = Math.round(distance_(loc.lat, loc.lng, o.lat, o.lng));
      if (dist <= SITE_RADIUS_M) mode = 'site';
    } catch (e) {}
  }
  appendRow_('LoginLogs', {
    id: Utilities.getUuid().slice(0, 8), mobile_no: mobile, login_time: now_(), logout_time: '',
    login_lat: loc ? loc.lat : '', login_lng: loc ? loc.lng : '', login_dist_m: dist, login_mocked: loc && loc.mocked ? 'YES' : '',
    login_mode: mode, organisation: org
  });
}

/** Signing out records where you were but never blocks — nobody should be stuck "signed in" after leaving. */
function doLogout_(mobile, org, loc) {
  const open = myLogs_(mobile, org).filter(function (l) { return !l.logout_time; });
  if (!open.length) throw new Error('You are not signed in');
  const vals = { logout_time: now_() };
  if (loc) {
    let dist = '';
    try { const o = settings_(); dist = Math.round(distance_(loc.lat, loc.lng, o.lat, o.lng)); } catch (e) {}
    vals.logout_lat = loc.lat; vals.logout_lng = loc.lng; vals.logout_dist_m = dist; vals.logout_mocked = loc.mocked ? 'YES' : '';
  }
  const row = open[open.length - 1]._row;
  Object.keys(vals).forEach(function (k) {
    const col = colIndex_('LoginLogs', k);
    if (!col) throw new Error('The sheet is out of date. Admin: run setup in Apps Script.');
    sheet_('LoginLogs').getRange(row, col).setValue(vals[k]);
  });
  dropLogsCache_();
}

/** Only this person's data goes back to the browser. */
function profile_(user, mobile, org) {
  const mine = myLogs_(mobile, org);
  // only the months the app shows are sent (MONTHS_KEPT), so the response stays small however long someone has worked here
  let cutoff = today_().slice(0, 7);
  for (let i = 1; i < MONTHS_KEPT; i++) cutoff = prevMonth_(cutoff);
  const logs = mine.filter(function (l) { return l.login_time.slice(0, 7) >= cutoff; })
    .map(function (l) { return { login_time: l.login_time, logout_time: l.logout_time, login_mode: l.login_mode || '', auto_logout: l.auto_logout || '' }; });
  const bonus = rows_('BonusDates')
    .filter(function (b) { return b.bonus_date; })
    .map(function (b) { return { bonus_date: b.bonus_date, bonus_amount: Number(b.bonus_amount) || 0 }; });
  const perDay = Number(user.per_day) || 0;
  const earnings = earningsFor_(perDay, mine, bonus, today_(), MONTHS_KEPT, now_(), advancesFor_(advanceRows_(), mobile, org));
  return {
    ok: true,
    v: VERSION,
    today: today_(),
    user: { name: user.name, mobile_no: mobile, payment: earnings[0].total, per_day: perDay, organisation: org, address: org_(user.address) },
    logs: logs,
    bonus: bonus,
    earnings: earnings
  };
}
