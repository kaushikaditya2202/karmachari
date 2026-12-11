import * as Location from 'expo-location';

const TIMEOUT_MS = 20000;

// One precise fix, taken only at the moment of signing in/out (nothing runs in the background).
// Errors carry a message that is safe to show the user.
export async function getFix() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    const e = new Error('Location permission is needed. Allow it in Settings.');
    e.needsSettings = true;
    throw e;
  }
  if (!(await Location.hasServicesEnabledAsync())) throw new Error('Turn on location (GPS) and try again.');

  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('Could not get your location. Try again outdoors or near a window.')), TIMEOUT_MS); });
  try {
    const p = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), timeout]);
    return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? undefined, mocked: !!p.mocked };
  } catch (e) {
    throw e.message && e.message.startsWith('Could not') ? e : new Error('Could not get your location. Try again outdoors or near a window.');
  } finally {
    clearTimeout(timer);
  }
}
