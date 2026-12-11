import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Blob from './Blob';
import { C } from '../theme';

// Soft, faint blobs behind every screen so the cream paper never feels flat.
export default function Backdrop() {
  const { width } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', top: -width * 0.35, right: -width * 0.4 }}>
        <Blob size={width * 1.1} color={C.sage} seed={4} opacity={0.55} />
      </View>
      <View style={{ position: 'absolute', bottom: -width * 0.45, left: -width * 0.5 }}>
        <Blob size={width * 1.2} color={C.honeyBg} seed={9} opacity={0.5} />
      </View>
    </View>
  );
}
