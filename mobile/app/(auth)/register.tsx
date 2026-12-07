import { useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { OverThinkLogo } from '@/components/OverThinkLogo';
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter';
import { DIAL_CODES } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { registerStep2Schema, registerStep3Schema } from '@/utils/validation';

const ACCOUNT_OPTIONS = [
  {
    id: 'client' as const,
    title: 'Client Account',
    badge: '24h AI + Human Guarantee',
    description:
      'Submit problems, business challenges, or technical questions and get guaranteed solutions from top consultants.',
    icon: User,
  },
  {
    id: 'consultant' as const,
    title: 'Consultant Account',
    badge: 'Verified Network',
    description:
      'Browse client submissions, claim consultation ownership, advise founders, and earn on successful delivery.',
    icon: Briefcase,
  },
];

const STEP_SUBTITLES: Record<number, string> = {
  1: 'Select how you want to use the OverThink platform.',
  2: 'Enter your personal details to create your profile.',
  3: 'Create a secure password to save your account.',
};

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { register, loginDemoConsultant } = useAuth();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<'client' | 'consultant'>('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dialCode, setDialCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const handleStep1Next = () => {
    setError('');
    setStep(2);
  };

  const handleStep2Next = () => {
    setError('');
    const parsed = registerStep2Schema.safeParse({ name, email, mobile });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your personal details.');
      return;
    }
    setStep(3);
  };

  const handleFinalSubmit = async () => {
    if (isRegistering) return;
    setError('');
    const parsed = registerStep3Schema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please verify your password.');
      return;
    }

    setIsRegistering(true);
    try {
      const res = await register({
        role,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.replace(/\D/g, ''),
        password,
      });

      if (!res?.success) {
        setError(res?.error || res?.message || 'Registration failed. Please try again.');
        return;
      }

      if (role === 'consultant') {
        router.replace('/assessment');
      } else {
        router.replace('/(tabs)');
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleDemoConsultant = async () => {
    if (isDemoLoading || isRegistering) return;
    setError('');
    setIsDemoLoading(true);
    try {
      const res = await loginDemoConsultant();
      if (!res?.success) {
        setError(res?.error || 'Could not enter Demo Consultant mode.');
        return;
      }
      router.replace('/(tabs)');
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <OverThinkLogo size="md" showTagline />

        <View
          style={[
            styles.modeSwitch,
            { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
          ]}
        >
          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            style={styles.modePill}
          >
            <Text style={[styles.modePillInactive, { color: palette.textMuted }]}>Sign In</Text>
          </Pressable>
          <View style={[styles.modePill, { backgroundColor: palette.surface }]}>
            <Text style={[styles.modePillActive, { color: palette.text }]}>Create Account</Text>
          </View>
        </View>

        <View style={styles.headingWrap}>
          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: palette.text }]}>Create Account</Text>
            <View style={[styles.stepBadge, { backgroundColor: palette.accentSoft }]}>
              <Text style={[styles.stepBadgeText, { color: palette.accentText }]}>
                Step {step} of 3
              </Text>
            </View>
          </View>
          <Text style={[styles.sub, { color: palette.textMuted }]}>{STEP_SUBTITLES[step]}</Text>

          <View style={styles.progressRow}>
            {[1, 2, 3].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.progressBar,
                  {
                    backgroundColor: step >= idx ? palette.primary : palette.border,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        {error ? (
          <View
            style={[
              styles.errorBox,
              { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
            ]}
          >
            <AlertCircle size={18} color={palette.danger} />
            <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={styles.section}>
            {ACCOUNT_OPTIONS.map((option) => {
              const OptionIcon = option.icon;
              const isSelected = role === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    setRole(option.id);
                    setError('');
                  }}
                  style={[
                    styles.roleCard,
                    {
                      backgroundColor: isSelected ? palette.accentSoft : palette.card,
                      borderColor: isSelected ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.roleIconBox,
                      {
                        backgroundColor: isSelected ? palette.primary : palette.surfaceSecondary,
                      },
                    ]}
                  >
                    <OptionIcon
                      size={22}
                      color={isSelected ? palette.primaryText : palette.textSecondary}
                    />
                  </View>

                  <View style={styles.roleBody}>
                    <View style={styles.roleTitleRow}>
                      <Text style={[styles.roleTitle, { color: palette.text }]}>
                        {option.title}
                      </Text>
                      <View style={[styles.roleBadge, { backgroundColor: palette.surface }]}>
                        <Text style={[styles.roleBadgeText, { color: palette.accent }]}>
                          {option.badge}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.roleDesc, { color: palette.textMuted }]}>
                      {option.description}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      {
                        borderColor: isSelected ? palette.primary : palette.border,
                        backgroundColor: isSelected ? palette.primary : 'transparent',
                      },
                    ]}
                  >
                    {isSelected ? <Check size={12} color="#ffffff" /> : null}
                  </View>
                </Pressable>
              );
            })}

            <AppButton
              title="Continue to Personal Details"
              onPress={handleStep1Next}
              size="lg"
              fullWidth
              rightIcon={<ArrowRight size={18} color={BRAND_COLORS.brandCyanBright} />}
              style={{ marginTop: 6 }}
            />

            {role === 'consultant' ? (
              <Pressable
                onPress={handleDemoConsultant}
                disabled={isDemoLoading}
                style={[
                  styles.demoBtn,
                  { backgroundColor: palette.accentSoft, borderColor: palette.accent },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.demoTitle, { color: palette.text }]}>
                    {isDemoLoading
                      ? 'Opening Demo Consultant...'
                      : 'Skip Form & Exam → Enter Demo Consultant'}
                  </Text>
                  <Text style={[styles.demoSub, { color: palette.textSecondary }]}>
                    Instant verified access to the Consultant Workspace
                  </Text>
                </View>
                <ArrowRight size={18} color={palette.accent} />
              </Pressable>
            ) : null}
          </View>
        ) : step === 2 ? (
          <View style={styles.section}>
            <AppInput
              label="Full Name *"
              placeholder="e.g. John Doe"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError('');
              }}
              leftIcon={<User size={18} color={palette.textMuted} />}
            />

            <AppInput
              label="Email Address *"
              placeholder="name@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setError('');
              }}
              leftIcon={<Mail size={18} color={palette.textMuted} />}
            />

            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Mobile Number *
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dialRow}
              >
                {DIAL_CODES.map((d) => {
                  const active = dialCode === d.code;
                  return (
                    <Pressable
                      key={d.code}
                      onPress={() => setDialCode(d.code)}
                      style={[
                        styles.dialChip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: active ? palette.primaryText : palette.textSecondary,
                        }}
                      >
                        {d.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <AppInput
                placeholder="10-digit mobile number"
                keyboardType="phone-pad"
                value={mobile}
                onChangeText={(t) => {
                  setMobile(t);
                  setError('');
                }}
                leftIcon={<Phone size={18} color={palette.textMuted} />}
              />
            </View>

            <View style={styles.btnRow}>
              <AppButton
                title="Back"
                variant="outline"
                onPress={() => {
                  setError('');
                  setStep(1);
                }}
                leftIcon={<ArrowLeft size={16} color={palette.text} />}
              />
              <AppButton
                title="Continue to Password"
                onPress={handleStep2Next}
                style={{ flex: 1 }}
                rightIcon={<ArrowRight size={17} color={BRAND_COLORS.brandCyanBright} />}
              />
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <View
              style={[
                styles.summaryBox,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.summaryName, { color: palette.text }]}>{name.trim()}</Text>
                <Text style={[styles.summaryMeta, { color: palette.textMuted }]}>
                  {email.trim().toLowerCase()} •{' '}
                  {role === 'consultant' ? 'Consultant Account' : 'Client Account'}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setError('');
                  setStep(2);
                }}
              >
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>
                  Edit Details
                </Text>
              </Pressable>
            </View>

            <AppInput
              label="Create Password (Min 8 Characters) *"
              placeholder="At least 8 characters"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setError('');
              }}
              leftIcon={<Lock size={18} color={palette.textMuted} />}
              rightElement={
                <Pressable onPress={() => setShowPassword((p) => !p)}>
                  {showPassword ? (
                    <EyeOff size={18} color={palette.textMuted} />
                  ) : (
                    <Eye size={18} color={palette.textMuted} />
                  )}
                </Pressable>
              }
            />

            <PasswordStrengthMeter password={password} />

            <AppInput
              label="Confirm Password *"
              placeholder="Re-enter your password"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(t);
                setError('');
              }}
              leftIcon={<Lock size={18} color={palette.textMuted} />}
              rightElement={
                <Pressable onPress={() => setShowConfirmPassword((p) => !p)}>
                  {showConfirmPassword ? (
                    <EyeOff size={18} color={palette.textMuted} />
                  ) : (
                    <Eye size={18} color={palette.textMuted} />
                  )}
                </Pressable>
              }
            />

            {password && confirmPassword ? (
              <View style={styles.matchRow}>
                {password === confirmPassword ? (
                  <>
                    <CheckCircle2 size={15} color={palette.success} />
                    <Text style={{ color: palette.success, fontSize: 12, fontWeight: '700' }}>
                      Passwords match
                    </Text>
                  </>
                ) : (
                  <>
                    <AlertCircle size={15} color={palette.danger} />
                    <Text style={{ color: palette.danger, fontSize: 12, fontWeight: '700' }}>
                      Passwords do not match
                    </Text>
                  </>
                )}
              </View>
            ) : null}

            <View style={styles.btnRow}>
              <AppButton
                title="Back"
                variant="outline"
                disabled={isRegistering}
                onPress={() => {
                  setError('');
                  setStep(2);
                }}
                leftIcon={<ArrowLeft size={16} color={palette.text} />}
              />
              <AppButton
                title="Create Account"
                onPress={handleFinalSubmit}
                loading={isRegistering}
                style={{ flex: 1 }}
                rightIcon={<CheckCircle2 size={17} color={BRAND_COLORS.brandCyanBright} />}
              />
            </View>
          </View>
        )}

        <Pressable
          onPress={() => router.replace('/(auth)/login')}
          style={styles.bottomSwitch}
        >
          <Text style={[styles.bottomSwitchText, { color: palette.textMuted }]}>
            Already have an account?{' '}
            <Text style={[styles.bottomSwitchBold, { color: palette.text }]}>Sign In</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: 22,
    gap: 18,
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  modePillActive: { fontSize: 13, fontWeight: '800' },
  modePillInactive: { fontSize: 13, fontWeight: '600' },
  headingWrap: { gap: 6 },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heading: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  stepBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  sub: { fontSize: 13.5 },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  progressBar: {
    flex: 1,
    height: 5,
    borderRadius: 99,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  errorText: { flex: 1, fontSize: 12.5, fontWeight: '600' },
  section: { gap: 14 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderRadius: RADII.xl,
    borderWidth: 1.5,
  },
  roleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBody: { flex: 1, gap: 4 },
  roleTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  roleTitle: { fontSize: 14.5, fontWeight: '800' },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  roleBadgeText: { fontSize: 10, fontWeight: '800' },
  roleDesc: { fontSize: 12, lineHeight: 17 },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  demoTitle: { fontSize: 13, fontWeight: '800' },
  demoSub: { fontSize: 11.5, marginTop: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '700' },
  dialRow: { gap: 6, paddingVertical: 2 },
  dialChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  summaryName: { fontSize: 13.5, fontWeight: '800' },
  summaryMeta: { fontSize: 11.5, marginTop: 2 },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomSwitch: { alignItems: 'center', paddingVertical: 6 },
  bottomSwitchText: { fontSize: 13 },
  bottomSwitchBold: { fontWeight: '800' },
});
