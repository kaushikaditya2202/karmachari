import { istToday, MIN_HOURS, sessionHours, toMs } from './utils';

// Everything the screens need, worked out once from the server response.
export function derive(data) {
  const now = Date.now(), today = istToday(), thisMonth = today.slice(0, 7);
  const bonusMap = Object.fromEntries(data.bonus.map(b => [b.bonus_date, b]));
  // only a sign-in from today counts as open: one left over from an earlier day was signed out at midnight
  const open = data.logs.find(l => !l.logout_time && l.login_time.slice(0, 10) === today) || null;
  const workedDates = new Set(data.logs.map(l => l.login_time.slice(0, 10)));
  const bonusList = [...data.bonus].sort((a, b) => a.bonus_date.localeCompare(b.bonus_date));
  const upcomingAll = bonusList.filter(b => b.bonus_date >= data.today && !workedDates.has(b.bonus_date));

  // One entry per day: every sign-in slot, the very first sign-in, the very last sign-out, and the hours worked in total.
  const byDate = {};
  data.logs.forEach(l => { const date = l.login_time.slice(0, 10); (byDate[date] = byDate[date] || []).push(l); });
  const days = Object.keys(byDate).sort().reverse().map(date => {
    const sessions = byDate[date].slice().sort((a, b) => a.login_time.localeCompare(b.login_time)).map(l => {
      const stale = !l.logout_time && date < today;   // left open on an earlier day: closed at midnight
      const s = {
        in: l.login_time, out: l.logout_time || (stale ? `${date} 23:59:59` : ''), mode: l.login_mode || '',
        auto: l.auto_logout === 'YES' || stale, open: !l.logout_time && !stale,
      };
      s.hours = sessionHours(s, now);
      return s;
    });
    const last = sessions[sessions.length - 1];
    const hours = sessions.reduce((t, s) => t + s.hours, 0), isOpen = sessions.some(s => s.open);
    return {
      date, sessions, bonus: bonusMap[date] || null,
      short: !isOpen && hours < MIN_HOURS,   // a finished day under 10 hours (a day still in progress is not flagged yet)
      hours,
      first: sessions[0].in.slice(11, 16), last: last.open ? '' : last.out.slice(11, 16),
      open: isOpen, auto: sessions.some(s => s.auto),
    };
  });

  // One entry per month, newest first. The current month is always there, even before the first sign-in.
  const byMonth = {};
  days.forEach(day => {
    const m = byMonth[day.date.slice(0, 7)] || (byMonth[day.date.slice(0, 7)] = { month: day.date.slice(0, 7), days: [], hours: 0 });
    m.days.push(day); m.hours += day.hours;
  });
  if (!byMonth[thisMonth]) byMonth[thisMonth] = { month: thisMonth, days: [], hours: 0 };
  const months = Object.keys(byMonth).sort().reverse().map(k => byMonth[k]);

  return {
    bonusMap, open, workedDates, openSince: open ? toMs(open.login_time) : null,
    bonusList, upcomingAll, upcomingBonus: upcomingAll.slice(0, 3),   // bonus days still to come; Home shows the next three
    days, months, currentMonth: byMonth[thisMonth],
  };
}
