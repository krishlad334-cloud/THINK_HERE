import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowRight, Briefcase, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react-native';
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
import { BRAND_COLORS, RADII } from '@/theme/tokens';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    badge: '24-Hour SLA Guarantee',
    title: 'Turn Every OverThink Into a Clear Action Plan',
    description:
      'Submit career, startup, engineering, or strategy challenges and receive verified human consultant guidance within 24 hours — backed by AI fallback.',
    icon: Sparkles,
    accent: BRAND_COLORS.brandSecondary,
  },
  {
    id: '2',
    badge: 'Encrypted 1-on-1 Rooms',
    title: 'Real-Time Chat & Consultation Calls',
    description:
      'Collaborate directly with domain veterans inside privacy-shielded chat rooms with instant file sharing, replies, and audio/video call signaling.',
    icon: MessageSquare,
    accent: BRAND_COLORS.brandPrimary,
  },
  {
    id: '3',
    badge: 'Career & Consultant Network',
    title: 'AI Resume Matching & Verified Experts',
    description:
      'Scan your resume against 21 industries, apply with 3-step Easy Apply, or join as a certified consultant after passing the qualification exam.',
    icon: Briefcase,
    accent: BRAND_COLORS.accentYellow,
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { completeOnboarding } = useAuth();
  const listRef = useRef<FlatList>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleFinish = async () => {
    await completeOnboarding();
    router.replace('/(auth)/login');
  };

  const handleNext = async () => {
    if (activeIndex < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      await handleFinish();
    }
  };

  return (
    <LinearGradient
      colors={[BRAND_COLORS.bgDark, '#15122B', BRAND_COLORS.bgDark]}
      style={[styles.container, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}
    >
      <View style={styles.header}>
        <OverThinkLogo size="sm" forceDark />
        <Pressable onPress={handleFinish} hitSlop={10}>
          <Text style={styles.skipText}>Skip</Text>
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
              <View style={styles.iconCard}>
                <SlideIcon size={44} color={item.accent} />
              </View>

              <View style={styles.pill}>
                <ShieldCheck size={14} color={BRAND_COLORS.brandSecondary} />
                <Text style={styles.pillText}>{item.badge}</Text>
              </View>

              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.desc}>{item.description}</Text>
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
                  width: idx === activeIndex ? 26 : 8,
                  backgroundColor:
                    idx === activeIndex ? BRAND_COLORS.brandSecondary : 'rgba(169, 164, 200, 0.35)',
                },
              ]}
            />
          ))}
        </View>

        <AppButton
          title={activeIndex === SLIDES.length - 1 ? 'Get Started' : 'Continue'}
          variant="accent"
          size="lg"
          fullWidth
          onPress={handleNext}
          rightIcon={<ArrowRight size={18} color="#020617" />}
        />

        <Pressable
          onPress={async () => {
            await completeOnboarding();
            router.replace('/(auth)/register');
          }}
          style={styles.createLink}
        >
          <Text style={styles.createText}>
            New to OverThink? <Text style={styles.createBold}>Create an Account</Text>
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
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
    color: '#A9A4C8',
    fontSize: 14,
    fontWeight: '700',
  },
  slide: {
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  iconCard: {
    width: 104,
    height: 104,
    borderRadius: 32,
    backgroundColor: 'rgba(30, 25, 59, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(94, 234, 212, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.28)',
  },
  pillText: {
    color: BRAND_COLORS.brandSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    color: '#F5F3FF',
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 33,
  },
  desc: {
    color: '#A9A4C8',
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: 24,
    gap: 16,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 99,
  },
  createLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  createText: {
    color: '#A9A4C8',
    fontSize: 13,
  },
  createBold: {
    color: BRAND_COLORS.brandSecondary,
    fontWeight: '800',
  },
});
