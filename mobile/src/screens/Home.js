import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import FlipClock from '../components/FlipClock';
import Icon from '../components/Icon';
import Screen from '../components/Screen';
import { BonusRow, DayRow, Empty, MonthRow } from '../components/Rows';
import { C, F, pebble, shadow } from '../theme';
import { clockNow, greeting, hm, hmsText, istToday, shortDateNow, money, monthShort, workedTodaySecs } from '../utils';

/* Flip clock. Signed in: today's worked time, counting up. Signed out after working: that total, held still until the
   next sign-in. Not signed in at all today: the current time. */
function TodayClock({ logs, today, working }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const day = istToday();   // the phone's own IST date, so the clock turns over at midnight by itself
  const secs = workedTodaySecs(logs, day, now);
  const started = working || logs.some(l => l.login_time.slice(0, 10) === day) || secs > 0;
  const text = started ? hmsText(secs) : clockNow();
  const state = working ? 'working' : started ? 'paused' : 'idle';
  const title = working ? 'Working time' : started ? 'Worked today · paused' : 'Time now';

  return (
    <View style={{ marginVertical: 14 }}>
      <FlipClock text={text} state={state} title={title} date={shortDateNow()} />
    </View>
  );
}

export default function Home({ data, d, busy, refreshing, onRefresh, onSignIn, onSignOut, onAccount, onSeeAll, onSeeBonus, onSeeMonths, onOpenMonth }) {
  const { user, today } = data;
  const bonusToday = d.bonusMap[today];
  const working = !!d.open;
  const earnings = data.earnings || [];
  const thisMonth = earnings[0];
  const lastMonth = earnings[1];
  const allAdvance = earnings.reduce((t, x) => t + x.advance_total, 0);   // advance taken across all the months   // this month's earnings so far: per day + bonus

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greet}>{greeting()},</Text>
          <Text style={styles.name} numberOfLines={1}>{user.name}</Text>
          {!!user.organisation && <Text style={styles.org} numberOfLines={1}>{user.organisation}</Text>}
        </View>
        <Pressable onPress={onAccount} style={[styles.avatar, pebble(22, 1)]} android_ripple={{ color: C.sageDeep }}>
          <Text style={styles.avatarTxt}>{(user.name || '?').trim().charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>

      <TodayClock logs={data.logs} today={today} working={working} />

      <View style={styles.statusRow}>
        <View style={[styles.chip, { backgroundColor: working ? C.greenBg : C.line }]}>
          <View style={[styles.dot, { backgroundColor: working ? C.green : C.muted }]} />
          <Text style={[styles.chipTxt, { color: working ? C.green : C.muted }]}>{working ? `Signed in since ${hm(d.open.login_time)}${d.open.login_mode ? ' · ' + (d.open.login_mode === 'remote' ? 'Remote' : 'Site') : ''}` : 'Signed out'}</Text>
        </View>
      </View>

      {bonusToday && (
        <View style={[styles.bonusBar, pebble(20, 3)]}>
          <Icon name="star" size={20} color={C.honeyInk} />
          <Text style={styles.bonusTxt}>Bonus day{bonusToday.bonus_amount ? ` · earn +${money(bonusToday.bonus_amount)}` : ''}</Text>
        </View>
      )}

      <Pressable
        onPress={working ? onSignOut : onSignIn} disabled={busy}
        android_ripple={{ color: 'rgba(255,255,255,.28)' }}
        style={({ pressed }) => [styles.punch, pebble(34, working ? 1 : 0), shadow, { backgroundColor: working ? C.clay : C.forest, opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        {busy ? <ActivityIndicator color={C.cream} /> : (
          <>
            <Icon name={working ? 'logout' : 'login'} size={26} color={C.cream} />
            <Text style={styles.punchTxt}>{working ? 'Sign out' : 'Sign in'}</Text>
          </>
        )}
      </Pressable>

      <View style={[styles.payCard, pebble(30, 2), shadow]}>
        <View style={[styles.payIco, pebble(18, 1)]}><Icon name="wallet" size={26} color={C.forest} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.payLbl}>Your earning so far</Text>
          <Text style={styles.payAmt}>{money(thisMonth ? thisMonth.total : user.payment)}</Text>
          {!!thisMonth && (
            <Text style={styles.payExtra}>
              {money(thisMonth.base_total)} pay{thisMonth.bonus_total > 0 ? ` + ${money(thisMonth.bonus_total)} bonus` : ''} · {monthShort(thisMonth.month)}
            </Text>
          )}
          {!!thisMonth && thisMonth.advance_total !== 0 && (
            <>
              <Text style={[styles.payExtra, { color: C.clay, fontFamily: F.bodyB }]}>Advance taken −{money(thisMonth.advance_total)}</Text>
              <Text style={[styles.payExtra, { color: thisMonth.balance < 0 ? C.clay : C.forest, fontFamily: F.bodyB }]}>Balance {money(thisMonth.balance)}</Text>
            </>
          )}
          {allAdvance !== 0 && (!thisMonth || allAdvance !== thisMonth.advance_total) && (
            <Text style={styles.payExtra}>Advance taken in all months: {money(allAdvance)}</Text>
          )}
        </View>
      </View>

      <View style={styles.stats}>
        <View style={[styles.stat, pebble(26, 0), shadow, { backgroundColor: C.sage }]}>
          <Text style={styles.statN}>{d.currentMonth.days.length}</Text>
          <Text style={styles.statL}>Days this month</Text>
        </View>
        <View style={[styles.stat, pebble(26, 3), shadow, { backgroundColor: C.honeyBg }]}>
          <Text style={[styles.statN, { color: C.honeyInk }]}>{d.currentMonth.hours.toFixed(1)}</Text>
          <Text style={[styles.statL, { color: C.honeyInk }]}>Hours this month</Text>
        </View>
      </View>

      {d.upcomingBonus.length > 0 && (
        <>
          <View style={styles.secHead}>
            <Text style={styles.sec}>Upcoming bonus days</Text>
            {d.upcomingAll.length > 3 && <Pressable onPress={onSeeBonus} hitSlop={10}><Text style={styles.link}>See all</Text></Pressable>}
          </View>
          {d.upcomingBonus.map((b, i) => <BonusRow key={b.bonus_date} bonus={b} worked={false} today={today} i={i} />)}
        </>
      )}

      {lastMonth && (
        <>
          <View style={styles.secHead}>
            <Text style={styles.sec}>Last month's earning</Text>
            {earnings.length > 2 && <Pressable onPress={onSeeMonths} hitSlop={10}><Text style={styles.link}>See all</Text></Pressable>}
          </View>
          <MonthRow m={lastMonth} onPress={() => onOpenMonth(1)} />
        </>
      )}

      <View style={styles.secHead}>
        <Text style={styles.sec}>Recent days</Text>
        {d.days.length > 3 && <Pressable onPress={onSeeAll} hitSlop={10}><Text style={styles.link}>See all</Text></Pressable>}
      </View>
      {d.days.length
        ? d.days.slice(0, 3).map((day, i) => <DayRow key={day.date} day={day} i={i} />)
        : <Empty text="No sign-ins yet. Tap Sign in to plant your first day." />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  greet: { fontFamily: F.bodyM, fontSize: 15, color: C.muted },
  org: { fontFamily: F.bodyB, fontSize: 14, color: C.moss, marginTop: 1 },
  name: { fontFamily: F.displayB, fontSize: 30, lineHeight: 36, color: C.forest },
  avatar: { width: 52, height: 52, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarTxt: { fontFamily: F.displayB, fontSize: 22, color: C.forest },
  statusRow: { alignItems: 'center', marginTop: 4, marginBottom: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 16, borderRadius: 20 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipTxt: { fontFamily: F.bodyB, fontSize: 14 },
  bonusBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.honeyBg, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14 },
  bonusTxt: { fontFamily: F.bodyB, color: C.honeyInk, fontSize: 15 },
  punch: { height: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, overflow: 'hidden' },
  punchTxt: { fontFamily: F.displayB, fontSize: 22, color: C.cream },
  payCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.paper, padding: 18, marginTop: 18, borderWidth: 1, borderColor: C.line },
  payIco: { width: 56, height: 56, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' },
  payLbl: { fontFamily: F.bodyM, fontSize: 14, color: C.muted },
  payAmt: { fontFamily: F.displayB, fontSize: 32, lineHeight: 38, color: C.ink },
  payExtra: { fontFamily: F.body, fontSize: 13, color: C.muted, marginTop: 1 },
  stats: { flexDirection: 'row', gap: 14, marginTop: 14 },
  stat: { flex: 1, padding: 18 },
  statN: { fontFamily: F.displayB, fontSize: 32, lineHeight: 38, color: C.forest },
  statL: { fontFamily: F.bodyM, fontSize: 14, color: C.moss },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 26, marginBottom: 12, paddingHorizontal: 4 },
  sec: { fontFamily: F.displayB, fontSize: 22, color: C.forest },
  link: { fontFamily: F.bodyB, color: C.moss, fontSize: 15 },
});
