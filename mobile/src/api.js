// Same Google Apps Script backend as the website (code.gs).
export const API_URL = 'https://script.google.com/macros/s/AKfycbwPXwmK11j_o8W-mNSK7vS0Yzms2y4X03zzzqeqANiKqqJ7S2Q-_ppodBNCVY0PCpS0/exec';

export async function api(action, creds, extra) {
  let res;
  try {
    res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action, ...creds, ...extra }) });
  } catch (e) {
    throw new Error('No internet connection');
  }
  let j;
  try { j = await res.json(); } catch (e) { throw new Error('Could not reach the server. Try again.'); }
  if (!j.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}
