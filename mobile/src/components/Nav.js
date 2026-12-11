import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { C, F, shadow } from '../theme';

export const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'earn', label: 'Earning', icon: 'wallet' },
  { key: 'logs', label: 'Journal', icon: 'history' },
];

// Floating pill. The active tab sits on a sage "pebble".
export default function Nav({ tab, onChange }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, shadow, { bottom: insets.bottom + 12 }]}>
      {TABS.map(t => {
        const on = tab === t.key;
        return (
          <Pressable key={t.key} style={styles.item} onPress={() => onChange(t.key)} android_ripple={{ color: C.sage, borderless: true, radius: 40 }}>
            <View style={[styles.pill, on && styles.pillOn]}>
              <Icon name={t.icon} size={22} color={on ? C.forest : C.muted} />
            </View>
            <Text style={[styles.lbl, { color: on ? C.forest : C.muted, fontFamily: on ? F.bodyB : F.bodyM }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const NAV_HEIGHT = 76;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 18, right: 18, height: NAV_HEIGHT, backgroundColor: C.paper, flexDirection: 'row',
    borderTopLeftRadius: 38, borderTopRightRadius: 22, borderBottomRightRadius: 38, borderBottomLeftRadius: 24,
    paddingHorizontal: 8, borderWidth: 1, borderColor: C.line,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pill: { width: 64, height: 34, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 17, borderTopRightRadius: 11, borderBottomRightRadius: 17, borderBottomLeftRadius: 9 },
  pillOn: { backgroundColor: C.sage },
  lbl: { fontSize: 12 },
});
