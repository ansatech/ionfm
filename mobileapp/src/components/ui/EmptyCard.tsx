import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';
import { Card } from './Card';

interface EmptyCardProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle: string;
}

/** Centered empty-state card with icon, title, and helper subtitle. */
export function EmptyCard({ icon, title, subtitle }: EmptyCardProps) {
  return (
    <Card style={styles.emptyCard}>
      <Ionicons name={icon} size={28} color={COLORS.faint} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    padding: 30,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.head },
  emptySub: { fontSize: 12, color: COLORS.muted, textAlign: 'center' },
});
