import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useFonts } from 'expo-font';
// import each weight directly so only these five font files end up in the APK
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';

import { api } from './src/api';
import { getFix } from './src/location';
import { derive } from './src/derive';
import { C, F, pebble } from './src/theme';
import { istToday, money, monthFull, msToIstMidnight } from './src/utils';
import Backdrop from './src/components/Backdrop';
import Nav, { NAV_HEIGHT } from './src/components/Nav';
import Sheet from './src/components/Sheet';
import { MonthRow } from './src/components/Rows';
import Toast from './src/components/Toast';
import Login from './src/screens/Login';
import Home from './src/screens/Home';
import { Earning, Journal } from './src/screens/Lists';

import { Flash, Intro } from './src/screens/Intro';
import { cancelReminders, remindersEnabled, setRemindersEnabled, setupReminderHandler, syncReminders } from './src/reminders';

const CREDS_KEY = 'creds';
const INTRO_KEY = 'introSeen';
const buzz = fn => { try { fn(); } catch (e) {} };
setupReminderHandler();

function Root() {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState('boot');          // boot | gate | app
  const [creds, setCreds] = useState(null);
  const [gateNote, setGateNote] = useState({ mobile: '', error: '' });
  const [orgStep, setOrgStep] = useState(null);          // { mobile, orgs } while the user is choosing an organisation
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('home');
  const [sheet, setSheet] = useState(null);            // null | 'out' | 'user' | 'months'
  const [remindersOn, setRemindersOn] = useState(true);   // sign-in / sign-out reminders (Account sheet switch)
  const [earnPick, setEarnPick] = useState(0);         // which month the Earning tab shows (0 = this month)
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);
  const credsRef = useRef(null);

  const say = useCallback((msg, bad) => {
    setToast({ id: Date.now(), msg, bad });
    buzz(() => Haptics.notificationAsync(bad ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success));
  }, []);

  useEffect(() => { remindersEnabled().then(setRemindersOn); }, []);

  /* restore the saved number on launch */
  useEffect(() => {
    (async () => {
      let saved = null;
      try { saved = JSON.parse(await AsyncStorage.getItem(CREDS_KEY)); } catch (e) {}
      if (!saved) return setPhase('gate');
      try {
        const j = await api('me', saved);
        credsRef.current = saved; setCreds(saved); setData(j); setPhase('app');
      } catch (e) {
        setGateNote({ mobile: saved.mobile_no, error: e.message });
        setPhase('gate');
      }
    })();
  }, []);

  // let the user in with these credentials ({ mobile_no, organisation? }); throws -> shown on the login screen
  const enter = async c => {
    const j = await api('me', c);
    await AsyncStorage.setItem(CREDS_KEY, JSON.stringify(c));
    credsRef.current = c; setCreds(c); setData(j); setTab('home'); setOrgStep(null); setPhase('app');
  };

  // Step 1: the number. If it is listed under organisations, go on to choose one; otherwise straight in.
  const login = async mobile => {
    const r = await api('orgs', { mobile_no: mobile });   // an unregistered number throws here
    if (r.orgs && r.orgs.length) setOrgStep({ mobile, orgs: r.orgs });
    else await enter({ mobile_no: mobile });
  };
  const pickOrg = org => enter({ mobile_no: orgStep.mobile, organisation: org.name });

  const logout = async () => {
    setSheet(null);
    try { await AsyncStorage.removeItem(CREDS_KEY); } catch (e) {}
    cancelReminders();
    credsRef.current = null; setCreds(null); setData(null); setTab('home');
    setGateNote({ mobile: '', error: '' }); setOrgStep(null); setPhase('gate');
  };

  const refresh = useCallback(async (quiet) => {
    if (!credsRef.current) return;
    if (!quiet) setRefreshing(true);
    try { setData(await api('me', credsRef.current)); }
    catch (e) { if (!quiet) say(e.message, true); }
    setRefreshing(false);
  }, [say]);

  // Sign in and out always go through. The location is captured when possible; the server saves it and marks the
  // sign-in "site" (within 100 m of the office) or "remote" (farther away, or no location).
  const act = async (action, msg) => {
    setBusy(true);
    try {
      let fix;
      try { fix = await getFix(); } catch (e) { fix = undefined; }
      const j = await api(action, credsRef.current, fix);
      setData(j);
      const mode = action === 'login' && fix ? (j.logs.find(l => !l.logout_time) || {}).login_mode : '';
      say(!fix ? `${msg} Your location could not be captured.` : mode === 'remote' ? `${msg} (remote)` : msg);
    } catch (e) {
      say(e.message, true);
      refresh(true);
    }
    setBusy(false);
  };
  const signIn = () => { buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)); act('login', 'Signed in. Have a good day!'); };
  const confirmOut = () => { setSheet(null); act('logout', 'Signed out. See you soon!'); };

  /* sign-in reminders 9:20-10:00 am and sign-out reminders 9:30-10:00 pm: re-planned whenever the data changes */
  useEffect(() => {
    if (phase !== 'app' || !data) return;
    const day = istToday();
    syncReminders({
      name: data.user.name,
      signedInToday: data.logs.some(l => l.login_time.slice(0, 10) === day),
      open: data.logs.some(l => !l.logout_time && l.login_time.slice(0, 10) === day),
    });
  }, [phase, data, remindersOn]);

  const toggleReminders = on => { setRemindersOn(on); setRemindersEnabled(on); };

  /* at IST midnight the server signs everyone out: refresh just after, so the screen shows it (and re-arm for the next night) */
  useEffect(() => {
    if (phase !== 'app') return undefined;
    const id = setTimeout(() => refresh(true), msToIstMidnight() + 4000);
    return () => clearTimeout(id);
  }, [phase, data, refresh]);

  /* refresh when the app returns to the foreground */
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(true); });
    return () => sub.remove();
  }, [refresh]);

  /* Android back: other tab -> Home; (sheets close themselves) */
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'app' && tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [phase, tab]);

  const d = useMemo(() => (data ? derive(data) : null), [data]);
  const thisEarn = ((data && data.earnings) || [])[0] || { month: istToday().slice(0, 7), bonus_total: 0, bonus_days: 0 };   // this month's earnings

  if (phase === 'boot') {
    return <View style={styles.center}><Backdrop /><ActivityIndicator size="large" color={C.moss} /></View>;
  }

  return (
    <View style={styles.root}>
      <Backdrop />
      {phase === 'gate' && (
        <Login initial={gateNote.mobile} error={gateNote.error} onSubmit={login}
          orgs={orgStep ? orgStep.orgs : null} onPick={pickOrg} onBack={() => setOrgStep(null)} />
      )}

      {phase === 'app' && data && d && (
        <>
          <View style={{ flex: 1 }}>
            {tab === 'home' && (
              <Home data={data} d={d} busy={busy} refreshing={refreshing} onRefresh={() => refresh(false)}
                onSignIn={signIn} onSignOut={() => setSheet('out')} onAccount={() => setSheet('user')} onSeeAll={() => setTab('logs')}
                onSeeBonus={() => { setEarnPick(0); setTab('earn'); }} onSeeMonths={() => setSheet('months')}
                onOpenMonth={i => { setEarnPick(i); setTab('earn'); }} />
            )}
            {tab === 'earn' && <Earning data={data} d={d} refreshing={refreshing} onRefresh={() => refresh(false)} pick={earnPick} onPick={setEarnPick} />}
            {tab === 'logs' && <Journal d={d} refreshing={refreshing} onRefresh={() => refresh(false)} />}
          </View>
          <Nav tab={tab} onChange={setTab} />

          <Sheet visible={sheet === 'out'} onClose={() => setSheet(null)}>
            <Text style={styles.sheetH}>Sign out now?</Text>
            <Text style={styles.sheetP}>{d.open ? `You signed in at ${d.open.login_time.slice(11, 16)}. This records your sign-out time.` : ''}</Text>
            <View style={styles.acts}>
              <Btn label="Not yet" ghost onPress={() => setSheet(null)} />
              <Btn label="Sign out" color={C.clay} onPress={confirmOut} />
            </View>
          </Sheet>

          <Sheet visible={sheet === 'months'} onClose={() => setSheet(null)}>
            <Text style={styles.sheetH}>Earning by month</Text>
            <Text style={styles.sheetP}>Tap a month to see every day.</Text>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {(data.earnings || []).map((m, i) => (
                <MonthRow key={m.month} m={m} current={i === 0} i={i}
                  onPress={() => { setSheet(null); setEarnPick(i); setTab('earn'); }} />
              ))}
            </ScrollView>
            <View style={[styles.acts, { marginTop: 12 }]}><Btn label="Close" ghost onPress={() => setSheet(null)} /></View>
          </Sheet>

          <Sheet visible={sheet === 'user'} onClose={() => setSheet(null)}>
            <View style={styles.who}>
              <View style={[styles.avatar, pebble(22, 1)]}><Text style={styles.avatarTxt}>{(data.user.name || '?').trim().charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.uName} numberOfLines={1}>{data.user.name}</Text>
                <Text style={styles.uMobile}>{data.user.mobile_no}</Text>
                {!!data.user.per_day && <Text style={styles.uMobile}>{money(data.user.per_day)} per day</Text>}
                {!!data.user.organisation && <Text style={styles.uMobile} numberOfLines={1}>{data.user.organisation}{data.user.address ? ` · ${data.user.address}` : ''}</Text>}
              </View>
            </View>
            <View style={[styles.bonusBox, pebble(26, 3)]}>
              <Text style={styles.bonusLbl}>Bonus earned in {monthFull(thisEarn.month).split(' ')[0]}</Text>
              <Text style={styles.bonusAmt}>{money(thisEarn.bonus_total)}</Text>
              <Text style={styles.bonusSub}>{thisEarn.bonus_days ? `${thisEarn.bonus_days} bonus day${thisEarn.bonus_days > 1 ? 's' : ''} worked this month` : 'No bonus days worked this month'}</Text>
            </View>
            <View style={styles.remRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.remTitle}>Sign-in and sign-out reminders</Text>
                <Text style={styles.remSub}>Every 10 min: 9:20–10:00 am and 9:30–10:00 pm</Text>
              </View>
              <Switch value={remindersOn} onValueChange={toggleReminders} trackColor={{ false: C.line, true: C.moss }} thumbColor={C.paper} />
            </View>
            <Text style={styles.ver}>{data.v ? `Server v${data.v}` : 'Server is an old version. Ask your admin to redeploy the backend.'}</Text>
            <View style={styles.acts}>
              <Btn label="Close" ghost onPress={() => setSheet(null)} />
              <Btn label="Log out" color={C.clay} onPress={logout} />
            </View>
          </Sheet>

          <Toast toast={toast} bottom={insets.bottom + NAV_HEIGHT + 28} />
        </>
      )}
      <StatusBar style="dark" />
    </View>
  );
}

function Btn({ label, onPress, ghost, color = C.forest }) {
  return (
    <Pressable onPress={onPress} android_ripple={{ color: 'rgba(255,255,255,.25)' }}
      style={[styles.btn, pebble(24, ghost ? 1 : 0), { backgroundColor: ghost ? C.line : color }]}>
      <Text style={[styles.btnTxt, { color: ghost ? C.ink : C.cream }]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [loaded] = useFonts({ Fraunces_600SemiBold, Fraunces_700Bold, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold });
  // check: reading the "intro seen" flag | intro: first install, three slides | flash: every other launch, 2 s | done
  const [stage, setStage] = useState('check');
  const [minTime, setMinTime] = useState(false);
  const finishIntro = useCallback(() => {
    AsyncStorage.setItem(INTRO_KEY, '1').catch(() => {});
    setStage('done');
  }, []);

  const flashDone = useCallback(() => setMinTime(true), []);

  useEffect(() => {
    AsyncStorage.getItem(INTRO_KEY).then(v => setStage(v ? 'flash' : 'intro'), () => setStage('flash'));
  }, []);

  // the flash screen's 2 s progress bar must finish, and the fonts must be ready, before the app shows
  useEffect(() => { if (stage === 'flash' && minTime && loaded) setStage('done'); }, [stage, minTime, loaded]);

  return (
    <SafeAreaProvider>
      {loaded && <Root />}
      {stage === 'intro' && loaded ? <Intro onDone={finishIntro} /> : stage !== 'done' && <Flash progress={stage === 'flash'} onFinish={flashDone} />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' },
  sheetH: { fontFamily: F.displayB, fontSize: 26, color: C.forest },
  sheetP: { fontFamily: F.body, fontSize: 15, color: C.muted, marginTop: 4, marginBottom: 20 },
  acts: { flexDirection: 'row', gap: 12, marginTop: 4 },
  btn: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btnTxt: { fontFamily: F.bodyB, fontSize: 16 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  avatar: { width: 56, height: 56, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontFamily: F.displayB, fontSize: 24, color: C.forest },
  uName: { fontFamily: F.displayB, fontSize: 22, color: C.forest },
  uMobile: { fontFamily: F.body, fontSize: 15, color: C.muted },
  remRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  remTitle: { fontFamily: F.bodyB, fontSize: 15, color: C.ink },
  remSub: { fontFamily: F.body, fontSize: 12, color: C.muted, marginTop: 1 },
  ver: { fontFamily: F.body, fontSize: 12, color: C.muted, marginBottom: 14, textAlign: 'center' },
  bonusBox: { backgroundColor: C.honeyBg, padding: 18, marginBottom: 20 },
  bonusLbl: { fontFamily: F.bodyM, fontSize: 14, color: C.honeyInk },
  bonusAmt: { fontFamily: F.displayB, fontSize: 36, lineHeight: 42, color: C.honeyInk },
  bonusSub: { fontFamily: F.body, fontSize: 13, color: C.honeyInk, opacity: 0.8 },
});
