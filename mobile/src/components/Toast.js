import { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { C, F, pebble } from '../theme';

// `toast` = { id, msg, bad } — a new id replays the animation even for the same message.
export default function Toast({ toast, bottom }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    t.setValue(0);
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2600),
      Animated.timing(t, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [toast?.id]);

  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.box, pebble(18, 1), { bottom, backgroundColor: toast.bad ? C.clay : C.forest, opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}
    >
      <Text style={styles.txt}>{toast.msg}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 20, right: 20, paddingVertical: 14, paddingHorizontal: 20, elevation: 8 },
  txt: { color: '#fff', fontFamily: F.bodyM, fontSize: 15, textAlign: 'center' },
});
