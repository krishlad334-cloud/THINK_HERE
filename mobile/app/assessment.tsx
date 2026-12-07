import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  LogOut,
  RotateCcw,
  XCircle,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '@/components/AppButton';
import { OverThinkLogo } from '@/components/OverThinkLogo';
import { CONSULTANT_QUESTIONS, PASSING_THRESHOLD } from '@/constants/consultantExam';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';

export default function ConsultantAssessmentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { updateProfile, logout } = useAuth();
  const { showToast } = useToast();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [score, setScore] = useState(0);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalQuestions = CONSULTANT_QUESTIONS.length;
  const currentQ = CONSULTANT_QUESTIONS[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round((answeredCount / totalQuestions) * 100);

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    };
  }, []);

  const handleSelectOption = (optionId: string) => {
    if (isSubmitted) return;
    const idx = currentIndex;
    setAnswers((prev) => ({ ...prev, [currentQ.id]: optionId }));

    if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    autoAdvanceRef.current = setTimeout(() => {
      if (idx < totalQuestions - 1) {
        setCurrentIndex(idx + 1);
      } else {
        setShowReviewModal(true);
      }
    }, 280);
  };

  const handleSubmitTest = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const correctCount = CONSULTANT_QUESTIONS.reduce(
        (sum, q) => (answers[q.id] === q.correctAnswer ? sum + 1 : sum),
        0
      );
      const hasPassed = correctCount >= PASSING_THRESHOLD;

      const updated = await updateProfile({
        assessmentPassed: hasPassed,
        isVerified: hasPassed,
        assessmentScore: `${correctCount}/${totalQuestions}`,
      });

      if (!updated) {
        setShowReviewModal(false);
        return;
      }

      setScore(correctCount);
      setIsSubmitted(true);
      setShowReviewModal(false);

      if (hasPassed) {
        showToast(
          'Exam Passed!',
          `You answered ${correctCount}/${totalQuestions} correctly. Welcome to Consultant Workspace!`,
          'success'
        );
      } else {
        showToast(
          'Qualification Incomplete',
          `You scored ${correctCount}/${totalQuestions}. At least ${PASSING_THRESHOLD} right answers are required.`,
          'error'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setCurrentIndex(0);
    setIsSubmitted(false);
    setScore(0);
  };

  const passed = score >= PASSING_THRESHOLD;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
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
        <OverThinkLogo size="xs" />
        <Pressable
          onPress={() => logout('manual_logout')}
          style={[styles.signOutBtn, { backgroundColor: palette.dangerSoft }]}
        >
          <LogOut size={15} color={palette.danger} />
          <Text style={{ color: palette.danger, fontSize: 12, fontWeight: '800' }}>Sign Out</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 28 },
        ]}
      >
        {!isSubmitted ? (
          <>
            <View
              style={[
                styles.banner,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.bannerTitle, { color: palette.text }]}>
                Consultant Qualification Exam
              </Text>
              <Text style={[styles.bannerSub, { color: palette.textMuted }]}>
                Pass {PASSING_THRESHOLD} of {totalQuestions} questions to unlock the Consultant Workspace. Selecting an option auto-advances.
              </Text>
            </View>

            <View
              style={[
                styles.examCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View style={[styles.progressTrack, { backgroundColor: palette.surfaceSecondary }]}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progressPercent}%`, backgroundColor: palette.accent },
                  ]}
                />
              </View>

              <View style={styles.metaRow}>
                <View style={[styles.qBadge, { backgroundColor: palette.primary }]}>
                  <Text style={{ color: palette.primaryText, fontSize: 11.5, fontWeight: '800' }}>
                    Question {currentIndex + 1} of {totalQuestions}
                  </Text>
                </View>
                <View style={[styles.catBadge, { backgroundColor: palette.accentSoft }]}>
                  <Text style={{ color: palette.accentText, fontSize: 11, fontWeight: '700' }}>
                    {currentQ.category}
                  </Text>
                </View>
              </View>

              <Text style={[styles.questionText, { color: palette.text }]}>
                {currentQ.question}
              </Text>

              <View style={styles.optionsWrap}>
                {currentQ.options.map((opt) => {
                  const isSelected = answers[currentQ.id] === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => handleSelectOption(opt.id)}
                      style={[
                        styles.optionCard,
                        {
                          backgroundColor: isSelected ? palette.accentSoft : palette.surface,
                          borderColor: isSelected ? palette.accent : palette.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.optLetter,
                          {
                            backgroundColor: isSelected
                              ? palette.accent
                              : palette.surfaceSecondary,
                          },
                        ]}
                      >
                        {isSelected ? (
                          <Check size={15} color="#ffffff" />
                        ) : (
                          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12.5 }}>
                            {opt.id}
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.optText,
                          {
                            color: palette.text,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {opt.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.navRow}>
                <AppButton
                  title="Prev"
                  variant="outline"
                  disabled={currentIndex === 0}
                  onPress={() => setCurrentIndex((p) => Math.max(0, p - 1))}
                  leftIcon={<ArrowLeft size={16} color={palette.text} />}
                />
                <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>
                  {answeredCount}/{totalQuestions} answered
                </Text>
                {currentIndex < totalQuestions - 1 ? (
                  <AppButton
                    title="Next"
                    onPress={() => setCurrentIndex((p) => Math.min(totalQuestions - 1, p + 1))}
                    rightIcon={<ArrowRight size={16} color={BRAND_COLORS.brandCyanBright} />}
                  />
                ) : (
                  <AppButton
                    title="Submit Exam"
                    variant="accent"
                    onPress={() => setShowReviewModal(true)}
                    rightIcon={<CheckCircle2 size={16} color="#020617" />}
                  />
                )}
              </View>
            </View>
          </>
        ) : (
          <View
            style={[
              styles.resultCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View
              style={[
                styles.resultIcon,
                { backgroundColor: passed ? palette.successSoft : palette.dangerSoft },
              ]}
            >
              {passed ? (
                <Award size={40} color={palette.success} />
              ) : (
                <XCircle size={40} color={palette.danger} />
              )}
            </View>

            <Text style={[styles.resultTitle, { color: palette.text }]}>
              {passed ? 'Certification Passed!' : 'Qualification Incomplete'}
            </Text>
            <Text style={[styles.resultScore, { color: passed ? palette.success : palette.danger }]}>
              Score: {score} / {totalQuestions}
            </Text>
            <Text style={[styles.resultDesc, { color: palette.textMuted }]}>
              {passed
                ? 'You are now an OverThink Verified Consultant. You can accept client OverThinks and collaborate in 1-on-1 rooms.'
                : `You need at least ${PASSING_THRESHOLD} correct answers to certify. Review the standards below and retake anytime.`}
            </Text>

            {passed ? (
              <AppButton
                title="Enter Consultant Workspace"
                size="lg"
                fullWidth
                onPress={() => router.replace('/(tabs)')}
                rightIcon={<ArrowRight size={18} color={BRAND_COLORS.brandSecondary} />}
              />
            ) : (
              <AppButton
                title="Retake Qualification Exam"
                size="lg"
                fullWidth
                onPress={handleRetake}
                leftIcon={<RotateCcw size={17} color="#ffffff" />}
              />
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={showReviewModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowReviewModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: palette.text }]}>
              Submit Qualification Exam?
            </Text>
            <Text style={[styles.modalDesc, { color: palette.textMuted }]}>
              You have answered {answeredCount} of {totalQuestions} questions. At least{' '}
              {PASSING_THRESHOLD} correct answers are required to pass.
            </Text>
            <View style={styles.modalActions}>
              <AppButton
                title="Review"
                variant="outline"
                onPress={() => setShowReviewModal(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Submit Now"
                loading={isSubmitting}
                onPress={handleSubmitTest}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  scroll: {
    padding: 16,
    gap: 14,
  },
  banner: {
    padding: 16,
    borderRadius: RADII.xl,
    borderWidth: 1,
    gap: 4,
  },
  bannerTitle: { fontSize: 17, fontWeight: '900' },
  bannerSub: { fontSize: 12.5, lineHeight: 18 },
  examCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
    gap: 14,
  },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  qBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
  },
  questionText: {
    fontSize: 16.5,
    fontWeight: '800',
    lineHeight: 24,
  },
  optionsWrap: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
  },
  optLetter: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  resultCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  resultIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  resultScore: { fontSize: 18, fontWeight: '800' },
  resultDesc: { fontSize: 13.5, textAlign: 'center', lineHeight: 20, marginBottom: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 22,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalDesc: { fontSize: 13.5, lineHeight: 20 },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
});
