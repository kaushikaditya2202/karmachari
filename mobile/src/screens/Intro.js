import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { F } from '../theme';

// The artwork already carries the title and subtitle, so each slide is just the image.
const SLIDES = [
  require('../../assets/flash_1.jpeg'),
  require('../../assets/flash_2.jpeg'),
  require('../../assets/flash_3.jpeg'),
];
const LAUNCH = require('../../assets/flash_launch.jpeg');   // flash_1 with its page dots painted out
export const FLASH_BG = '#EBDFCA';   // edge colour of the artwork, so any letterboxing is invisible
export const FLASH_MS = 2000;
const AUTO_MS = 5000;
const TEAL = '#12414A';
const ART_W = 892, ART_H = 1600;     // artwork size in px; the page dots sit at these heights
const LAUNCH_DOTS_Y = 1494, LAST_DOTS_Y = 1488;

// The artwork is shown whole ("contain"), so work out where it lands on this screen.
function useArt() {
  const { width, height } = useWindowDimensions();
  const s = Math.min(width / ART_W, height / ART_H);
  const w = ART_W * s, h = ART_H * s;
  return { width, height, w, h, left: (width - w) / 2, top: (height - h) / 2 };
}

const Slide = ({ source, width, height }) => (
  <View style={{ width, height, backgroundColor: FLASH_BG }}>
    <Image source={source} style={{ width, height }} resizeMode="contain" />
  </View>
);

/* Shown on every launch. Once `progress` is on, a bar fills 0 -> 100 % in 2 s where the page dots were, then onFinish. */
export function Flash({ progress = false, onFinish }) {
  const art = useArt();
  const fill = useRef(new Animated.Value(0)).current;
  const barW = art.w * 0.5;

  useEffect(() => {
    if (!progress) return undefined;
    const run = Animated.timing(fill, { toValue: 1, duration: FLASH_MS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => { if (finished && onFinish) onFinish(); });
    return () => run.stop();
  }, [progress]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.fill}>
      <Slide source={LAUNCH} width={art.width} height={art.height} />
      {progress && (
        <View style={[styles.track, { width: barW, left: (art.width - barW) / 2, top: art.top + (LAUNCH_DOTS_Y / ART_H) * art.h - 3 }]}>
          <Animated.View style={[styles.bar, { width: fill.interpolate({ inputRange: [0, 1], outputRange: [0, barW] }) }]} />
        </View>
      )}
    </View>
  );
}

/* First install only: three slides, swipe or wait 5 s for the next one. After the last, onDone. */
export function Intro({ onDone }) {
  const art = useArt();
  const { width, height } = art;
  const list = useRef(null);
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const last = index === SLIDES.length - 1;

  useEffect(() => {
    if (dragging) return undefined;
    const t = setTimeout(() => {
      if (last) onDone();
      else { list.current?.scrollToIndex({ index: index + 1, animated: true }); setIndex(index + 1); }
    }, AUTO_MS);
    return () => clearTimeout(t);
  }, [index, dragging, last, onDone]);

  const settle = e => {
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))));
    setDragging(false);
  };

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list} data={SLIDES} keyExtractor={(_, i) => String(i)}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false} bounces={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => <Slide source={item} width={width} height={height} />}
        onScrollBeginDrag={() => setDragging(true)}
        onScrollEndDrag={settle}
        onMomentumScrollEnd={settle}
      />
      {/* on the last slide "Get started" sits right where the page dots are, covering them */}
      {last && (
        <Pressable onPress={onDone} hitSlop={8} android_ripple={{ color: 'rgba(255,255,255,.25)' }}
          style={[styles.go, { left: (width - GO_W) / 2, top: art.top + (LAST_DOTS_Y / ART_H) * art.h - GO_H / 2 }]}>
          <Text style={styles.goTxt}>Get started</Text>
        </Pressable>
      )}
    </View>
  );
}

const GO_W = 190, GO_H = 48;
const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: FLASH_BG, zIndex: 10, elevation: 10 },
  track: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: 'rgba(18,65,74,.16)', overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3, backgroundColor: TEAL },
  go: { position: 'absolute', width: GO_W, height: GO_H, borderRadius: GO_H / 2, backgroundColor: TEAL, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  goTxt: { fontFamily: F.bodyB, fontSize: 16, color: '#fff' },
});
