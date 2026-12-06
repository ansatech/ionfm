import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS } from '../../theme';

export interface FormFieldProps extends TextInputProps {
  label?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  rightAccessory?: React.ReactNode;
}

/** Labeled text input with optional right accessory (e.g. password visibility toggle). */
export function FormField({
  label,
  containerStyle,
  inputStyle,
  rightAccessory,
  placeholderTextColor = COLORS.faint,
  ...inputProps
}: FormFieldProps) {
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {rightAccessory ? (
        <View style={styles.accessoryWrap}>
          <TextInput
            style={[styles.accessoryInput, inputStyle]}
            placeholderTextColor={placeholderTextColor}
            {...inputProps}
          />
          {rightAccessory}
        </View>
      ) : (
        <TextInput
          style={[styles.input, inputStyle]}
          placeholderTextColor={placeholderTextColor}
          {...inputProps}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 5 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  input: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.head,
    backgroundColor: '#fff',
  },
  accessoryWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  accessoryInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.head,
  },
});
