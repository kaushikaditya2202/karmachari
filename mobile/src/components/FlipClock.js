import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { F } from '../theme';

// One clock, always the same: the app's own deep greens with cream digits, so it sits naturally on the cream screen.
// Only the small accent (dot, title, rim) changes with what is going on.
const PANEL = '#233829', CARD = '#2F4A36', CARD_LOW = '#294230', INK = '#F4EEE0', HINGE = '#152019', PEG = '#4b6a52';
const ACCENT = { working: '#8BD08F', paused: '#E0A63A', idle: '#BFD1A2' };
const FLIP_MS = 460;

/* One flip card. When `digit` changes the old top half folds down, then the new bottom half folds into place. */
function FlipDigit({ digit, w, h }) {
  const [cur, setCur] = useState(digit);
  const [prev, setPrev] = useState(digit);
  const p = useRef(new Animated.Value(1)).current;   // 1 = at rest

  useEffect(() => {
    if (digit === cur) return undefined;
    setPrev(cur); setCur(digit);
    p.setValue(0);
    const run = Animated.timing(p, { toValue: 1, duration: FLIP_MS, easing: Easing.linear, useNativeDriver: true });
    run.start(({ finished }) => { if (finished) setPrev(digit); });
    return () => run.stop();
  }, [digit]);   // eslint-disable-line react-hooks/exhaustive-deps

  const half = h / 2, r = Math.round(w * 0.14);
  const topRot = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-90deg', '-90deg'] });
  const botRot = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['90deg', '90deg', '0deg'] });
  const topShow = p.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] });

  const Half = ({ d, top, style }) => (
    <View style={[{ width: w, height: half, overflow: 'hidden', backgroundColor: top ? CARD : CARD_LOW,
      borderTopLeftRadius: top ? r : 0, borderTopRightRadius: top ? r : 0, borderBottomLeftRadius: top ? 0 : r, borderBottomRightRadius: top ? 0 : r }, style]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: top ? 0 : -half, height: h, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={{ fontFamily: F.bodyB, fontSize: h * 0.74, lineHeight: h, color: INK, includeFontPadding: false }}>{d}</Text>
      </View>
    </View>
  );

  return (
    <View style={{ width: w, height: h }}>
      <Half d={cur} top style={{ position: 'absolute', top: 0 }} />
      <Half d={prev} top={false} style={{ position: 'absolute', top: half }} />
      <Animated.View style={{ position: 'absolute', top: 0, opacity: topShow, backfaceVisibility: 'hidden', transformOrigin: 'bottom', transform: [{ perspective: 500 }, { rotateX: topRot }] }}>
        <Half d={prev} top />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', top: half, backfaceVisibility: 'hidden', transformOrigin: 'top', transform: [{ perspective: 500 }, { rotateX: botRot }] }}>
        <Half d={cur} top={false} />
      </Animated.View>
      {/* hinge line across the middle, with a peg on each side like the reference */}
      <View pointerEvents="none" style={[styles.hinge, { top: half - 1 }]} />
      <View pointerEvents="none" style={[styles.peg, { top: half - 5, left: -2 }]} />
      <View pointerEvents="none" style={[styles.peg, { top: half - 5, right: -2 }]} />
    </View>
  );
}

/* Split-flap clock showing "HH:MM:SS".
   state: 'working' (signed in, live), 'paused' (signed out after working) or 'idle' (not signed in yet today).
   The header carries the state: a dot (pulsing while live), the title, and the date. A rim flashes when the state changes. */
export default function FlipClock({ text, state = 'idle', title, date, labels = ['HOURS', 'MINUTES', 'SECONDS'] }) {
  const { width } = useWindowDimensions();
  const accent = ACCENT[state];
  const panelW = Math.min(width - 40, 440);
  const pad = 16, gap = 4, groupGap = 14;
  const w = Math.floor((panelW - pad * 2 - groupGap * 2 - gap * 3) / 6);
  const h = Math.round(w * 1.55);
  const groups = text.split(':');

  const pulse = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const first = useRef(true);

  useEffect(() => {   // live dot breathes only while working
    pulse.setValue(1);
    if (state !== 'working') return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.25, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [state]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {   // sign in / sign out: the rim lights up once
    if (first.current) { first.current = false; return; }
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [state]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.panel, { width: panelW, paddingHorizontal: pad, borderColor: accent + '55' }]}>
      <Animated.View pointerEvents="none" style={[styles.rim, { borderColor: accent, opacity: flash }]} />
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Animated.View style={[styles.dot, { backgroundColor: accent, opacity: pulse }]} />
          <Text allowFontScaling={false} style={[styles.title, { color: accent }]} numberOfLines={1}>{title}</Text>
        </View>
        {!!date && <Text allowFontScaling={false} style={styles.date}>{date}</Text>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {groups.map((g, gi) => (
          <View key={gi} style={{ alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', gap }}>
              <FlipDigit digit={g[0]} w={w} h={h} />
              <FlipDigit digit={g[1]} w={w} h={h} />
            </View>
            <Text allowFontScaling={false} style={styles.label}>{labels[gi]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { alignSelf: 'center', backgroundColor: PANEL, borderRadius: 28, borderWidth: 1.5, paddingTop: 14, paddingBottom: 12, shadowColor: '#1b2b20', shadowOpacity: 0.28, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  rim: { ...StyleSheet.absoluteFillObject, borderRadius: 28, borderWidth: 3 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  title: { fontFamily: F.bodyB, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  date: { fontFamily: F.bodyM, fontSize: 12, color: '#C9D3BC' },
  label: { marginTop: 10, fontFamily: F.bodyM, fontSize: 11, letterSpacing: 1.2, color: '#C9D3BC' },
  hinge: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: HINGE },
  peg: { position: 'absolute', width: 5, height: 10, borderRadius: 2, backgroundColor: PEG },
});
