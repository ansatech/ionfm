import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';
import { Card } from './Card';

interface EmptyCardProps {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title?: string;
  subtitle?: string;
  message?: string;
}

/** Centered empty-state card with icon, title, and optional helper subtitle. */
export function EmptyCard({
  icon = 'information-circle-outline',
  title,
  subtitle,
  message,
}: EmptyCardProps) {
  const heading = title || message || 'Nothing here yet';
  return (
    <Card style={styles.emptyCard}>
      <Ionicons name={icon} size={28} color={COLORS.faint} />
      <Text style={styles.emptyTitle}>{heading}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    padding: 30,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: COLORS.head, textAlign: 'center' },
  emptySub: { fontSize: 12, color: COLORS.muted, textAlign: 'center' },
});
