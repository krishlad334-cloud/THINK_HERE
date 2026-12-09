import { zodResolver } from '@hookform/resolvers/zod';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Paperclip,
  X,
} from 'lucide-react-native';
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
import { MAX_UPLOAD_BYTES, THOUGHT_CATEGORIES, TOPIC_SUGGESTIONS } from '@/constants/config';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useSubmitThoughtMutation } from '@/hooks/useWorkspaceData';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Attachment } from '@/types';
import { newThoughtSchema } from '@/utils/validation';

const URGENCY_OPTIONS = [
  { value: 'Standard', label: 'Standard (24h Window)' },
  { value: 'Priority', label: 'Priority (Fast Track)' },
  { value: 'Urgent', label: 'High (Urgent Expedited)' },
] as const;

export default function NewThoughtScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { showToast } = useToast();
  const {
    preferredConsultant,
    setPreferredConsultant,
    pendingDraftThought,
    setPendingDraftThought,
  } = useAuth();

  const submitThought = useSubmitThoughtMutation();

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(newThoughtSchema),
    defaultValues: {
      title: pendingDraftThought ? pendingDraftThought.slice(0, 80) : '',
      description: pendingDraftThought || '',
      category: 'Career & Jobs',
      urgency: 'Standard' as 'Standard' | 'Priority' | 'Urgent',
    },
  });

  useEffect(() => {
    if (pendingDraftThought) {
      setPendingDraftThought('');
    }
  }, [pendingDraftThought, setPendingDraftThought]);

  const selectedCategory = useWatch({ control, name: 'category' });
  const selectedUrgency = useWatch({ control, name: 'urgency' });

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Permission Needed', 'Please allow photo access to attach images.', 'warning');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (res.canceled || !res.assets?.[0]?.base64) return;

    const asset = res.assets[0];
    setIsUploading(true);
    try {
      const uploaded = await uploadBase64Attachment({
        name: asset.fileName || `image_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        sizeBytes: asset.fileSize,
        base64: asset.base64!,
      });
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err: any) {
      showToast('Upload Failed', err?.message || 'Could not upload image.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handlePickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'application/msword', '*/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const doc = res.assets[0];
    if (doc.size && doc.size > MAX_UPLOAD_BYTES) {
      showToast('File Too Large', `"${doc.name}" exceeds the 5 MB limit.`, 'error');
      return;
    }

    setIsUploading(true);
    try {
      const base64 = await new File(doc.uri).base64();
      const uploaded = await uploadBase64Attachment({
        name: doc.name,
        mimeType: doc.mimeType || 'application/octet-stream',
        sizeBytes: doc.size,
        base64,
      });
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err: any) {
      showToast('Upload Failed', err?.message || 'Could not upload document.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = async (values: any) => {
    const created = await submitThought.mutateAsync({
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      urgency: values.urgency,
      attachments,
      tags: preferredConsultant?.name
        ? [values.category, `Requested: ${preferredConsultant.name}`]
        : undefined,
    });

    if (created) {
      setPreferredConsultant(null);
      router.replace(`/thought/${created.id}`);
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
          <Text style={[styles.headerTitle, { color: palette.text }]}>New Thought &amp; Chat</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
            Share your challenge and attach files for a specialist
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setPreferredConsultant(null);
            router.back();
          }}
          hitSlop={8}
        >
          <X size={22} color={palette.textMuted} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        {preferredConsultant ? (
          <View
            style={[
              styles.prefBanner,
              { backgroundColor: palette.accentSoft, borderColor: palette.accent },
            ]}
          >
            <Text style={{ flex: 1, color: palette.text, fontSize: 12.5, fontWeight: '600' }}>
              Preferred specialist:{' '}
              <Text style={{ fontWeight: '900' }}>{preferredConsultant.name}</Text>
            </Text>
            <Pressable onPress={() => setPreferredConsultant(null)}>
              <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '800' }}>Clear</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            Quick Topic Starters (Optional)
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {TOPIC_SUGGESTIONS.slice(0, 4).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  setValue('title', item.label);
                  setValue('category', item.category);
                  setValue('description', item.prompt);
                }}
                style={[
                  styles.starterChip,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, value } }) => (
            <AppInput
              label="OverThink Title *"
              placeholder="e.g. Looking for a job in IT, not getting interview calls..."
              value={value}
              onChangeText={onChange}
              error={errors.title?.message as string | undefined}
            />
          )}
        />

        <View style={{ gap: 8 }}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Category *</Text>
          <View style={styles.catGrid}>
            {THOUGHT_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setValue('category', cat)}
                  style={[
                    styles.catBtn,
                    {
                      backgroundColor: active ? palette.primary : palette.card,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? palette.primaryText : palette.textSecondary,
                      textAlign: 'center',
                    }}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, value } }) => (
            <AppInput
              label="Problem Description & Details *"
              placeholder="What have you tried, blockers, target outcome, or context..."
              multiline
              numberOfLines={5}
              value={value}
              onChangeText={onChange}
              error={errors.description?.message as string | undefined}
              style={{ minHeight: 120 }}
            />
          )}
        />

        <View style={{ gap: 8 }}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Priority Level</Text>
          <View style={styles.urgencyRow}>
            {URGENCY_OPTIONS.map((opt) => {
              const active = selectedUrgency === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setValue('urgency', opt.value)}
                  style={[
                    styles.urgencyChip,
                    {
                      backgroundColor: active ? palette.accentSoft : palette.card,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? palette.accentText : palette.textSecondary,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <View style={styles.attachHeader}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              Attachments (Optional)
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={handlePickImage} style={styles.attachAction}>
                <ImageIcon size={15} color={palette.accent} />
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                  Image
                </Text>
              </Pressable>
              <Pressable onPress={handlePickDocument} style={styles.attachAction}>
                <Paperclip size={15} color={palette.accent} />
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                  Document
                </Text>
              </Pressable>
            </View>
          </View>

          {attachments.map((att) => (
            <View
              key={att.id}
              style={[
                styles.attItem,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <FileText size={16} color={palette.accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>
                  {att.name}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 10.5 }}>{att.size}</Text>
              </View>
              <Pressable
                onPress={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
              >
                <X size={16} color={palette.danger} />
              </Pressable>
            </View>
          ))}
        </View>

        <AppButton
          title={
            isUploading
              ? 'Uploading Attachment...'
              : submitThought.isPending
                ? 'Sending...'
                : 'Share & Start Consultation'
          }
          loading={submitThought.isPending || isUploading}
          size="lg"
          fullWidth
          onPress={handleSubmit(onSubmit)}
          rightIcon={<ArrowRight size={17} color={BRAND_COLORS.brandSecondary} />}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '900' },
  scroll: { padding: 16, gap: 16 },
  prefBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 8,
  },
  sectionLabel: { fontSize: 12, fontWeight: '700' },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catBtn: {
    width: '48.5%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  urgencyRow: { gap: 8 },
  urgencyChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  attachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attachAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  attItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  starterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
});
