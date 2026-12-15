import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  style,
  fullWidth = false,
}: AppButtonProps) {
  const { palette } = useTheme();
  const isDisabled = disabled || loading;

  const getColors = () => {
    switch (variant) {
      case 'accent':
        return {
          bg: palette.accent,
          fg: palette.mode === 'dark' ? '#09090f' : '#ffffff',
          border: palette.accent,
        };
      case 'outline':
        return { bg: palette.surface, fg: palette.text, border: palette.border };
      case 'ghost':
        return { bg: 'transparent', fg: palette.textSecondary, border: 'transparent' };
      case 'danger':
        return { bg: palette.dangerSoft, fg: palette.danger, border: palette.danger };
      default:
        return { bg: palette.primary, fg: palette.primaryText, border: palette.primary };
    }
  };

  const { bg, fg, border } = getColors();
  const verticalPad = size === 'sm' ? 8 : size === 'lg' ? 15 : 12;
  const horizontalPad = size === 'sm' ? 12 : size === 'lg' ? 20 : 16;
  const fontSize = size === 'sm' ? 12 : size === 'lg' ? 15 : 14;

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === 'outline' || variant === 'danger' ? 1 : 0,
          paddingVertical: verticalPad,
          paddingHorizontal: horizontalPad,
          opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.inner}>
          {leftIcon}
          <Text style={[styles.label, { color: fg, fontSize }]}>{title}</Text>
          {rightIcon}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: RADII.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
  },
  fullWidth: {
    width: '100%',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontWeight: '700',
  },
});
