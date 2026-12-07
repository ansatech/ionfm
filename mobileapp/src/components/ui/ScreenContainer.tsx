import React from 'react';
import { RefreshControlProps, ScrollView, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { COLORS } from '../../theme';

interface ScreenContainerProps {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

/** Standard scrollable screen wrapper with ground background and consistent padding. */
export function ScreenContainer({ children, contentStyle, refreshControl }: ScreenContainerProps) {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, contentStyle]}
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ground },
  content: { padding: 14, gap: 12, paddingBottom: 28 },
});
