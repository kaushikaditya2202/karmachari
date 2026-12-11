// When the sign-in and sign-out reminders fire. Change the times here.
// Times are IST on the shop's clock; reminders repeat every 10 minutes inside each window.
export const MORNING = ['09:20', '09:30', '09:40', '09:50', '10:00'];   // "please sign in"
export const EVENING = ['21:30', '21:40', '21:50', '22:00'];            // "please sign out" (9:30 pm to 10:00 pm)
export const DAYS_AHEAD = 6;   // how many days are scheduled in advance (iOS allows at most 64 pending reminders in total)

const IST = 19800000;   // +05:30

/**
 * The reminders that should be scheduled, as [{ at: ms, kind: 'in' | 'out', n: 0-based position in its window, of: count }].
 * now: ms since epoch.
 * signedInToday: the person has already signed in today (so no more sign-in reminders today).
 * open: the person is signed in right now (so sign-out reminders are wanted tonight).
 * Future days always get both sets: nobody knows yet what they will do on those days. Opening the app re-plans.
 */
export function reminderPlan({ now, signedInToday, open, days = DAYS_AHEAD, morning = MORNING, evening = EVENING }) {
  const ist = new Date(now + IST);   // its UTC fields are the IST wall clock
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = ist.getUTCDate();
  const at = (i, hhmm) => {
    const [h, mi] = hhmm.split(':').map(Number);
    return Date.UTC(y, m, d + i, h, mi) - IST;
  };
  const out = [];
  for (let i = 0; i < days; i++) {
    if (i > 0 || !signedInToday) {
      morning.forEach((t, n) => { const when = at(i, t); if (when > now + 15000) out.push({ at: when, kind: 'in', n, of: morning.length }); });
    }
    if (i > 0 || open) {
      evening.forEach((t, n) => { const when = at(i, t); if (when > now + 15000) out.push({ at: when, kind: 'out', n, of: evening.length }); });
    }
  }
  return out;
}
