import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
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
import { SAMPLE_RESUMES } from '@/constants/resumeTaxonomy';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { useSyncedJobs } from '@/hooks/useWorkspaceData';
import { RADII } from '@/theme/tokens';
import { analyzeResumeText, rankJobsByResume } from '@/utils/resumeAnalyzer';

export default function ResumeAnalyzerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const jobs = useSyncedJobs();

  const [pastedText, setPastedText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const resumeProfile = user?.resumeProfile || null;

  const recommendedJobs = useMemo(() => {
    if (!resumeProfile) return [];
    return rankJobsByResume(jobs, resumeProfile).filter((j) => j.isRecommended);
  }, [jobs, resumeProfile]);

  const runAnalysis = async (
    text: string,
    meta: { fileName?: string; fileSizeLabel?: string; warning?: string } = {}
  ) => {
    if (!text.trim()) {
      showToast('Empty Resume', 'Please paste resume text or select a sample/file.', 'warning');
      return;
    }
    setIsAnalyzing(true);
    try {
      const profile = analyzeResumeText(text, meta);
      const updated = await updateProfile({ resumeProfile: profile });
      if (updated) {
        showToast(
          'Resume Analyzed & Saved',
          `Detected ${profile.skills.length} skills & matched roles in ${profile.primaryIndustry}.`,
          'success'
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['text/plain', 'application/pdf', '*/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const doc = res.assets[0];
    setIsAnalyzing(true);
    try {
      let text = '';
      let warning = '';
      if (doc.name.toLowerCase().endsWith('.txt') || doc.mimeType?.startsWith('text/')) {
        text = await new File(doc.uri).text();
      } else {
        const raw = await new File(doc.uri).text().catch(() => '');
        // Extract literal PDF text operators `( ... )` and filter out PDF structure keywords.
        const pdfLiterals = Array.from(raw.matchAll(/\(([^()\\]{3,160})\)/g))
          .map((m) => m[1])
          .filter((s) => /[a-zA-Z]{2,}/.test(s) && !/^(Type|Font|Page|Catalog|Filter|FlateDecode|Length)/i.test(s))
          .join(' ');
        const cleanedAscii = raw
          .replace(/[^\x20-\x7E\r\n]/g, ' ')
          .replace(/\b(obj|endobj|stream|endstream|xref|trailer|startxref|FlateDecode|ASCII85Decode|FontDescriptor|MediaBox|Resources|Contents|Parent|Kids|Count)\b/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        const candidate = pdfLiterals.length >= 60 ? pdfLiterals : cleanedAscii;
        const readableWords = candidate.match(/[a-zA-Z]{3,}/g) || [];
        if (readableWords.length >= 12) {
          text = candidate;
        } else {
          text = doc.name;
          warning =
            'This compressed/scanned PDF could not be decoded on-device. Paste your resume text below for exact skill matching.';
        }
      }
      await runAnalysis(text, {
        fileName: doc.name,
        fileSizeLabel: doc.size ? `${Math.max(1, Math.round(doc.size / 1024))} KB` : '1 KB',
        warning,
      });
    } catch {
      showToast('Scan Failed', 'Could not read that file. Try pasting your resume text.', 'error');
      setIsAnalyzing(false);
    }
  };

  const handleClear = async () => {
    await updateProfile({ resumeProfile: null });
    setPastedText('');
    showToast('Resume Removed', 'Showing all multi-industry opportunities.', 'info');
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
            paddingTop: insets.top + 8,
            backgroundColor: palette.surface,
            borderBottomColor: palette.border,
          },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={20} color={palette.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: palette.text }]}>Resume Analyzer</Text>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>
            Smart skill extraction across 21 industries
          </Text>
        </View>
        {resumeProfile ? (
          <Pressable onPress={handleClear} hitSlop={8}>
            <Trash2 size={19} color={palette.danger} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        {resumeProfile ? (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.accent }]}>
            <View style={styles.profileTop}>
              <CheckCircle2 size={20} color={palette.accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 15, fontWeight: '900' }}>
                  {resumeProfile.fileName}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                  {resumeProfile.seniorityLevel} • {resumeProfile.experienceYears} yrs exp •{' '}
                  {resumeProfile.primaryIndustry}
                </Text>
              </View>
            </View>

            {resumeProfile.warning ? (
              <Text style={{ color: palette.warning, fontSize: 11.5, lineHeight: 16 }}>
                {resumeProfile.warning}
              </Text>
            ) : null}

            <View style={styles.chipsWrap}>
              {resumeProfile.skills.slice(0, 8).map((s, idx) => (
                <View
                  key={idx}
                  style={[styles.skillPill, { backgroundColor: palette.surfaceSecondary }]}
                >
                  <Text style={{ color: palette.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                    {s}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '700', marginTop: 4 }}>
              Matched Roles ({recommendedJobs.length})
            </Text>

            {recommendedJobs.slice(0, 6).map((job) => (
              <Pressable
                key={job.id}
                onPress={() => router.push(`/jobs/apply/${job.id}`)}
                style={[
                  styles.jobMini,
                  { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                    {job.title}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                    {job.company} · {job.industry}
                  </Text>
                </View>
                <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                  {job.matchPercentage}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Upload Resume File</Text>
          <AppButton
            title={isAnalyzing ? 'Scanning Resume...' : 'Choose TXT / PDF / DOCX File'}
            loading={isAnalyzing}
            onPress={handlePickFile}
            fullWidth
            leftIcon={<Upload size={17} color={palette.primaryText} />}
          />

          <AppInput
            label="Or Paste Resume Text"
            placeholder="Paste your skills, work history, education, and career summary..."
            multiline
            numberOfLines={6}
            value={pastedText}
            onChangeText={setPastedText}
            style={{ minHeight: 130 }}
          />

          <AppButton
            title="Analyze Pasted Resume"
            variant="accent"
            loading={isAnalyzing}
            disabled={!pastedText.trim()}
            onPress={() => runAnalysis(pastedText, { fileName: 'Pasted_Resume.txt' })}
            fullWidth
            leftIcon={
              <CheckCircle2
                size={16}
                color={palette.mode === 'dark' ? '#09090f' : '#ffffff'}
              />
            }
          />
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Try Sample Multi-Industry Resumes
          </Text>
          {SAMPLE_RESUMES.map((sample) => (
            <Pressable
              key={sample.id}
              onPress={() =>
                runAnalysis(sample.text, {
                  fileName: sample.fileName,
                  fileSizeLabel: `${Math.max(1, Math.round(sample.text.length / 1024))} KB`,
                })
              }
              style={[
                styles.sampleRow,
                { backgroundColor: palette.surfaceSecondary, borderColor: palette.border },
              ]}
            >
              <FileText size={16} color={palette.accent} />
              <Text style={{ flex: 1, color: palette.text, fontSize: 12.5, fontWeight: '700' }}>
                {sample.label}
              </Text>
              <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '800' }}>
                Scan →
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: { padding: 6 },
  title: { fontSize: 18, fontWeight: '900' },
  scroll: { padding: 16, gap: 14 },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  jobMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  matchPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
});
