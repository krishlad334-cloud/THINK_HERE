import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';

interface SkeletonCardProps {
  variant?: 'thought' | 'conversation' | 'consultant';
  count?: number;
}

function SkeletonBlock({ width, height, radius = 8 }: { width: number | `${number}%`; height: number; radius?: number }) {
  const { palette } = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.9, { duration: 750 }),
        withTiming(0.45, { duration: 750 })
      ),
      -1,
      false
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: palette.surfaceSecondary,
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Animated skeleton placeholders for initial cold-start loading states.
 */
export function SkeletonCardList({ variant = 'thought', count = 3 }: SkeletonCardProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {variant === 'conversation' ? (
            <View style={styles.row}>
              <SkeletonBlock width={46} height={46} radius={23} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={styles.between}>
                  <SkeletonBlock width="48%" height={14} />
                  <SkeletonBlock width={42} height={10} />
                </View>
                <SkeletonBlock width="78%" height={12} />
              </View>
            </View>
          ) : variant === 'consultant' ? (
            <>
              <View style={styles.row}>
                <SkeletonBlock width={52} height={52} radius={16} />
                <View style={{ flex: 1, gap: 7 }}>
                  <SkeletonBlock width="55%" height={15} />
                  <SkeletonBlock width="42%" height={12} />
                  <SkeletonBlock width="32%" height={10} />
                </View>
              </View>
              <SkeletonBlock width="90%" height={12} />
              <View style={styles.between}>
                <SkeletonBlock width={72} height={18} radius={9} />
                <SkeletonBlock width={110} height={32} radius={10} />
              </View>
            </>
          ) : (
            <>
              <View style={styles.between}>
                <SkeletonBlock width={78} height={12} />
                <SkeletonBlock width={86} height={22} radius={999} />
              </View>
              <SkeletonBlock width="84%" height={15} />
              <SkeletonBlock width="62%" height={12} />
              <View style={styles.between}>
                <SkeletonBlock width="45%" height={11} />
                <SkeletonBlock width={18} height={14} />
              </View>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
