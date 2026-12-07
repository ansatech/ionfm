import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme';

interface Point {
  x: number;
  y: number;
}

function strokesToSvgDataUrl(strokes: Point[][]): string | null {
  if (strokes.length === 0) return null;
  const paths = strokes
    .filter((s) => s.length > 0)
    .map((s) => {
      const cmds = s.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      return `<path d="${cmds}" fill="none" stroke="#1F2420" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join('');
  if (!paths) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 92" width="340" height="92"><rect width="340" height="92" fill="#FFFFFF"/>${paths}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function SignaturePad({
  label,
  signed,
  onSignedChange,
  onSignatureData,
  onChange,
}: {
  label: string;
  signed?: boolean;
  onSignedChange?: (signed: boolean) => void;
  onSignatureData?: (dataUrl: string | null) => void;
  onChange?: (dataUrl: string | null) => void;
}) {
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [hasSigned, setHasSigned] = useState(false);
  const currentStroke = useRef<Point[]>([]);
  const isSigned = signed ?? hasSigned;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentStroke.current = [{ x: locationX, y: locationY }];
        setStrokes((prev) => {
          const next = [...prev, currentStroke.current];
          const url = strokesToSvgDataUrl(next);
          onSignatureData?.(url);
          onChange?.(url);
          return next;
        });
        setHasSigned(true);
        onSignedChange?.(true);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentStroke.current = [...currentStroke.current, { x: locationX, y: locationY }];
        setStrokes((prev) => {
          const copy = prev.slice(0, -1);
          const next = [...copy, currentStroke.current];
          const url = strokesToSvgDataUrl(next);
          onSignatureData?.(url);
          onChange?.(url);
          return next;
        });
      },
    }),
  ).current;

  function clear() {
    setStrokes([]);
    setHasSigned(false);
    onSignedChange?.(false);
    onSignatureData?.(null);
    onChange?.(null);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Pressable onPress={clear}>
          <Text style={styles.clearBtn}>{isSigned ? 'Clear' : 'Tap/drag to sign'}</Text>
        </Pressable>
      </View>
      <View style={styles.pad} {...panResponder.panHandlers}>
        {strokes.length === 0 && <Text style={styles.hint}>Sign here</Text>}
        {strokes.map((stroke, si) =>
          stroke.map((pt, pi) => {
            if (pi === 0) return null;
            const prev = stroke[pi - 1];
            const dx = pt.x - prev.x;
            const dy = pt.y - prev.y;
            const len = Math.hypot(dx, dy);
            const angle = Math.atan2(dy, dx);
            return (
              <View
                key={`${si}-${pi}`}
                style={{
                  position: 'absolute',
                  left: prev.x,
                  top: prev.y,
                  width: Math.max(len, 2),
                  height: 2.2,
                  backgroundColor: '#1F2420',
                  borderRadius: 1,
                  transform: [{ rotate: `${angle}rad` }],
                }}
              />
            );
          }),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.head },
  clearBtn: { fontSize: 11, fontWeight: '600', color: COLORS.limeInk },
  pad: {
    height: 92,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: { fontSize: 12, color: COLORS.faint },
});
