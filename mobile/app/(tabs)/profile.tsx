import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  Bell,
  Bookmark,
  ChevronRight,
  Languages,
  LogOut,
  Moon,
  PhoneCall,
  Pencil,
  Save,
  Shield,
  ShieldCheck,
  Sun,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import type { AlertButton } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { AppHeader } from '@/components/AppHeader';
import { AppInput } from '@/components/AppInput';
import { ConsultantPortfolioSection } from '@/components/ConsultantPortfolioSection';
import { UserAvatar } from '@/components/UserAvatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useThoughtsQuery } from '@/hooks/useWorkspaceData';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { UserPreferences } from '@/types';
import { isClientThought, isConsultantThought } from '@/utils/thoughtFilters';
import { profileSettingsSchema } from '@/utils/validation';

export default function ProfileTab() {
  const router = useRouter();
  const { palette, isDark, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { user, role, updateProfile, logout } = useAuth();
  const { showToast } = useToast();
  const { data: thoughts = [] } = useThoughtsQuery();

  const [isSaving, setIsSaving] = useState(false);
  const [prefOverrides, setPrefOverrides] = useState<Partial<UserPreferences>>({});

  const inPlatformMasking =
    prefOverrides.inPlatformMasking ?? user?.preferences?.inPlatformMasking ?? true;
  const timerAlerts =
    prefOverrides.timerAlerts ?? user?.preferences?.timerAlerts ?? true;
  const emailNotifications =
    prefOverrides.emailNotifications ?? user?.preferences?.emailNotifications ?? true;

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSettingsSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      mobile: user?.mobile || '',
      title: user?.headline || user?.title || '',
      location: user?.location || '',
      bio: user?.bio || '',
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name || '',
        email: user.email || '',
        mobile: user.mobile || '',
        title: user.headline || user.title || '',
        location: user.location || '',
        bio: user.bio || '',
      });
    }
  }, [user, reset]);

  const userThoughts = thoughts.filter((t) =>
    role === 'consultant' ? isConsultantThought(t, user) : isClientThought(t, user)
  );
  const solutionsCount = userThoughts.filter(
    (t) => t.status === 'resolved' || t.status === 'answered' || t.solutions?.length > 0
  ).length;

  const isConsultant = role === 'consultant' || role === 'admin';
  const isVerified = Boolean(user?.assessmentPassed || user?.isVerified);

  const handlePickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast('Permission Needed', 'Please allow photo library access to upload an avatar.', 'warning');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        showToast('Image Error', 'Could not read selected image data.', 'error');
        return;
      }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      await updateProfile({ avatar: dataUrl, profileImage: dataUrl });
    } catch (error: any) {
      showToast('Image Error', error?.message || 'Could not upload photo.', 'error');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showToast('Permission Needed', 'Please allow camera access to take a profile photo.', 'warning');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        showToast('Image Error', 'Could not read captured image data.', 'error');
        return;
      }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      await updateProfile({ avatar: dataUrl, profileImage: dataUrl });
    } catch (error: any) {
      showToast('Camera Error', error?.message || 'Could not take a profile photo.', 'error');
    }
  };

  const handleRemovePhoto = async () => {
    try {
      await updateProfile({ avatar: '', profileImage: '' });
    } catch (error: any) {
      showToast('Update Failed', error?.message || 'Could not delete profile photo.', 'error');
    }
  };

  const promptPhotoOptions = () => {
    const options: AlertButton[] = [
      { text: 'Change picture', onPress: () => void handlePickPhoto() },
      { text: 'Take photo', onPress: () => void handleTakePhoto() },
    ];
    if (user?.avatar || user?.profileImage) {
      options.push({
        text: 'Delete photo',
        style: 'destructive',
        onPress: () => void handleRemovePhoto(),
      });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Edit profile photo', 'Choose an option', options);
  };

  const onSubmitProfile = async (values: any) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await updateProfile({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        mobile: (values.mobile || '').replace(/\D/g, ''),
        title: (values.title || '').trim(),
        headline: (values.title || '').trim(),
        location: (values.location || '').trim(),
        bio: (values.bio || '').trim(),
        preferences: {
          inPlatformMasking,
          timerAlerts,
          emailNotifications,
        },
      });
    } finally {
      setIsSaving(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of OverThink?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout('manual_logout') },
    ]);
  };

  if (!user) return null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.flex, { backgroundColor: palette.background }]}
    >
      <AppHeader title={t('profileTitle')} />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Profile Hero Card */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarWrap}>
              <UserAvatar src={user.avatar || user.profileImage} name={user.name} role={role} size="2xl" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile photo"
                onPress={promptPhotoOptions}
                style={[styles.camBtn, { backgroundColor: palette.primary }]}
              >
                <Pencil size={12} color={BRAND_COLORS.brandSecondary} />
              </Pressable>
            </View>

            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.nameRow}>
                <Text style={[styles.userName, { color: palette.text }]}>{user.name}</Text>
                {isConsultant && isVerified ? <VerifiedBadge size="sm" /> : null}
              </View>
              <Text style={{ color: palette.textMuted, fontSize: 12.5 }}>{user.email}</Text>
              <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                {isConsultant
                  ? isVerified
                    ? 'Verified Consultant'
                    : 'Verification Pending'
                  : 'Client Account'}
              </Text>
            </View>
          </View>

          <View style={[styles.statsBar, { borderTopColor: palette.borderSubtle }]}>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: palette.text }]}>{userThoughts.length}</Text>
              <Text style={[styles.statLbl, { color: palette.textMuted }]}>Thoughts</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: palette.accent }]}>{solutionsCount}</Text>
              <Text style={[styles.statLbl, { color: palette.textMuted }]}>Solutions</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={[styles.statVal, { color: palette.text }]}>
                {userThoughts.filter((t) => t.status === 'pending' || t.status === 'accepted' || t.status === 'in_progress').length}
              </Text>
              <Text style={[styles.statLbl, { color: palette.textMuted }]}>Active</Text>
            </View>
          </View>
        </View>

        {/* Quick Navigation & Tools */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border, padding: 8 }]}>
          <View style={styles.menuRow}>
            {isDark ? (
              <Sun size={18} color={BRAND_COLORS.accentYellow} />
            ) : (
              <Moon size={18} color={palette.accent} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuLabel, { color: palette.text }]}>{t('darkMode')}</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                {isDark ? 'Dark theme enabled' : 'Light theme enabled'}
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>

          <View style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle }]}>
            <Languages size={18} color={palette.accent} />
            <Text style={[styles.menuLabel, { color: palette.text }]}>{t('languageLabel')}</Text>
            <View
              style={[
                styles.langSwitch,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              {(['en', 'hi'] as const).map((lang) => {
                const active = language === lang;
                return (
                  <Pressable
                    key={lang}
                    onPress={() => setLanguage(lang)}
                    style={[
                      styles.langPill,
                      active && { backgroundColor: palette.primary },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '800',
                        color: active ? palette.primaryText : palette.textSecondary,
                      }}
                    >
                      {lang === 'en' ? 'EN' : 'हिंदी'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/calls')}
            style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle }]}
          >
            <PhoneCall size={18} color={palette.accent} />
            <Text style={[styles.menuLabel, { color: palette.text }]}>{t('callHistory')}</Text>
            <ChevronRight size={17} color={palette.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/notifications')}
            style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle }]}
          >
            <Bell size={18} color={palette.accent} />
            <Text style={[styles.menuLabel, { color: palette.text }]}>{t('notifications')}</Text>
            <ChevronRight size={17} color={palette.textMuted} />
          </Pressable>

          {!isConsultant ? (
            <Pressable
              onPress={() => router.push('/saved-solutions')}
              style={[styles.menuRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle }]}
            >
              <Bookmark size={18} color={BRAND_COLORS.accentYellow} />
              <Text style={[styles.menuLabel, { color: palette.text }]}>{t('savedSolutions')}</Text>
              <ChevronRight size={17} color={palette.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Consultant Portfolio Sections */}
        {isConsultant ? (
          <ConsultantPortfolioSection
            user={user}
            onSaveSection={updateProfile}
            isSaving={isSaving}
          />
        ) : null}

        {/* Personal Profile Form */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Personal Profile Information
          </Text>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Full Name"
                value={value}
                onChangeText={onChange}
                error={errors.name?.message as string | undefined}
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                error={errors.email?.message as string | undefined}
              />
            )}
          />

          <Controller
            control={control}
            name="mobile"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Mobile Number"
                keyboardType="phone-pad"
                value={value}
                onChangeText={onChange}
                error={errors.mobile?.message as string | undefined}
              />
            )}
          />

          <Controller
            control={control}
            name="title"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Headline / Role"
                placeholder="e.g. Startup Founder or Cloud Architect"
                value={value}
                onChangeText={onChange}
              />
            )}
          />

          <Controller
            control={control}
            name="location"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Location"
                placeholder="e.g. Mumbai, India"
                value={value}
                onChangeText={onChange}
              />
            )}
          />

          <Controller
            control={control}
            name="bio"
            render={({ field: { onChange, value } }) => (
              <AppInput
                label="Bio & Focus Areas"
                placeholder="Tell consultants or clients about your background..."
                multiline
                value={value}
                onChangeText={onChange}
              />
            )}
          />
        </View>

        {/* Privacy Safeguards */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.privacyHead}>
            <Shield size={18} color={palette.accent} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Privacy &amp; Notification Settings
            </Text>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>In-Platform Masking</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                Mask personal emails and phone numbers during consultation chat.
              </Text>
            </View>
            <Switch
              value={inPlatformMasking}
              onValueChange={(v) => setPrefOverrides((p) => ({ ...p, inPlatformMasking: v }))}
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>

          <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle, paddingTop: 10 }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>24-Hour Timer Alerts</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                Receive alerts 2 hours prior to the 24-hour SLA deadline.
              </Text>
            </View>
            <Switch
              value={timerAlerts}
              onValueChange={(v) => setPrefOverrides((p) => ({ ...p, timerAlerts: v }))}
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>

          <View style={[styles.switchRow, { borderTopWidth: 1, borderTopColor: palette.borderSubtle, paddingTop: 10 }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchLabel, { color: palette.text }]}>
                Email Updates &amp; Roadmap Delivery
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>
                Receive deliverables directly to your registered email.
              </Text>
            </View>
            <Switch
              value={emailNotifications}
              onValueChange={(v) => setPrefOverrides((p) => ({ ...p, emailNotifications: v }))}
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>

          <AppButton
            title={isSaving ? 'Saving Settings...' : 'Save Settings'}
            loading={isSaving}
            fullWidth
            onPress={handleSubmit(onSubmitProfile)}
            leftIcon={<Save size={16} color={BRAND_COLORS.brandSecondary} />}
            style={{ marginTop: 6 }}
          />
        </View>

        {/* Privacy Guarantee */}
        <View
          style={[
            styles.guaranteeBox,
            { backgroundColor: palette.accentSoft, borderColor: palette.accent },
          ]}
        >
          <ShieldCheck size={18} color={palette.accent} />
          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 12, lineHeight: 17 }}>
            Your real contact details remain strictly shielded. All communication stays inside OverThink encrypted consultation channels.
          </Text>
        </View>

        <AppButton
          title="Sign Out of OverThink"
          variant="danger"
          fullWidth
          onPress={confirmLogout}
          leftIcon={<LogOut size={16} color={palette.danger} />}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarWrap: {
    position: 'relative',
  },
  camBtn: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: { fontSize: 18, fontWeight: '900' },
  statsBar: {
    flexDirection: 'row',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: { fontSize: 18, fontWeight: '900' },
  statLbl: { fontSize: 11, fontWeight: '700' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  langSwitch: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 10,
    borderWidth: 1,
    gap: 2,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  privacyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  guaranteeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
});
