// All times in the sheet are IST ("yyyy-MM-dd HH:mm:ss"). Done by hand so nothing depends on the phone's timezone or Intl.
const IST = 19800000; // +05:30 in ms
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const p2 = n => String(n).padStart(2, '0');

export const toMs = s => {
  const [d, t = '0:0:0'] = s.split(' ');
  const [y, m, da] = d.split('-').map(Number);
  const [h, mi, se = 0] = t.split(':').map(Number);
  return Date.UTC(y, m - 1, da, h, mi, se) - IST;
};
export const hm = s => (s ? s.slice(11, 16) : '');

export function money(n) {
  n = Number(n) || 0;
  const neg = n < 0; n = Math.abs(n);
  let [i, f] = n.toFixed(2).split('.');
  f = f.replace(/0+$/, '');
  let last = i.slice(-3); const rest = i.slice(0, -3);
  if (rest) last = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last;
  return (neg ? '-' : '') + '₹' + last + (f ? '.' + f : '');
}

export const dateParts = d => { const [, m, da] = d.split('-').map(Number); return { day: da, mon: MONTHS[m - 1] || '' }; };
export function fmtDate(d) {
  const [y, m, da] = d.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, da)).getUTCDay();
  return `${DAYS[wd]}, ${da} ${MONTHS[m - 1]} ${y}`;
}

const istNow = () => new Date(Date.now() + IST);
export const istToday = () => { const n = istNow(); return `${n.getUTCFullYear()}-${p2(n.getUTCMonth() + 1)}-${p2(n.getUTCDate())}`; };
// milliseconds until the next 12:00 midnight in IST
export const msToIstMidnight = () => { const n = istNow(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(); };
export const clockNow = () => { const n = istNow(); return `${p2(n.getUTCHours())}:${p2(n.getUTCMinutes())}:${p2(n.getUTCSeconds())}`; };
export const longDateNow = () => { const n = istNow(); return `${FULL_DAYS[n.getUTCDay()]}, ${n.getUTCDate()} ${FULL_MONTHS[n.getUTCMonth()]}`; };
export const shortDateNow = () => { const n = istNow(); return `${DAYS[n.getUTCDay()]}, ${n.getUTCDate()} ${MONTHS[n.getUTCMonth()]}`; };
export const greeting = () => { const h = istNow().getUTCHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export const elapsedText = since => {
  const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
};

// Seconds worked on IST day `today` ("yyyy-MM-dd"): every sign-in session, the open one counting up to `now`.
// A session that began before midnight counts only from midnight. The total holds still while signed out.
export function workedTodaySecs(logs, today, now) {
  const start = toMs(`${today} 00:00:00`), end = start + 864e5;
  let ms = 0;
  logs.forEach(l => {
    const s = Math.max(toMs(l.login_time), start);
    // a sign-in still open from an earlier day was closed at midnight, so it adds nothing to today
    const e = Math.min(l.logout_time ? toMs(l.logout_time) : (l.login_time.slice(0, 10) === today ? now : start), end);
    if (e > s) ms += e - s;
  });
  return Math.floor(ms / 1000);
}
export const hmsText = s => `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;

// "2026-10" -> "Oct 2026" / "October 2026"
export const monthShort = ym => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
export const monthFull = ym => { const [y, m] = ym.split('-').map(Number); return `${FULL_MONTHS[m - 1]} ${y}`; };

export const MIN_HOURS = 10;   // a finished day with fewer hours than this is tinted light red

// 8.25 -> "8h 15m", 0.75 -> "45m"
export const hmText = hours => {
  const min = Math.max(0, Math.round(hours * 60)), h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h ${p2(m)}m` : `${m}m`;
};
// hours in one sign-in slot: { in, out, open }. A slot still open today counts up to `now`.
export const sessionHours = (s, now) => (s.out ? (toMs(s.out) - toMs(s.in)) / 36e5 : s.open ? Math.max(0, (now - toMs(s.in)) / 36e5) : 0);
