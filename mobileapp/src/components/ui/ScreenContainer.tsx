import React from 'react';
import { ScrollView, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { COLORS } from '../../theme';

interface ScreenContainerProps {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Standard scrollable screen wrapper with ground background and consistent padding. */
export function ScreenContainer({ children, contentStyle }: ScreenContainerProps) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, contentStyle]}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.ground },
  content: { padding: 14, gap: 12, paddingBottom: 28 },
});
