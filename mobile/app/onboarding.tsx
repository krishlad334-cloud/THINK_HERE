import { useRouter } from 'expo-router';
import { ArrowRight, Briefcase, MessageSquare, ShieldCheck } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { OverThinkLogo } from '@/components/OverThinkLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    title: 'Clear answers for real decisions',
    description:
      'Share a career, startup, or technical problem by text or voice and get focused guidance from a real specialist.',
    icon: MessageSquare,
  },
  {
    id: '2',
    title: 'Private 1-on-1 chat and calls',
    description:
      'Continue in a dedicated consultation room with instant messages, voice notes, files, and audio or video calls.',
    icon: ShieldCheck,
  },
  {
    id: '3',
    title: 'Career matching across industries',
    description:
      'Analyze your resume against open roles and apply directly with your saved profile in a few taps.',
    icon: Briefcase,
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { completeOnboarding } = useAuth();
  const listRef = useRef<FlatList>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const goToLogin = async () => {
    await completeOnboarding();
    router.replace('/(auth)/login');
  };

  const goToRegister = async () => {
    await completeOnboarding();
    router.replace('/(auth)/register');
  };

  const handlePrimary = async () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      await goToRegister();
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.background,
          paddingTop: insets.top + 14,
          paddingBottom: insets.bottom + 24,
        },
      ]}
    >
      <View style={styles.header}>
        <OverThinkLogo size="sm" />
        <Pressable onPress={goToLogin} hitSlop={10}>
          <Text style={[styles.skipText, { color: palette.textMuted }]}>Skip</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          setActiveIndex(idx);
        }}
        renderItem={({ item }) => {
          const SlideIcon = item.icon;
          return (
            <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
              <View
                style={[
                  styles.iconCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <SlideIcon size={36} color={palette.accent} strokeWidth={1.8} />
              </View>

              <Text style={[styles.title, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.desc, { color: palette.textMuted }]}>{item.description}</Text>
            </View>
          );
        }}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((s, idx) => (
            <View
              key={s.id}
              style={[
                styles.dot,
                {
                  width: idx === activeIndex ? 22 : 7,
                  backgroundColor: idx === activeIndex ? palette.accent : palette.border,
                },
              ]}
            />
          ))}
        </View>

        <AppButton
          title={activeIndex === SLIDES.length - 1 ? 'Get Started' : 'Continue'}
          size="lg"
          fullWidth
          onPress={handlePrimary}
          rightIcon={<ArrowRight size={18} color={palette.primaryText} />}
        />

        <AppButton
          title="I already have an account"
          variant="outline"
          size="lg"
          fullWidth
          onPress={goToLogin}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  slide: {
    paddingHorizontal: 32,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  iconCard: {
    width: 84,
    height: 84,
    borderRadius: RADII.xxl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  desc: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  footer: {
    paddingHorizontal: 24,
    gap: 12,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  dot: {
    height: 7,
    borderRadius: 99,
  },
});
