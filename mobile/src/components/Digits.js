import { View, Text } from 'react-native';
import { F } from '../theme';

// Each character gets a fixed-width box so the timer never wobbles as digits change.
export default function Digits({ text, size, color }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      {text.split('').map((ch, i) => {
        const colon = ch === ':';
        return (
          <View key={i} style={{ width: size * (colon ? 0.3 : 0.58), alignItems: 'center' }}>
            <Text allowFontScaling={false} style={{ fontFamily: F.displayB, fontSize: size, lineHeight: size * 1.15, color, includeFontPadding: false, marginTop: colon ? -size * 0.08 : 0 }}>
              {ch}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
