import { memo, useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';

// Smooth closed organic shape: radii vary around a circle, joined with Catmull-Rom curves.
// Same seed => same shape, so it never jumps between renders.
export function blobPath(seed = 1, points = 8, variance = 0.22, radius = 88) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = radius * (1 - variance / 2 + rnd() * variance);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const n = pts.length, f = v => v.toFixed(2);
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + 'Z';
}

function Blob({ size, color, seed = 1, opacity = 1, points = 8, variance = 0.22 }) {
  const d = useMemo(() => blobPath(seed, points, variance), [seed, points, variance]);
  return (
    <Svg width={size} height={size} viewBox="-100 -100 200 200">
      <Path d={d} fill={color} opacity={opacity} />
    </Svg>
  );
}
export default memo(Blob);
