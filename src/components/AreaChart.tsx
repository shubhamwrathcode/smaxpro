import { useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { formatMoney, type Money } from '../lib/money';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { AppText } from './ui/AppText';

type Point = { date: string; value: Money };

const AXIS = 14;

export function AreaChart({ points, label, height = 248 }: { points: Point[]; label: string; height?: number }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const [layoutW, setLayoutW] = useState(0);

  const geo = useMemo(() => {
    if (layoutW <= 0) return null;
    const vals = points.map(point => Number(point.value.amount));
    const rawMax = Math.max(1, ...vals);
    const step = niceStep(rawMax / 3);
    const max = Math.ceil(rawMax / step) * step;
    const ticks = [0, 1, 2, 3].map(k => (max / 3) * k);
    const longest = Math.max(...ticks.map(tick => `$${Math.round(tick)}`.length));
    const pad = {
      top: 20,
      right: 8,
      bottom: 34,
      left: Math.max(42, Math.ceil(longest * AXIS * 0.62) + 14),
    };
    const iw = layoutW - pad.left - pad.right;
    const ih = height - pad.top - pad.bottom;
    const x = (i: number) => pad.left + (points.length <= 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = (v: number) => pad.top + ih - (v / max) * ih;
    const coords = vals.map((v, i) => [x(i), y(v)] as [number, number]);
    const line = smooth(coords);
    const area = `${line} L ${x(points.length - 1)} ${pad.top + ih} L ${x(0)} ${pad.top + ih} Z`;
    return { coords, line, area, ticks, y, ih, pad };
  }, [points, height, layoutW]);

  if (!points.length) return null;
  const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const mark = geo && hover !== null ? geo.coords[hover] : null;

  function pick(locationX: number) {
    if (!geo) return;
    let best = 0;
    geo.coords.forEach(([cx], i) => {
      if (Math.abs(cx - locationX) < Math.abs(geo.coords[best][0] - locationX)) best = i;
    });
    setHover(best);
  }

  return (
    <View accessibilityLabel={label} onLayout={event => setLayoutW(event.nativeEvent.layout.width)}>
      {geo && (
        <Pressable onPress={event => pick(event.nativeEvent.locationX)}>
          <Svg width={layoutW} height={height}>
            <Defs>
              <LinearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#4aa8f0" stopOpacity="0.28" />
                <Stop offset="1" stopColor="#73C9FF" stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id={`line-${id}`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#102244" />
                <Stop offset="1" stopColor="#1854C7" />
              </LinearGradient>
            </Defs>
            {geo.ticks.map(tick => (
              <SvgText
                key={`t-${tick}`}
                x={geo.pad.left - 8}
                y={geo.y(tick)}
                textAnchor="end"
                alignmentBaseline="middle"
                fontSize={AXIS}
                fill={colors.subtle}
                fontFamily={fonts.regular}>
                ${Math.round(tick)}
              </SvgText>
            ))}
            {geo.ticks.map(tick => (
              <Line key={`l-${tick}`} x1={geo.pad.left} x2={layoutW - geo.pad.right} y1={geo.y(tick)} y2={geo.y(tick)} stroke="#eef0f5" strokeWidth="1" />
            ))}
            {points.map((point, i) => xLabel(i, points.length, layoutW) && (
              <SvgText
                key={point.date}
                x={labelX(i, points.length, geo.coords[i][0], geo.pad.left, layoutW - geo.pad.right)}
                y={height - 12}
                textAnchor={labelAnchor(i, points.length)}
                fontSize={AXIS}
                fill={colors.subtle}
                fontFamily={fonts.regular}>
                {fmtDay(point.date)}
              </SvgText>
            ))}
            <Path d={geo.area} fill={`url(#fill-${id})`} />
            <Path d={geo.line} fill="none" stroke={`url(#line-${id})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {mark && (
              <>
                <Line x1={mark[0]} x2={mark[0]} y1={geo.pad.top} y2={geo.pad.top + geo.ih} stroke="#b8cdf0" strokeWidth="1" strokeDasharray="3 3" />
                <Circle cx={mark[0]} cy={mark[1]} r="5" fill="#1854C7" stroke="#fff" strokeWidth="2" />
              </>
            )}
          </Svg>
        </Pressable>
      )}
      {hover !== null && (
        <View style={styles.tip}>
          <AppText style={styles.tipDate}>{fmtDay(points[hover].date)}</AppText>
          <AppText weight="bold" style={styles.tipValue}>{formatMoney(points[hover].value)}</AppText>
        </View>
      )}
    </View>
  );
}

function labelAnchor(i: number, n: number): 'start' | 'middle' | 'end' {
  if (n <= 1 || i === 0) return 'start';
  if (i === n - 1) return 'end';
  return 'middle';
}

function labelX(i: number, n: number, x: number, left: number, right: number) {
  if (n <= 1 || i === 0) return left;
  if (i === n - 1) return right;
  return x;
}

function xLabel(i: number, n: number, w: number) {
  const every = Math.ceil(n / Math.max(2, Math.floor(w / 90)));
  if (i % every === 0) return (n - 1 - i) >= every / 2 || i === n - 1;
  return i === n - 1;
}

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function smooth(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M ${pts[0][0]} ${pts[0][1]}` : '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const t = 0.18;
    const c1y = Math.min(Math.max(p1[1] + (p2[1] - p0[1]) * t, Math.min(p1[1], p2[1])), Math.max(p1[1], p2[1]));
    const c2y = Math.min(Math.max(p2[1] - (p3[1] - p1[1]) * t, Math.min(p1[1], p2[1])), Math.max(p1[1], p2[1]));
    d += ` C ${p1[0] + (p2[0] - p0[0]) * t} ${c1y}, ${p2[0] - (p3[0] - p1[0]) * t} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const styles = StyleSheet.create({
  tip: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: colors.ink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tipDate: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  tipValue: { color: colors.white, fontSize: 13 },
});
