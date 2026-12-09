import { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { C } from '@/lib/theme';

import { T } from './T';

type Pt = [number, number];

const toD = (strokes: Pt[][]) =>
  strokes
    .map((st) => (st.length === 1 ? `M${st[0][0]} ${st[0][1]}l0.1 0.1` : `M${st.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`))
    .join('');

/** Signature pad. Gives back an SVG data URL, or null when cleared. */
export function SignaturePad({
  value,
  onChange,
  hint,
  onActive,
  err,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  hint: string;
  onActive?: (active: boolean) => void;
  err?: boolean;
}) {
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [size, setSize] = useState({ w: 320, h: 130 });
  const live = useRef<Pt[][]>([]);
  const cb = useRef({ onChange, onActive, size });
  useEffect(() => {
    cb.current = { onChange, onActive, size };
  }, [onChange, onActive, size]);

  const finish = () => {
    const { w, h } = cb.current.size;
    const d = toD(live.current);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(h)}" viewBox="0 0 ${Math.round(w)} ${Math.round(h)}"><path d="${d}" fill="none" stroke="#1F2420" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    cb.current.onChange(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`);
    cb.current.onActive?.(false);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        cb.current.onActive?.(true);
        const { locationX: x, locationY: y } = e.nativeEvent;
        live.current = [...live.current, [[x, y]]];
        setStrokes(live.current);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        const L = live.current.slice();
        const last = L[L.length - 1] || [];
        L[L.length - 1] = [...last, [x, y]];
        live.current = L;
        setStrokes(L);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    }),
  ).current;

  const clear = () => {
    live.current = [];
    setStrokes([]);
    onChange(null);
  };

  const empty = !strokes.length && !value;
  return (
    <View style={[s.box, err && { borderColor: C.red }]} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
        <Svg width="100%" height="100%" pointerEvents="none">
          <Path d={toD(strokes)} fill="none" stroke="#1F2420" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      {empty ? (
        <View pointerEvents="none" style={s.hint}>
          <T style={{ color: C.faint, fontSize: 13 }}>{hint}</T>
        </View>
      ) : null}
      {value && !strokes.length ? (
        <View pointerEvents="none" style={s.hint}>
          <T style={{ color: C.limeInk, fontSize: 13 }}>Signed</T>
        </View>
      ) : null}
      <Pressable onPress={clear} style={s.clear} accessibilityRole="button" accessibilityLabel="Clear signature" hitSlop={8}>
        <T w={700} style={{ fontSize: 12.5, color: C.limeInk }}>
          Clear
        </T>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { height: 130, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 12, backgroundColor: '#FAFBF8', overflow: 'hidden' },
  hint: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  clear: { position: 'absolute', right: 10, top: 6 },
});
