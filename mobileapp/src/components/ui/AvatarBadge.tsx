import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme';

interface AvatarBadgeProps {
  initials: string;
  color?: string | null;
  size?: number;
}

/** Circular user initials badge with configurable diameter and background color. */
export function AvatarBadge({ initials, color, size = 36 }: AvatarBadgeProps) {
  const fontSize = Math.round(size / 3);
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color || COLORS.limeDeep,
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#fff', fontWeight: '700' },
});
