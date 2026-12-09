import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, FONT, OUTC, TYPES } from '@/lib/theme';

import { Icon } from './Icon';
import { T } from './T';

export function Btn({
  label,
  icon,
  kind = 'default',
  size = 'md',
  onPress,
  disabled,
  busy,
  style,
  accessibilityLabel,
}: {
  label: string;
  icon?: string;
  kind?: 'default' | 'go' | 'danger' | 'done' | 'warn';
  size?: 'sm' | 'md' | 'big';
  onPress?: () => void;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const k = BTN[kind];
  const h = size === 'sm' ? 36 : size === 'big' ? 48 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { height: h, borderRadius: size === 'big' ? 14 : 999, paddingHorizontal: size === 'sm' ? 14 : 18, backgroundColor: k.bg, borderColor: k.line },
        pressed && { opacity: 0.85 },
        (disabled || busy) && { opacity: 0.45 },
        style,
      ]}>
      {busy ? <ActivityIndicator size="small" color={k.fg} /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 18} color={k.fg} /> : null}
      <T w={700} style={{ color: k.fg, fontSize: size === 'sm' ? 13 : size === 'big' ? 15 : 14 }} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const BTN = {
  default: { bg: C.card, line: C.line, fg: C.head },
  go: { bg: C.lime, line: C.lime, fg: '#1F340A' },
  danger: { bg: C.card, line: '#F0C9C9', fg: C.redInk },
  done: { bg: C.limeSoft, line: C.lime, fg: C.limeInk },
  warn: { bg: C.amberSoft, line: C.amber, fg: C.amberInk },
};

export function Circ({ onPress, icon, text, label, size = 36 }: { onPress: () => void; icon?: string; text?: string; label: string; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.circ, { width: size, height: size }, pressed && { backgroundColor: C.line2 }]}>
      {icon ? <Icon name={icon} size={18} color={C.head} /> : <T w={700} style={{ fontSize: 20, lineHeight: 22, color: C.head }}>{text}</T>}
    </Pressable>
  );
}

export function Sec({ children, err, style }: { children: ReactNode; err?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.sec, err && styles.err, style]}>{children}</View>;
}

export function H3({ title, req, right, children }: { title: string; req?: boolean; right?: ReactNode; children?: ReactNode }) {
  return (
    <View style={styles.h3row}>
      <T w={700} style={styles.h3}>
        {title}
        {req ? <T w={700} style={{ color: C.red, fontSize: 13.5 }}> *</T> : null}
      </T>
      {children}
      {right ? <View style={{ marginLeft: 'auto' }}>{typeof right === 'string' ? <Count text={right} /> : right}</View> : null}
    </View>
  );
}

export const Count = ({ text }: { text: string | number }) => (
  <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
    {text}
  </T>
);

export const Muted = ({ children, style }: { children: ReactNode; style?: object }) => (
  <T style={[{ fontSize: 12.5, color: C.muted }, style]}>{children}</T>
);

export function Lock({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name="lock" size={13} color={C.muted} />
      <T w={600} style={{ fontSize: 11.5, color: C.muted }}>
        {text}
      </T>
    </View>
  );
}

export function Field({ multiline, style, err, ...p }: TextInputProps & { err?: boolean }) {
  return (
    <TextInput
      placeholderTextColor={C.faint}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      {...p}
      style={[
        styles.in,
        multiline && { height: undefined, minHeight: 22 * (p.numberOfLines || 3) + 20, paddingTop: 10, paddingBottom: 10 },
        p.editable === false && { backgroundColor: C.soft, color: C.muted },
        err && styles.err,
        style,
      ]}
    />
  );
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4, flex: 1 }}>
      <T w={700} style={{ fontSize: 12, color: C.muted }}>
        {text}
      </T>
      {children}
    </View>
  );
}

export function TypeTag({ type }: { type: string }) {
  const t = TYPES[type] || TYPES.CALL;
  return (
    <View style={[styles.ttag, { backgroundColor: t.bg }]}>
      <T w={700} style={{ fontSize: 11, lineHeight: 14, color: t.fg }}>
        {t.l}
      </T>
    </View>
  );
}

export function Chip({ outcome }: { outcome: string }) {
  const c = OUTC[outcome] || OUTC.Booked;
  return (
    <View style={[styles.och, { backgroundColor: c[1] }]}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c[0] }} />
      <T w={700} style={{ fontSize: 12, color: c[2] }}>
        {outcome}
      </T>
    </View>
  );
}

export function StateChip({ kind }: { kind: 'travel' | 'onsite' | 'return' }) {
  const m = {
    travel: { bg: C.blueSoft, fg: C.blueInk, icon: 'van', l: 'Travelling' },
    onsite: { bg: C.limeSoft, fg: C.limeInk, icon: 'pin', l: 'On site' },
    return: { bg: '#F1EEFA', fg: '#5D44A8', icon: '', l: 'Return visit' },
  }[kind];
  return (
    <View style={[styles.pst2, { backgroundColor: m.bg }]}>
      {m.icon ? <Icon name={m.icon} size={13} color={m.fg} /> : null}
      <T w={800} style={{ fontSize: 11.5, color: m.fg }}>
        {m.l}
      </T>
    </View>
  );
}

export function Badge({ n }: { n: number }) {
  return (
    <View style={styles.badge}>
      <T w={800} style={{ fontSize: 11, lineHeight: 14, color: C.limeInk }}>
        {n}
      </T>
    </View>
  );
}

export function Empty({ text, sub }: { text: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 30, paddingHorizontal: 10, gap: 4 }}>
      <T style={{ color: C.muted, fontSize: 13, textAlign: 'center' }}>{text}</T>
      {sub ? <T style={{ color: C.faint, fontSize: 12, textAlign: 'center' }}>{sub}</T> : null}
    </View>
  );
}

/** Screen title row with a back button (prototype .pjh). */
export function Head({ title, small, onBack, onClose }: { title: string; small?: string; onBack: () => void; onClose?: () => void }) {
  return (
    <View style={styles.pjh}>
      <Circ onPress={onBack} text="‹" label="Back" />
      <View style={{ flex: 1, minWidth: 0 }}>
        {small ? (
          <T w={700} style={{ fontSize: 11.5, color: C.muted }} numberOfLines={1}>
            {small}
          </T>
        ) : null}
        <T w={700} style={{ fontSize: 16, color: C.head }} numberOfLines={2}>
          {title}
        </T>
      </View>
      {onClose ? <Circ onPress={onClose} icon="x" label="Close" /> : null}
    </View>
  );
}

/** Segmented control (prototype .pseg). */
export function Seg<V extends string>({
  options,
  value,
  onChange,
  tone,
}: {
  options: { v: V; l: string }[];
  value: V | '' | null | undefined;
  onChange: (v: V) => void;
  tone?: (v: V) => 'pass' | 'fail' | 'na' | 'fair';
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {options.map((o) => {
        const on = value === o.v;
        const t = on ? SEG[tone ? tone(o.v) : 'pass'] : null;
        return (
          <Pressable
            key={o.v}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.v)}
            style={[styles.seg, t && { backgroundColor: t.bg, borderColor: t.line }]}>
            <T w={700} style={{ fontSize: 13, color: t ? t.fg : C.ink }}>
              {o.l}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
const SEG = {
  pass: { bg: '#E3F4EA', line: '#2E9A5B', fg: '#1C6B3D' },
  fail: { bg: '#FCEBEA', line: '#D64545', fg: '#A92F2F' },
  na: { bg: C.soft, line: '#9AA19A', fg: C.ink },
  fair: { bg: '#FFF2DD', line: '#E39B2D', fg: '#8A5208' },
};

/** Button that opens a pick list (prototype .pselb). */
export function SelectButton({ value, placeholder, color, onPress, err }: { value?: string; placeholder: string; color?: string; onPress: () => void; err?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.pselb, err && styles.err]}>
      {value && color ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /> : null}
      <T w={value ? 700 : 400} style={{ flex: 1, color: value ? C.head : '#9AA19A', fontSize: 14 }} numberOfLines={1}>
        {value || placeholder}
      </T>
      <Icon name="chevdown" size={16} color={C.muted} />
    </Pressable>
  );
}

export interface SheetOption {
  v: string;
  l: string;
  sub?: string;
  c?: string;
}

/** Bottom sheet pick list (prototype .psheet). */
export function Sheet({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
  search,
  free,
}: {
  visible: boolean;
  title: string;
  options: SheetOption[];
  value?: string;
  onPick: (v: string) => void;
  onClose: () => void;
  search?: boolean;
  free?: boolean;
}) {
  const [q, setQ] = useState('');
  const ins = useSafeAreaInsets();
  const ql = q.trim().toLowerCase();
  const L = options.filter((o) => !ql || o.l.toLowerCase().includes(ql));
  const close = () => {
    setQ('');
    onClose();
  };
  const pick = (v: string) => {
    setQ('');
    onPick(v);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.shbg} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: 16 + ins.bottom }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T w={700} style={{ fontSize: 16, color: C.head }}>
            {title}
          </T>
          <Circ onPress={close} icon="x" label="Close" />
        </View>
        {search ? (
          <Field value={q} onChangeText={setQ} placeholder={free ? 'Search or type a new one' : 'Search'} autoFocus autoCorrect={false} />
        ) : null}
        <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
          {L.map((o) => {
            const on = o.v === value;
            return (
              <Pressable key={o.v} onPress={() => pick(o.v)} style={({ pressed }) => [styles.psho, on && { backgroundColor: C.limeSoft }, pressed && { backgroundColor: C.soft }]}>
                {o.c ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: o.c }} /> : null}
                <View style={{ flex: 1 }}>
                  <T w={700} style={{ color: C.head }}>
                    {o.l}
                  </T>
                  {o.sub ? <T style={{ fontSize: 11.5, color: C.muted }}>{o.sub}</T> : null}
                </View>
                {on ? <Icon name="check" size={16} color={C.limeInk} /> : null}
              </Pressable>
            );
          })}
          {free && ql && !options.some((o) => o.l.toLowerCase() === ql) ? (
            <Pressable onPress={() => pick(q.trim())} style={styles.psho}>
              <Icon name="plus" size={16} color={C.limeInk} />
              <View style={{ flex: 1 }}>
                <T w={700} style={{ color: C.limeInk }}>{`Use "${q.trim()}"`}</T>
                <T style={{ fontSize: 11.5, color: C.muted }}>Not on the supplier list</T>
              </View>
            </Pressable>
          ) : null}
          {!L.length && !(free && ql) ? <Empty text="Nothing matches." /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Centred dialog (prototype .pmodal). */
export function Dialog({ visible, onClose, icon = 'alert', title, text, children }: { visible: boolean; onClose: () => void; icon?: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.shbg} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.modalWrap} pointerEvents="box-none">
        <View style={styles.modal}>
          <View style={{ position: 'absolute', right: 10, top: 10 }}>
            <Circ onPress={onClose} icon="x" label="Go back" />
          </View>
          <Icon name={icon} size={28} color={C.amber} />
          <T w={700} style={{ fontSize: 16, color: C.head, textAlign: 'center' }}>
            {title}
          </T>
          {text ? <T style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>{text}</T> : null}
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 4 }}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

export function Toast({ text }: { text: string }) {
  const ins = useSafeAreaInsets();
  if (!text) return null;
  return (
    <View pointerEvents="none" style={[styles.toast, { top: ins.top + 58 }]}>
      <T w={600} style={{ color: '#fff', fontSize: 13, textAlign: 'center' }}>
        {text}
      </T>
    </View>
  );
}

export const Row = ({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
);

export const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1 },
  circ: { borderRadius: 999, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  sec: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 12, marginTop: 10, gap: 8 },
  err: { borderColor: C.red, shadowColor: C.red, shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } },
  h3row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  h3: { fontSize: 13.5, color: C.head },
  in: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    paddingHorizontal: 12,
    color: C.head,
    fontSize: 14,
    fontFamily: FONT[400],
    width: '100%',
  },
  ttag: { height: 18, paddingHorizontal: 7, borderRadius: 5, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  och: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 999, alignSelf: 'flex-start' },
  pst2: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: C.limeSoft, alignItems: 'center', justifyContent: 'center' },
  pjh: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, marginBottom: 8 },
  seg: { flex: 1, height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  pselb: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.card, paddingHorizontal: 12 },
  shbg: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(20,24,20,.35)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '75%',
    backgroundColor: C.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 12,
    gap: 8,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  psho: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12 },
  modalWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', padding: 16 },
  modal: { backgroundColor: C.card, borderRadius: 20, paddingTop: 20, paddingHorizontal: 16, paddingBottom: 16, alignItems: 'center', gap: 10, width: '100%', maxWidth: 420 },
  toast: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: C.toast,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    zIndex: 50,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
    maxWidth: 492,
    alignSelf: 'center',
  },
});
