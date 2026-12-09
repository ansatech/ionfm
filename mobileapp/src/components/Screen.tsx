import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/lib/theme';

import { Icon } from './Icon';
import { T } from './T';

const TABS = [
  { href: '/', icon: 'cal', l: 'Schedule' },
  { href: '/clients', icon: 'build', l: 'Clients' },
  { href: '/me', icon: 'user', l: 'Me' },
] as const;

export function TabBar() {
  const path = usePathname();
  const ins = useSafeAreaInsets();
  const cur = path.startsWith('/clients') ? '/clients' : path.startsWith('/me') ? '/me' : '/';
  return (
    <View style={[s.tabs, { paddingBottom: 10 + ins.bottom }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = cur === t.href;
        return (
          <Pressable
            key={t.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on && t.href === '/' && path !== '/') router.dismissTo('/');
              else if (!on) router.replace(t.href);
            }}
            style={s.tab}>
            <Icon name={t.icon} size={21} color={on ? C.limeInk : C.muted} />
            <T w={700} style={{ fontSize: 11, color: on ? C.limeInk : C.muted }}>
              {t.l}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Phone screen: scrolling body, optional action bar, optional tab bar, toast on top. */
export function Screen({
  children,
  bar,
  tabs,
  refreshing,
  onRefresh,
  scrollEnabled = true,
}: {
  children: ReactNode;
  bar?: ReactNode;
  tabs?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  scrollEnabled?: boolean;
}) {
  const ins = useSafeAreaInsets();
  return (
    <View style={s.ground}>
      <KeyboardAvoidingView style={[s.phone, { paddingTop: ins.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scr}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={scrollEnabled}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.limeDeep} /> : undefined}>
          {children}
        </ScrollView>
        {bar ? <View style={[s.bar, !tabs && { paddingBottom: 14 + ins.bottom }]}>{bar}</View> : null}
        {tabs ? <TabBar /> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  ground: { flex: 1, backgroundColor: C.ground, alignItems: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: C.phone },
  scr: { paddingTop: 6, paddingHorizontal: 12, paddingBottom: 24 },
  bar: { paddingTop: 10, paddingHorizontal: 12, paddingBottom: 14, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, borderBottomWidth: 1, borderBottomColor: C.line },
  tabs: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4 },
});
