import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useApplyJobMutation, useSyncedJobs } from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { easyApplyContactSchema } from '@/utils/validation';

export default function EasyApplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { user } = useAuth();
  const jobs = useSyncedJobs();
  const applyJob = useApplyJobMutation();

  const job = jobs.find((j) => j.id === id) || null;
  const resumeProfile = user?.resumeProfile || null;

  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.mobile || '');
  const [city, setCity] = useState(user?.location || '');
  const [yearsExp, setYearsExp] = useState(
    resumeProfile?.experienceYears ? String(resumeProfile.experienceYears) : '3'
  );
  const [meetsQualification, setMeetsQualification] = useState<'Yes' | 'No'>('Yes');
  const [matchesWorkMode, setMatchesWorkMode] = useState<'Yes' | 'No'>('Yes');
  const [coverNote, setCoverNote] = useState('');
  const [followCompany, setFollowCompany] = useState(true);
  const [error, setError] = useState('');

  if (!job) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <Text style={{ color: palette.textMuted }}>Job listing not found.</Text>
        <AppButton title="Go Back" onPress={() => router.back()} style={{ marginTop: 12 }} />
      </View>
    );
  }

  const resumeLabel = resumeProfile ? resumeProfile.fileName : 'OverThink Verified Profile';

  const handleNext = () => {
    setError('');
    if (step === 1) {
      const parsed = easyApplyContactSchema.safeParse({ fullName, email, phone, city });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Please check contact fields.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      const parsedExp = Number(yearsExp);
      if (yearsExp === '' || Number.isNaN(parsedExp) || parsedExp < 0 || parsedExp > 50) {
        setError('Please enter valid years of relevant experience (0–50).');
        return;
      }
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    setError('');
    const payload = {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      resumeLabel,
      yearsExp: Number(yearsExp) || 0,
      meetsQualification,
      matchesWorkMode,
      coverNote: coverNote.trim(),
      followCompany,
      submittedAt: new Date().toISOString(),
    };
    try {
      const res = await applyJob.mutateAsync({ jobId: job.id, details: payload });
      if (res?.application) {
        setStep(4);
      } else {
        setError('Could not save application. You may have already applied.');
      }
    } catch {
      setError('Could not submit application right now.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
            Apply to {job.company}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5 }} numberOfLines={1}>
            {job.title}
          </Text>
        </View>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <X size={22} color={palette.textMuted} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        {step <= 3 ? (
          <View style={styles.progressRow}>
            {[1, 2, 3].map((idx) => (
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
          <View style={[styles.errBox, { backgroundColor: palette.dangerSoft, borderColor: palette.danger }]}>
            <Text style={{ color: palette.danger, fontSize: 12.5, fontWeight: '700' }}>{error}</Text>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.stepHeading, { color: palette.text }]}>
              Step 1: Contact Information
            </Text>
            <AppInput label="Full Name *" value={fullName} onChangeText={setFullName} />
            <AppInput
              label="Email Address *"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <AppInput label="Phone Number *" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
            <AppInput label="City / Location" value={city} onChangeText={setCity} />
            <AppButton
              title="Continue to Questions"
              onPress={handleNext}
              fullWidth
              rightIcon={<ArrowRight size={17} color={BRAND_COLORS.brandSecondary} />}
            />
          </View>
        ) : step === 2 ? (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.stepHeading, { color: palette.text }]}>
              Step 2: Resume &amp; Screening
            </Text>

            <View style={[styles.resumePill, { backgroundColor: palette.accentSoft }]}>
              <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                Attached Profile: {resumeLabel}
              </Text>
            </View>

            <AppInput
              label="Years of Relevant Experience *"
              keyboardType="numeric"
              value={yearsExp}
              onChangeText={setYearsExp}
            />

            <View style={{ gap: 6 }}>
              <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                Do you meet the core role qualifications?
              </Text>
              <View style={styles.toggleRow}>
                {(['Yes', 'No'] as const).map((val) => (
                  <Pressable
                    key={val}
                    onPress={() => setMeetsQualification(val)}
                    style={[
                      styles.choiceBtn,
                      {
                        backgroundColor:
                          meetsQualification === val ? palette.primary : palette.surfaceSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: meetsQualification === val ? '#ffffff' : palette.text,
                        fontWeight: '700',
                      }}
                    >
                      {val}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '700' }}>
                Comfortable with {job.location} ({job.type})?
              </Text>
              <View style={styles.toggleRow}>
                {(['Yes', 'No'] as const).map((val) => (
                  <Pressable
                    key={val}
                    onPress={() => setMatchesWorkMode(val)}
                    style={[
                      styles.choiceBtn,
                      {
                        backgroundColor:
                          matchesWorkMode === val ? palette.primary : palette.surfaceSecondary,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: matchesWorkMode === val ? '#ffffff' : palette.text,
                        fontWeight: '700',
                      }}
                    >
                      {val}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <AppInput
              label="Cover Note (Optional)"
              placeholder="Briefly highlight relevant impact or projects..."
              multiline
              value={coverNote}
              onChangeText={setCoverNote}
            />

            <View style={styles.btnRow}>
              <AppButton
                title="Back"
                variant="outline"
                onPress={() => setStep(1)}
                leftIcon={<ArrowLeft size={16} color={palette.text} />}
              />
              <AppButton
                title="Review Application"
                onPress={handleNext}
                style={{ flex: 1 }}
                rightIcon={<ArrowRight size={16} color={BRAND_COLORS.brandSecondary} />}
              />
            </View>
          </View>
        ) : step === 3 ? (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.stepHeading, { color: palette.text }]}>
              Step 3: Review &amp; Submit
            </Text>
            <View style={[styles.reviewBox, { backgroundColor: palette.surfaceSecondary }]}>
              <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>
                {fullName}
              </Text>
              <Text style={{ color: palette.textSecondary, fontSize: 12.5 }}>
                {email} • {phone}
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Resume: {resumeLabel} • {yearsExp} yrs experience
              </Text>
            </View>

            <View style={styles.followRow}>
              <Text style={{ flex: 1, color: palette.text, fontSize: 13, fontWeight: '600' }}>
                Follow {job.company} for future openings
              </Text>
              <Switch
                value={followCompany}
                onValueChange={setFollowCompany}
                trackColor={{ false: palette.border, true: palette.accent }}
              />
            </View>

            <View style={styles.btnRow}>
              <AppButton
                title="Back"
                variant="outline"
                onPress={() => setStep(2)}
                leftIcon={<ArrowLeft size={16} color={palette.text} />}
              />
              <AppButton
                title="Submit Application"
                loading={applyJob.isPending}
                onPress={handleSubmit}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.successCard, { backgroundColor: palette.card, borderColor: palette.success }]}>
            <CheckCircle2 size={48} color={palette.success} />
            <Text style={[styles.successTitle, { color: palette.text }]}>
              Application Submitted!
            </Text>
            <Text style={{ color: palette.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
              Your application for {job.title} at {job.company} has been saved permanently in your OverThink account.
            </Text>
            <AppButton title="Done" onPress={() => router.back()} fullWidth />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: '900' },
  scroll: { padding: 16, gap: 14 },
  progressRow: { flexDirection: 'row', gap: 8 },
  progressBar: { flex: 1, height: 5, borderRadius: 99 },
  errBox: { padding: 12, borderRadius: RADII.md, borderWidth: 1 },
  card: { borderRadius: RADII.xl, borderWidth: 1, padding: 16, gap: 13 },
  stepHeading: { fontSize: 16, fontWeight: '900' },
  resumePill: { padding: 10, borderRadius: RADII.md },
  toggleRow: { flexDirection: 'row', gap: 10 },
  choiceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  reviewBox: { padding: 14, borderRadius: RADII.md, gap: 4 },
  followRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  successCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  successTitle: { fontSize: 20, fontWeight: '900' },
});
