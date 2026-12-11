import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Icon from './Icon';
import { C, F, pebble, shadow } from '../theme';
import { dateParts, fmtDate, hm, hmText, money, monthFull, monthShort } from '../utils';

const Date_ = ({ d, bonus, i }) => {
  const p = dateParts(d);
  return (
    <View style={[styles.badge, pebble(16, i), { backgroundColor: bonus ? C.honeyBg : C.sage }]}>
      <Text style={[styles.badgeDay, { color: bonus ? C.honeyInk : C.forest }]}>{p.day}</Text>
      <Text style={[styles.badgeMon, { color: bonus ? C.honeyInk : C.forest }]}>{p.mon}</Text>
    </View>
  );
};

// One day in the journal: when the person first signed in, when they last signed out, and the hours worked in total.
// The small down arrow opens every sign-in and sign-out of that day.
export function DayRow({ day, i = 0 }) {
  const [open, setOpen] = useState(false);
  const n = day.sessions.length;
  const sub = [fmtDate(day.date)];
  if (day.bonus) sub.unshift('Bonus day' + (day.bonus.bonus_amount ? ' +' + money(day.bonus.bonus_amount) : ''));
  return (
    <View style={[styles.dayCard, pebble(22, i), shadow, day.short && styles.dayShort]}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityLabel={`Show ${n} sign-in slot${n === 1 ? '' : 's'}`} android_ripple={{ color: C.sage }}
        style={styles.dayTop}>
        <Date_ d={day.date} bonus={!!day.bonus} i={i + 1} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.t1}>{day.first} → {day.last || 'now'}</Text>
            {day.open && <View style={styles.live}><Text style={styles.liveTxt}>Active</Text></View>}
          </View>
          <Text style={styles.t2} numberOfLines={2}>{sub.join(' · ')}{day.auto ? ' · signed out at midnight' : ''}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 5 }}>
          <Text style={styles.hrs}>{hmText(day.hours)}</Text>
          <View style={styles.slotBtn}>
            <View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={18} color={C.forest} /></View>
          </View>
        </View>
      </Pressable>
      {open && (
        <View style={styles.slots}>
          {day.sessions.map((s, k) => (
            <View key={s.in} style={[styles.slot, k > 0 && styles.slotLine]}>
              <View style={styles.slotNo}><Text style={styles.slotNoTxt}>{k + 1}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.slotTimes}>{hm(s.in)} → {s.open ? 'still signed in' : hm(s.out)}</Text>
                <Text style={styles.slotMeta}>
                  {s.mode ? (s.mode === 'remote' ? 'Remote' : 'Site') : 'Signed in'}{s.auto ? ' · signed out at midnight' : ''}
                </Text>
              </View>
              <Text style={styles.slotHrs}>{hmText(s.hours)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function BonusRow({ bonus, worked, today, i = 0 }) {
  const status = worked ? 'Earned' : bonus.bonus_date < today ? 'Missed' : 'Upcoming';
  const color = worked ? C.green : bonus.bonus_date < today ? C.clay : C.honeyInk;
  const tagBg = worked ? C.greenBg : bonus.bonus_date < today ? C.clayBg : C.honeyBg;
  return (
    <View style={[styles.row, pebble(22, i), shadow]}>
      <Date_ d={bonus.bonus_date} bonus i={i + 1} />
      <View style={{ flex: 1 }}>
        <Text style={styles.t1}>{fmtDate(bonus.bonus_date)}</Text>
        {bonus.bonus_date === today && <Text style={styles.t2}>Today</Text>}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {!!bonus.bonus_amount && <Text style={[styles.hrs, { color }]}>+{money(bonus.bonus_amount)}</Text>}
        <View style={[styles.tag, { backgroundColor: tagBg }]}><Text style={[styles.tagTxt, { color }]}>{status}</Text></View>
      </View>
    </View>
  );
}

const EARN = {
  worked:       { label: 'Worked',         color: C.forest,   bg: C.sage },
  bonus:        { label: 'Bonus day',      color: C.honeyInk, bg: C.honeyBg },
  advance:      { label: 'Advance',        color: C.clay,     bg: C.clayBg },   // a day with an advance but no sign-in
};

// One day of earnings: what kind of day it was, and what it paid (a bonus day shows per-day + bonus).
export function EarnRow({ day, i = 0 }) {
  const k = EARN[day.type] || EARN.worked;
  return (
    <View style={[styles.row, pebble(22, i), shadow]}>
      <View style={[styles.badge, pebble(16, i + 1), { backgroundColor: k.bg }]}>
        <Text style={[styles.badgeDay, { color: k.color }]}>{dateParts(day.date).day}</Text>
        <Text style={[styles.badgeMon, { color: k.color }]}>{dateParts(day.date).mon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.t1}>{fmtDate(day.date)}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
          <View style={[styles.tag, { backgroundColor: k.bg }]}><Text style={[styles.tagTxt, { color: k.color }]}>{k.label}</Text></View>
          {day.hours > 0 && <Text style={styles.t2}>{day.hours.toFixed(1)} h</Text>}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {day.type === 'advance'
          ? <Text style={[styles.hrs, { color: C.clay }]}>−{money(day.advance)}</Text>
          : <Text style={styles.hrs}>+{money(day.amount)}</Text>}
        {day.bonus > 0 && <Text style={styles.hrsLbl}>{money(day.base)} + {money(day.bonus)} bonus</Text>}
        {day.advance > 0 && day.type !== 'advance' && <Text style={[styles.hrsLbl, { color: C.clay }]}>Advance −{money(day.advance)}</Text>}
      </View>
    </View>
  );
}

// One month's earning, for the "salary by month" lists.
export function MonthRow({ m, current, onPress, i = 0 }) {
  const parts = [`${m.days_worked} day${m.days_worked === 1 ? '' : 's'} worked`];
  return (
    <Pressable onPress={onPress} android_ripple={{ color: C.sage }} style={[styles.row, pebble(22, i), shadow]}>
      <View style={[styles.badge, pebble(16, i + 1), { backgroundColor: current ? C.honeyBg : C.sage }]}>
        <Text style={[styles.badgeDay, { color: current ? C.honeyInk : C.forest, fontSize: 18, lineHeight: 21 }]}>{monthShort(m.month).split(' ')[0]}</Text>
        <Text style={[styles.badgeMon, { color: current ? C.honeyInk : C.forest }]}>{m.month.slice(0, 4)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.t1}>{monthFull(m.month).split(' ')[0]}{current ? ' · so far' : ''}</Text>
        <Text style={styles.t2} numberOfLines={2}>{parts.join(' · ')}{m.bonus_total ? ` · ${money(m.bonus_total)} bonus` : ''}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.hrs}>{money(m.total)}</Text>
        {m.advance_total !== 0 && <Text style={[styles.hrsLbl, { color: C.clay }]}>Advance −{money(m.advance_total)}</Text>}
        {m.advance_total !== 0 && <Text style={styles.hrsLbl}>Balance {money(m.balance)}</Text>}
      </View>
    </Pressable>
  );
}

export function Empty({ text }) {
  return (
    <View style={[styles.empty, pebble(30, 2)]}>
      <Text style={styles.emptyTxt}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.paper, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  badge: { width: 54, height: 58, alignItems: 'center', justifyContent: 'center' },
  badgeDay: { fontFamily: F.displayB, fontSize: 21, lineHeight: 24 },
  badgeMon: { fontFamily: F.bodyB, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6 },
  t1: { fontFamily: F.bodyB, fontSize: 16, color: C.ink },
  t2: { fontFamily: F.body, fontSize: 13, color: C.muted, marginTop: 1 },
  hrs: { fontFamily: F.displayB, fontSize: 18, color: C.ink },
  hrsLbl: { fontFamily: F.bodyM, fontSize: 11, color: C.muted },
  dayCard: { backgroundColor: C.paper, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  dayShort: { backgroundColor: C.lowBg, borderColor: C.lowLine },
  dayTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  slotBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.sage, borderRadius: 11, width: 32, height: 22 },
  slots: { marginTop: 10, paddingTop: 4, borderTopWidth: 1, borderTopColor: C.line },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  slotLine: { borderTopWidth: 1, borderTopColor: C.line },
  slotNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' },
  slotNoTxt: { fontFamily: F.bodyB, fontSize: 12, color: C.forest },
  slotTimes: { fontFamily: F.bodyB, fontSize: 15, color: C.ink },
  slotMeta: { fontFamily: F.body, fontSize: 12, color: C.muted, marginTop: 1 },
  slotHrs: { fontFamily: F.bodyB, fontSize: 14, color: C.forest },
  tag: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 2 },
  tagTxt: { fontFamily: F.bodyB, fontSize: 11 },
  live: { backgroundColor: C.greenBg, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 },
  liveTxt: { fontFamily: F.bodyB, fontSize: 11, color: C.green },
  empty: { backgroundColor: C.paper, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: C.line, borderStyle: 'dashed' },
  emptyTxt: { fontFamily: F.bodyM, color: C.muted, textAlign: 'center', fontSize: 15 },
});
