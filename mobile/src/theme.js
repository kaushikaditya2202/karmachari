// "Garden journal" — warm paper, moss greens, honey and clay accents, pebble-shaped corners.
export const C = {
  cream: '#F4EEE0',
  paper: '#FBF8F0',
  ink: '#2B3A2E',
  muted: '#7B8070',
  line: '#E8E0CC',
  moss: '#5B7A44',
  forest: '#2F4A36',
  sage: '#DDE6C9',
  sageDeep: '#BFD1A2',
  clay: '#C4694A',
  clayBg: '#F5DCCF',
  honey: '#E0A63A',
  honeyBg: '#F8E8C0',
  honeyInk: '#7A5410',
  green: '#3E7D4F',
  greenBg: '#DCEBD3',
  lowBg: '#FBEBE8',    // a finished day under 10 hours: a very light red
  lowLine: '#F1D5D0',
};

export const F = {
  display: 'Fraunces_600SemiBold',
  displayB: 'Fraunces_700Bold',
  body: 'Nunito_400Regular',
  bodyM: 'Nunito_600SemiBold',
  bodyB: 'Nunito_700Bold',
};

// Uneven "pebble" corners. Pass a size and a variant 0-3 so neighbouring cards differ.
export const pebble = (r = 26, v = 0) => {
  const big = r, small = Math.round(r * 0.42), mid = Math.round(r * 0.7);
  const sets = [
    [big, small, big, mid],
    [small, big, mid, big],
    [mid, big, small, big],
    [big, mid, big, small],
  ];
  const [tl, tr, br, bl] = sets[v % 4];
  return { borderTopLeftRadius: tl, borderTopRightRadius: tr, borderBottomRightRadius: br, borderBottomLeftRadius: bl };
};

export const shadow = {
  shadowColor: '#3a4a2c',
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};
