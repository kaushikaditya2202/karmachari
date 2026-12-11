import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reminderPlan } from './reminderPlan';

const CHANNEL = 'reminders';
const OFF_KEY = 'remindersOff';

/* Reminders are local notifications scheduled on the phone, so they arrive even when the app is closed and no server is involved.
   They are re-planned every time the app loads or the person signs in or out. */

export function setupReminderHandler() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function remindersEnabled() {
  try { return (await AsyncStorage.getItem(OFF_KEY)) !== '1'; } catch (e) { return true; }
}
export async function setRemindersEnabled(on) {
  try { await AsyncStorage.setItem(OFF_KEY, on ? '0' : '1'); } catch (e) {}
}

async function allowed() {
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
  return !!p.granted;
}

const words = {
  in: n => (n === 0 ? ['Time to sign in', 'Good morning! Tap to sign in to KarmaChari.'] : ['Please sign in', "You haven't signed in yet. Tap to sign in."]),
  out: n => (n === 0 ? ['Time to sign out', 'Done for the day? Tap to sign out so your time is recorded.'] : ['Please sign out', "You're still signed in. Tap to sign out."]),
};

async function run({ name, signedInToday, open }) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await remindersEnabled()) || !(await allowed())) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Sign-in and sign-out reminders', importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const first = (name || '').trim().split(/\s+/)[0];
    for (const r of reminderPlan({ now: Date.now(), signedInToday, open })) {
      const [title, body] = words[r.kind](r.n);
      await Notifications.scheduleNotificationAsync({
        content: { title, body: r.kind === 'in' && r.n === 0 && first ? `Good morning, ${first}! Tap to sign in to KarmaChari.` : body, data: { kind: r.kind } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      });
    }
  } catch (e) { /* reminders are a convenience: never let them break the app */ }
}

// One plan at a time, so quick back-to-back changes cannot leave duplicates behind. The last call wins.
let chain = Promise.resolve();
export const syncReminders = args => (chain = chain.then(() => run(args)));
export const cancelReminders = () => (chain = chain.then(async () => {
  if (Platform.OS === 'web') return;
  try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch (e) {}
}));
