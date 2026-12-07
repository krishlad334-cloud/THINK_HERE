import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export function AppInput({
  label,
  error,
  hint,
  leftIcon,
  rightElement,
  containerStyle,
  style,
  ...rest
}: AppInputProps) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      ) : null}

      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: palette.inputBg,
            borderColor: error
              ? palette.danger
              : focused
                ? palette.accent
                : palette.border,
          },
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={palette.textMuted}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: palette.text },
            rest.multiline && styles.multiline,
            style,
          ]}
          {...rest}
        />
        {rightElement ? <View style={styles.rightEl}>{rightElement}</View> : null}
      </View>

      {error ? (
        <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: palette.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  leftIcon: {
    marginRight: 9,
  },
  rightEl: {
    marginLeft: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  multiline: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  error: {
    fontSize: 11,
    fontWeight: '600',
  },
  hint: {
    fontSize: 11,
  },
});
