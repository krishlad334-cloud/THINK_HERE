import AsyncStorage from '@react-native-async-storage/async-storage';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { AlertCircle, ArrowRight, Briefcase, Eye, EyeOff, Lock, Mail, Sparkles, User } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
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
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { checkApiHealth } from '@/services/authService';
import { RADII } from '@/theme/tokens';
import { loginSchema } from '@/utils/validation';

const LAST_IDENTIFIER_KEY = 'overthink_last_identifier_v1';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { login, loginDemoConsultant } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  useEffect(() => {
    checkApiHealth().catch(() => {});
    AsyncStorage.getItem(LAST_IDENTIFIER_KEY)
      .then((saved) => {
        if (saved && saved.trim()) {
          setValue('identifier', saved.trim());
        }
      })
      .catch(() => {});
  }, [setValue]);

  const typedIdentifier = useWatch({ control, name: 'identifier' });

  const onSubmit = async (values: { identifier: string; password: string }) => {
    setServerError('');
    const trimmedId = values.identifier.trim();
    const res = await login(trimmedId, values.password);
    if (!res?.success) {
      setServerError(res?.error || res?.message || 'Invalid email/mobile number or password.');
      return;
    }
    AsyncStorage.setItem(LAST_IDENTIFIER_KEY, trimmedId).catch(() => {});
    if (res.user?.role === 'consultant' && !res.user?.assessmentPassed) {
      router.replace('/assessment');
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleDemoConsultant = async () => {
    if (isSubmitting || isDemoLoading) return;
    setServerError('');
    setIsDemoLoading(true);
    try {
      const res = await loginDemoConsultant();
      if (!res?.success) {
        setServerError(res?.error || 'Could not enter Demo Consultant mode.');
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
        <View style={[styles.brandHero, { backgroundColor: palette.primary }]}>
          <View style={styles.brandGlow} />
          <OverThinkLogo size="md" />
          <View style={styles.brandCopy}>
            <Text style={styles.brandEyebrow}>A CLEARER WAY FORWARD</Text>
            <Text style={styles.brandTitle}>Think it through.{"\n"}Move forward.</Text>
            <Text style={styles.brandSubtitle}>Private guidance from people who have done it before.</Text>
          </View>
          <Sparkles size={20} color="#5eead4" style={styles.brandSparkle} />
        </View>

        <View
          style={[
            styles.modeSwitch,
            { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
          ]}
        >
          <View style={[styles.modePill, { backgroundColor: palette.surface }]}>
            <Text style={[styles.modePillActive, { color: palette.text }]}>Sign In</Text>
          </View>
          <Pressable
            onPress={() => router.replace('/(auth)/register')}
            style={styles.modePill}
          >
            <Text style={[styles.modePillInactive, { color: palette.textMuted }]}>
              Create Account
            </Text>
          </Pressable>
        </View>

        {serverError ? (
          <View
            style={[
              styles.errorBox,
              { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
            ]}
          >
            <AlertCircle size={18} color={palette.danger} />
            <Text style={[styles.errorText, { color: palette.danger }]}>{serverError}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <Controller
            control={control}
            name="identifier"
            render={({ field: { onChange, onBlur, value } }) => (
              <AppInput
                label="Email Address or Mobile Number"
                placeholder="Email or mobile number"
                autoCapitalize="none"
                autoComplete="username"
                keyboardType="email-address"
                value={value}
                onBlur={onBlur}
                onChangeText={(t) => {
                  setServerError('');
                  onChange(t);
                }}
                error={errors.identifier?.message}
                leftIcon={
                  typedIdentifier?.includes('@') ? (
                    <Mail size={18} color={palette.textMuted} />
                  ) : (
                    <User size={18} color={palette.textMuted} />
                  )
                }
              />
            )}
          />

          <View>
            <View style={styles.pwHeader}>
              <Text style={[styles.pwLabel, { color: palette.textSecondary }]}>Password</Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/(auth)/forgot-password',
                    params: {
                      email: typedIdentifier?.includes('@') ? typedIdentifier.trim() : '',
                    },
                  })
                }
              >
                <Text style={[styles.forgotLink, { color: palette.accent }]}>
                  Forgot password?
                </Text>
              </Pressable>
            </View>

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={(t) => {
                    setServerError('');
                    onChange(t);
                  }}
                  error={errors.password?.message}
                  leftIcon={<Lock size={18} color={palette.textMuted} />}
                  rightElement={
                    <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={8}>
                      {showPassword ? (
                        <EyeOff size={18} color={palette.textMuted} />
                      ) : (
                        <Eye size={18} color={palette.textMuted} />
                      )}
                    </Pressable>
                  }
                />
              )}
            />
          </View>

          <AppButton
            title="Sign In"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
            disabled={isDemoLoading}
            size="lg"
            fullWidth
            rightIcon={<ArrowRight size={18} color={palette.primaryText} />}
          />
        </View>

        <View style={styles.dividerRow}>
          <View style={[styles.line, { backgroundColor: palette.border }]} />
          <Text style={[styles.dividerLabel, { color: palette.textMuted }]}>or</Text>
          <View style={[styles.line, { backgroundColor: palette.border }]} />
        </View>

        <Pressable
          onPress={handleDemoConsultant}
          disabled={isSubmitting || isDemoLoading}
          style={({ pressed }) => [
            styles.demoCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
              opacity: pressed || isDemoLoading ? 0.78 : 1,
            },
          ]}
        >
          <View style={[styles.demoIcon, { backgroundColor: palette.surfaceSecondary }]}>
            <Briefcase size={18} color={palette.accent} />
          </View>
          <View style={styles.demoTextWrap}>
            <Text style={[styles.demoTitle, { color: palette.text }]}>
              {isDemoLoading ? 'Opening Demo Consultant...' : 'Try Demo Consultant Mode'}
            </Text>
            <Text style={[styles.demoSub, { color: palette.textMuted }]}>
              Explore consultant workspace &amp; live chat
            </Text>
          </View>
          <ArrowRight size={17} color={palette.textMuted} />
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
  topBrand: { marginBottom: 4 },
  brandHero: { minHeight: 206, borderRadius: 28, padding: 20, overflow: 'hidden' },
  brandGlow: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -48, top: -62, backgroundColor: 'rgba(94,234,212,0.18)' },
  brandCopy: { position: 'absolute', left: 20, bottom: 20, right: 20 },
  brandEyebrow: { color: '#5eead4', fontSize: 9.5, fontWeight: '900', letterSpacing: 1.2 },
  brandTitle: { color: '#ffffff', fontSize: 28, lineHeight: 31, fontWeight: '900', marginTop: 8, letterSpacing: -0.7 },
  brandSubtitle: { color: '#cbd5e1', fontSize: 12.5, lineHeight: 18, marginTop: 8, maxWidth: 250 },
  brandSparkle: { position: 'absolute', right: 22, top: 22 },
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
  modePillActive: {
    fontSize: 13,
    fontWeight: '800',
  },
  modePillInactive: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  form: {
    gap: 14,
  },
  pwHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  pwLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  line: {
    flex: 1,
    height: 1,
  },
  dividerLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  demoIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoTextWrap: {
    flex: 1,
  },
  demoTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  demoSub: {
    fontSize: 11.5,
    marginTop: 2,
  },
});
