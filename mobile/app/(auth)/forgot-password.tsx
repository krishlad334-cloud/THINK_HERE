import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  X,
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
import { PasswordStrengthMeter } from '@/components/PasswordStrengthMeter';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { forgotPasswordStep1Schema, forgotPasswordStep2Schema } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { palette } = useTheme();
  const { resetPassword } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(params.email || '');
  const [mobile, setMobile] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleStep1Next = () => {
    setError('');
    const parsed = forgotPasswordStep1Schema.safeParse({ email, mobile });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your email and mobile number.');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setError('');
    const parsed = forgotPasswordStep2Schema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Please check your new password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await resetPassword({
        email: email.trim().toLowerCase(),
        mobile: mobile.replace(/\D/g, ''),
        newPassword,
      });
      if (!res?.success) {
        setError(res?.error || 'Could not reset password. Please verify your details.');
        return;
      }
      setSuccessMsg(
        res.message || 'Password updated successfully. You can now sign in with your new password.'
      );
      showToast('Password Reset', 'Your password has been updated.', 'success');
    } finally {
      setIsSubmitting(false);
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
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: palette.text }]}>Reset Your Password</Text>
              {!successMsg ? (
                <View style={[styles.stepBadge, { backgroundColor: palette.accentSoft }]}>
                  <Text style={{ color: palette.accentText, fontSize: 11, fontWeight: '800' }}>
                    Step {step} of 2
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.sub, { color: palette.textMuted }]}>
              {step === 1
                ? 'Verify your registered email and mobile number.'
                : 'Choose a strong new password for your OverThink account.'}
            </Text>
          </View>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={8}>
            <X size={20} color={palette.textMuted} />
          </Pressable>
        </View>

        {!successMsg ? (
          <View style={styles.progressRow}>
            {[1, 2].map((idx) => (
              <View
                key={idx}
                style={[
                  styles.progressBar,
                  { backgroundColor: step >= idx ? palette.accent : palette.border },
                ]}
              />
            ))}
          </View>
        ) : null}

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

        {successMsg ? (
          <View style={styles.section}>
            <View
              style={[
                styles.successBox,
                { backgroundColor: palette.successSoft, borderColor: palette.success },
              ]}
            >
              <CheckCircle2 size={20} color={palette.success} />
              <Text style={[styles.successText, { color: palette.text }]}>{successMsg}</Text>
            </View>
            <AppButton
              title="Return to Sign In"
              onPress={() => router.back()}
              size="lg"
              fullWidth
            />
          </View>
        ) : step === 1 ? (
          <View style={styles.section}>
            <AppInput
              label="Registered Email Address"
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

            <AppInput
              label="Registered Mobile Number"
              placeholder="10 to 15 digit registered mobile"
              keyboardType="phone-pad"
              value={mobile}
              onChangeText={(t) => {
                setMobile(t);
                setError('');
              }}
              leftIcon={<Phone size={18} color={palette.textMuted} />}
            />

            <View
              style={[
                styles.infoBox,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              <ShieldCheck size={16} color={palette.accent} />
              <Text style={[styles.infoText, { color: palette.textSecondary }]}>
                Your email and mobile number are matched securely on the server before updating your password.
              </Text>
            </View>

            <View style={styles.btnRow}>
              <AppButton title="Cancel" variant="outline" onPress={() => router.back()} />
              <AppButton
                title="Continue"
                onPress={handleStep1Next}
                style={{ flex: 1 }}
                rightIcon={<ArrowRight size={17} color={BRAND_COLORS.brandSecondary} />}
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
              <Text style={[styles.summaryEmail, { color: palette.text }]}>
                {email.trim().toLowerCase()}
              </Text>
              <Pressable
                onPress={() => {
                  setError('');
                  setStep(1);
                }}
              >
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>Edit</Text>
              </Pressable>
            </View>

            <AppInput
              label="New Password (Min 8 Characters)"
              placeholder="At least 8 characters"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={newPassword}
              onChangeText={(t) => {
                setNewPassword(t);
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

            <PasswordStrengthMeter password={newPassword} />

            <AppInput
              label="Confirm New Password"
              placeholder="Re-enter new password"
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              value={confirmPassword}
              onChangeText={(t) => {
                setConfirmPassword(t);
                setError('');
              }}
              leftIcon={<Lock size={18} color={palette.textMuted} />}
              rightElement={
                <Pressable onPress={() => setShowConfirm((p) => !p)}>
                  {showConfirm ? (
                    <EyeOff size={18} color={palette.textMuted} />
                  ) : (
                    <Eye size={18} color={palette.textMuted} />
                  )}
                </Pressable>
              }
            />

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
                title="Update Password"
                onPress={handleSubmit}
                loading={isSubmitting}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
  },
  stepBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sub: {
    fontSize: 13,
    marginTop: 4,
  },
  closeBtn: {
    padding: 6,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
  },
  progressBar: {
    flex: 1,
    height: 4,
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
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  successText: { flex: 1, fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  infoText: { flex: 1, fontSize: 12, lineHeight: 17 },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  summaryEmail: { fontSize: 13, fontWeight: '700' },
});
