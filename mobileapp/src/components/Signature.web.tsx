import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { C } from '@/lib/theme';

import { T } from './T';

/** Signature pad for the web: a canvas with pointer events. Gives back a PNG data URL, or null when cleared. */
export function SignaturePad({
  value,
  onChange,
  hint,
  onActive,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  hint: string;
  onActive?: (active: boolean) => void;
  err?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [drawn, setDrawn] = useState(!!value);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const x = c.getContext('2d');
    if (!x) return;
    x.scale(dpr, dpr);
    x.lineWidth = 2.2;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#1F2420';
    if (value) {
      const im = new window.Image();
      im.onload = () => x.drawImage(im, 0, 0, r.width, r.height);
      im.src = value;
    }
    // Drawn once on mount; later strokes come from the pointer.
  }, []);

  const pt = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const down = useRef(false);

  const clear = () => {
    const c = ref.current;
    const x = c?.getContext('2d');
    if (c && x) {
      x.save();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, c.width, c.height);
      x.restore();
    }
    setDrawn(false);
    onChange(null);
  };

  return (
    <View style={s.box}>
      <canvas
        ref={ref}
        aria-label={hint}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'crosshair' }}
        onPointerDown={(e) => {
          const x = e.currentTarget.getContext('2d');
          if (!x) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          down.current = true;
          onActive?.(true);
          const [a, b] = pt(e);
          x.beginPath();
          x.moveTo(a, b);
          x.lineTo(a + 0.1, b + 0.1);
          x.stroke();
        }}
        onPointerMove={(e) => {
          if (!down.current) return;
          const x = e.currentTarget.getContext('2d');
          if (!x) return;
          const [a, b] = pt(e);
          x.lineTo(a, b);
          x.stroke();
        }}
        onPointerUp={(e) => {
          if (!down.current) return;
          down.current = false;
          setDrawn(true);
          onChange(e.currentTarget.toDataURL('image/png'));
          onActive?.(false);
        }}
        onPointerCancel={() => {
          down.current = false;
          onActive?.(false);
        }}
      />
      {!drawn ? (
        <View pointerEvents="none" style={s.hint}>
          <T style={{ color: C.faint, fontSize: 13 }}>{hint}</T>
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
