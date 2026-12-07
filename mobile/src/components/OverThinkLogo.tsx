import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS } from '@/theme/tokens';

interface OverThinkLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  forceDark?: boolean;
}

const ICON_SIZES = {
  xs: 28,
  sm: 34,
  md: 42,
  lg: 64,
};

export function OverThinkLogo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  forceDark = false,
}: OverThinkLogoProps) {
  const { isDark } = useTheme();
  const dark = forceDark || isDark;
  const iconDim = ICON_SIZES[size];

  return (
    <View style={styles.row}>
      <Svg width={iconDim} height={iconDim} viewBox="0 0 100 100" fill="none">
        <Rect
          width="92"
          height="92"
          x="4"
          y="4"
          rx="22"
          fill="#ffffff"
          stroke="#e2e8f0"
          strokeWidth="2"
        />
        {/* Left Brain */}
        <Path
          d="M48 20 C42 18, 35 22, 33 28 C28 29, 25 34, 27 40 C23 44, 24 51, 28 55 C25 60, 29 67, 35 68 C39 69, 43 67, 48 65"
          stroke="#0e7490"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M42 32 C38 34, 38 42, 44 42"
          stroke="#0e7490"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <Path
          d="M36 48 C38 52, 44 54, 45 50"
          stroke="#0e7490"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <Path
          d="M48 20 L48 65"
          stroke="#0e7490"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Right Bulb */}
        <Path
          d="M52 20 C68 20, 78 32, 78 46 C78 56, 70 62, 65 67 L52 67"
          stroke="#22d3ee"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx="56" cy="38" r="4" stroke="#67e8f9" strokeWidth="4" />
        <Path
          d="M56 42 L53 62"
          stroke="#22d3ee"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Socket */}
        <Path d="M38 74 L62 74" stroke="#0e7490" strokeWidth="5" strokeLinecap="round" />
        <Path d="M41 81 L59 81" stroke="#0e7490" strokeWidth="5" strokeLinecap="round" />
        <Path
          d="M45 87 C47 91, 53 91, 55 87"
          stroke="#22d3ee"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </Svg>

      {showWordmark && (
        <View style={styles.textWrap}>
          <Text
            style={[
              styles.wordmark,
              {
                fontSize: size === 'xs' ? 16 : size === 'sm' ? 18 : size === 'lg' ? 24 : 20,
                color: dark ? '#F5F3FF' : '#020617',
              },
            ]}
          >
            Over<Text style={{ color: dark ? BRAND_COLORS.brandSecondary : BRAND_COLORS.brandCyan }}>Think</Text>
          </Text>
          {showTagline && (
            <Text
              style={[
                styles.tagline,
                { color: dark ? '#A9A4C8' : '#64748b' },
              ]}
            >
              Every Thought Deserves a Solution
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    justifyContent: 'center',
  },
  wordmark: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
});
