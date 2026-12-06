import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
}

/** Sub-screen header with circular back button, subtitle, and title. */
export function ScreenHeader({ title, subtitle, onBack }: ScreenHeaderProps) {
  return (
    <View style={styles.headerRow}>
      <Pressable style={styles.backBtn} onPress={onBack} accessibilityLabel="Go back">
        <Ionicons name="chevron-back" size={18} color={COLORS.head} />
      </Pressable>
      <View style={styles.textWrap}>
        {subtitle ? <Text style={styles.smallLabel}>{subtitle}</Text> : null}
        <Text style={styles.title}>{title}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: { flex: 1 },
  smallLabel: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.head },
});
