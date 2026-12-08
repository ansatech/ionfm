import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

type ButtonVariant = 'primary' | 'secondary' | 'blue' | 'danger' | 'small';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const VARIANT_STYLES: Record<ButtonVariant, { container: ViewStyle; textColor: string }> = {
  primary: {
    container: {
      backgroundColor: COLORS.lime,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    textColor: '#1F340A',
  },
  secondary: {
    container: {
      backgroundColor: COLORS.soft,
      borderWidth: 1,
      borderColor: COLORS.line,
      borderRadius: 14,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    textColor: COLORS.head,
  },
  blue: {
    container: {
      backgroundColor: COLORS.blue,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    textColor: '#fff',
  },
  danger: {
    container: {
      backgroundColor: COLORS.redSoft,
      borderWidth: 1,
      borderColor: '#F2C4C1',
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    textColor: COLORS.redInk,
  },
  small: {
    container: {
      backgroundColor: COLORS.limeSoft,
      borderWidth: 1,
      borderColor: COLORS.limeLine,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    textColor: COLORS.limeInk,
  },
};

/** Unified button supporting primary, blue, danger, and small compact variants. */
export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: AppButtonProps) {
  const cfg = VARIANT_STYLES[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      style={[
        styles.base,
        cfg.container,
        isDisabled && styles.disabled,
        style,
      ]}
      disabled={isDisabled}
      onPress={onPress}
    >
      {loading ? (
        <ActivityIndicator color={cfg.textColor} size="small" />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={variant === 'small' ? 13 : 16}
              color={cfg.textColor}
            />
          ) : null}
          <Text
            style={[
              variant === 'small' ? styles.smallText : styles.text,
              { color: cfg.textColor },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  disabled: {
    opacity: 0.65,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
  smallText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
