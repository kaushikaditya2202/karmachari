import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Screen from '../components/Screen';
import { BonusRow, DayRow, EarnRow, Empty } from '../components/Rows';
import { C, F, pebble } from '../theme';
import { hmText, MIN_HOURS, money, monthFull, monthShort } from '../utils';

const Title = ({ children, sub }) => (
  <View style={{ marginBottom: 18, paddingHorizontal: 4 }}>
    <Text style={styles.title}>{children}</Text>
    {!!sub && <Text style={styles.sub}>{sub}</Text>}
  </View>
);

export function Earning({ data, d, refreshing, onRefresh, pick, onPick }) {
  const months = data.earnings || [];
  const m = months[Math.min(pick, Math.max(months.length - 1, 0))];
  const { per_day: perDay = 0 } = data.user;
  const allAdvance = months.reduce((t, x) => t + x.advance_total, 0);   // advance taken across all the months shown

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <Title sub={`${money(perDay)} for each day worked`}>Earning</Title>

      {months.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {months.map((x, i) => (
            <Pressable key={x.month} onPress={() => onPick(i)} style={[styles.chip, i === pick && styles.chipOn]}>
              <Text style={[styles.chipTxt, i === pick && { color: C.cream }]}>{monthShort(x.month)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {m && (
        <>
          <View style={[styles.total, pebble(30, 1)]}>
            <Text style={styles.totalLbl}>{pick === 0 ? `Earned so far in ${monthFull(m.month).split(' ')[0]}` : `Earned in ${monthFull(m.month)}`}</Text>
            <Text style={styles.totalAmt}>{money(m.total)}</Text>
            <Text style={styles.totalSub}>{money(m.base_total)} pay{m.bonus_total ? ` + ${money(m.bonus_total)} bonus` : ''}</Text>
            <View style={styles.stats}>
              <Text style={styles.stat}>{m.days_worked} day{m.days_worked === 1 ? '' : 's'} worked</Text>
            </View>
            {m.advance_total !== 0 && (
              <View style={styles.advBox}>
                <View style={styles.advRow}>
                  <Text style={styles.advLbl}>Advance taken</Text>
                  <Text style={[styles.advAmt, { color: C.clay }]}>−{money(m.advance_total)}</Text>
                </View>
                <View style={styles.advRow}>
                  <Text style={[styles.advLbl, { fontFamily: F.bodyB }]}>Balance after advance</Text>
                  <Text style={[styles.advAmt, m.balance < 0 && { color: C.clay }]}>{money(m.balance)}</Text>
                </View>
              </View>
            )}
            {allAdvance !== m.advance_total && allAdvance !== 0 && (
              <Text style={styles.advAll}>Advance taken in all months: {money(allAdvance)}</Text>
            )}
          </View>

          {m.days.length
            ? [...m.days].reverse().map((day, i) => <EarnRow key={day.date} day={day} i={i} />)
            : <Empty text="Nothing earned yet this month. Sign in to start." />}

          {m.days.length > 0 && (
            <View style={[styles.grand, pebble(24, 3)]}>
              <View style={styles.grandLine}>
                <Text style={styles.grandLbl}>Total for {monthFull(m.month)}</Text>
                <Text style={styles.grandAmt}>{money(m.total)}</Text>
              </View>
              {m.advance_total !== 0 && (
                <>
                  <View style={styles.grandLine}>
                    <Text style={styles.grandSmall}>Advance taken</Text>
                    <Text style={[styles.grandSmall, { color: '#F4B8A4' }]}>−{money(m.advance_total)}</Text>
                  </View>
                  <View style={styles.grandLine}>
                    <Text style={styles.grandLbl}>Balance</Text>
                    <Text style={styles.grandAmt}>{money(m.balance)}</Text>
                  </View>
                </>
              )}
            </View>
          )}
        </>
      )}

      {d.upcomingAll.length > 0 && (
        <>
          <Text style={styles.sec}>Upcoming bonus days</Text>
          {d.upcomingAll.map((b, i) => <BonusRow key={b.bonus_date} bonus={b} worked={false} today={data.today} i={i} />)}
        </>
      )}
    </Screen>
  );
}

export function Journal({ d, refreshing, onRefresh }) {
  const [pick, setPick] = useState(0);
  const m = d.months[Math.min(pick, d.months.length - 1)];
  const n = m.days.length;
  const shortDays = m.days.filter(x => x.short).length;

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <Title sub="Each day you worked, one month at a time">My journal</Title>

      {d.months.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {d.months.map((x, i) => (
            <Pressable key={x.month} onPress={() => setPick(i)} style={[styles.chip, i === pick && styles.chipOn]}>
              <Text style={[styles.chipTxt, i === pick && { color: C.cream }]}>{monthShort(x.month)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={[styles.journalTotal, pebble(30, 1)]}>
        <Text style={styles.journalLbl}>{monthFull(m.month)}</Text>
        <Text style={styles.journalBig}>{hmText(m.hours)}</Text>
        <Text style={styles.journalSub}>
          {n} day{n === 1 ? '' : 's'} worked{n ? ` · about ${hmText(m.hours / n)} a day` : ''}
        </Text>
      </View>

      {shortDays > 0 && (
        <View style={styles.legend}>
          <View style={styles.legendDot} />
          <Text style={styles.legendTxt}>{shortDays} day{shortDays === 1 ? '' : 's'} under {MIN_HOURS} hours</Text>
        </View>
      )}

      {n
        ? m.days.map((day, i) => <DayRow key={day.date} day={day} i={i} />)
        : <Empty text={pick === 0 ? 'No sign-ins yet this month. Tap Sign in to start.' : 'No sign-ins in this month.'} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: F.displayB, fontSize: 34, lineHeight: 40, color: C.forest },
  sub: { fontFamily: F.body, fontSize: 15, color: C.muted, marginTop: 2 },
  total: { backgroundColor: C.honeyBg, padding: 20, marginBottom: 20 },
  totalLbl: { fontFamily: F.bodyM, color: C.honeyInk, fontSize: 14 },
  totalAmt: { fontFamily: F.displayB, fontSize: 40, lineHeight: 46, color: C.honeyInk },
  totalSub: { fontFamily: F.body, color: C.honeyInk, fontSize: 13, opacity: 0.8 },
  journalTotal: { backgroundColor: C.sage, padding: 20, marginBottom: 18 },
  journalLbl: { fontFamily: F.bodyM, color: C.forest, fontSize: 14 },
  journalBig: { fontFamily: F.displayB, fontSize: 40, lineHeight: 46, color: C.forest },
  journalSub: { fontFamily: F.body, color: C.moss, fontSize: 14, marginTop: 2 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, paddingHorizontal: 4 },
  legendDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.lowBg, borderWidth: 1.5, borderColor: '#E7A9A0' },
  legendTxt: { fontFamily: F.bodyM, fontSize: 13, color: C.muted },
  stats: { marginTop: 10, gap: 2 },
  stat: { fontFamily: F.bodyM, color: C.honeyInk, fontSize: 13 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: C.line },
  chipOn: { backgroundColor: C.forest },
  chipTxt: { fontFamily: F.bodyB, fontSize: 14, color: C.forest },
  grand: { backgroundColor: C.forest, paddingVertical: 16, paddingHorizontal: 20, marginTop: 4, gap: 6 },
  grandLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grandSmall: { fontFamily: F.bodyM, fontSize: 14, color: C.sage },
  advBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(122,84,16,.25)', gap: 4 },
  advRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  advLbl: { fontFamily: F.bodyM, fontSize: 14, color: C.honeyInk },
  advAmt: { fontFamily: F.displayB, fontSize: 18, color: C.honeyInk },
  advAll: { fontFamily: F.body, fontSize: 12, color: C.honeyInk, opacity: 0.85, marginTop: 8 },
  grandLbl: { fontFamily: F.bodyB, fontSize: 15, color: C.cream },
  grandAmt: { fontFamily: F.displayB, fontSize: 26, color: C.cream },
  sec: { fontFamily: F.displayB, fontSize: 22, color: C.forest, marginTop: 26, marginBottom: 12, paddingHorizontal: 4 },
});
