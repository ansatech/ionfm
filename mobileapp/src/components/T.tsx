import { Text, type TextProps, type TextStyle, StyleSheet } from 'react-native';

import { C, FONT } from '@/lib/theme';

type W = 400 | 600 | 700 | 800;

/** Text in Plus Jakarta Sans, like the prototype. `w` picks the weight. */
export function T({ w = 400, style, ...p }: TextProps & { w?: W }) {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const fw = flat?.fontWeight ? (Number(flat.fontWeight) as W) : w;
  const fam = FONT[fw >= 800 ? 800 : fw >= 700 ? 700 : fw >= 600 ? 600 : 400];
  const fs = flat?.fontSize ?? 14;
  const lh = flat?.lineHeight ?? Math.round(fs * 1.42);
  return <Text {...p} style={[styles.base, style, { fontFamily: fam, fontWeight: undefined, lineHeight: lh }]} />;
}

const styles = StyleSheet.create({
  base: { fontSize: 14, color: C.ink },
});
