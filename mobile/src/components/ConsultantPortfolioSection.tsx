import { Award, Briefcase, DollarSign, GraduationCap, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { useTheme } from '@/contexts/ThemeContext';
import { RADII } from '@/theme/tokens';
import { User } from '@/types';

export function ConsultantPortfolioSection({
  user,
  onSaveSection,
  isSaving,
}: {
  user: User;
  onSaveSection: (updates: Record<string, any>) => Promise<User | null>;
  isSaving: boolean;
}) {
  const { palette } = useTheme();
  const [activeAdder, setActiveAdder] = useState<string | null>(null);
  const [newSkill, setNewSkill] = useState('');
  const [hourlyRate, setHourlyRate] = useState(String(user.hourlyRate || 150));

  const [srvTitle, setSrvTitle] = useState('');
  const [srvDuration, setSrvDuration] = useState('60 min Consultation');
  const [srvPrice, setSrvPrice] = useState(String(user.hourlyRate || 150));

  const [expRole, setExpRole] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expPeriod, setExpPeriod] = useState('');
  const [expDesc, setExpDesc] = useState('');

  const [eduSchool, setEduSchool] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduYear, setEduYear] = useState('');

  const [certText, setCertText] = useState('');

  const [portTitle, setPortTitle] = useState('');
  const [portTag, setPortTag] = useState('Case Study');
  const [portDesc, setPortDesc] = useState('');

  const skills = user.skills || [];
  const services = user.services || [];
  const experience = user.experience || [];
  const education = user.education || [];
  const certifications = user.certifications || [];
  const portfolio = user.portfolio || [];

  const handleAddSkill = async () => {
    const clean = newSkill.trim();
    if (!clean || skills.includes(clean)) return;
    const ok = await onSaveSection({ skills: [...skills, clean] });
    if (ok) setNewSkill('');
  };

  const handleSaveRate = async () => {
    const rateNum = Number(hourlyRate);
    if (Number.isNaN(rateNum) || rateNum < 0) return;
    await onSaveSection({ hourlyRate: rateNum });
  };

  const handleAddService = async () => {
    if (!srvTitle.trim()) return;
    const ok = await onSaveSection({
      services: [
        ...services,
        {
          id: `srv-${Date.now()}`,
          title: srvTitle.trim(),
          price: Number(srvPrice) || 150,
          duration: srvDuration.trim() || '60 min Consultation',
        },
      ],
    });
    if (ok) {
      setSrvTitle('');
      setActiveAdder(null);
    }
  };

  const handleAddExperience = async () => {
    if (!expRole.trim() || !expCompany.trim()) return;
    const ok = await onSaveSection({
      experience: [
        ...experience,
        {
          id: `exp-${Date.now()}`,
          role: expRole.trim(),
          company: expCompany.trim(),
          period: expPeriod.trim(),
          description: expDesc.trim(),
        },
      ],
    });
    if (ok) {
      setExpRole('');
      setExpCompany('');
      setExpPeriod('');
      setExpDesc('');
      setActiveAdder(null);
    }
  };

  const handleAddEducation = async () => {
    if (!eduSchool.trim() || !eduDegree.trim()) return;
    const ok = await onSaveSection({
      education: [
        ...education,
        {
          id: `edu-${Date.now()}`,
          school: eduSchool.trim(),
          degree: eduDegree.trim(),
          year: eduYear.trim(),
        },
      ],
    });
    if (ok) {
      setEduSchool('');
      setEduDegree('');
      setEduYear('');
      setActiveAdder(null);
    }
  };

  const handleAddCert = async () => {
    if (!certText.trim()) return;
    const ok = await onSaveSection({ certifications: [...certifications, certText.trim()] });
    if (ok) {
      setCertText('');
      setActiveAdder(null);
    }
  };

  const handleAddPortfolio = async () => {
    if (!portTitle.trim()) return;
    const ok = await onSaveSection({
      portfolio: [
        ...portfolio,
        {
          id: `port-${Date.now()}`,
          title: portTitle.trim(),
          tag: portTag.trim() || 'Case Study',
          description: portDesc.trim(),
        },
      ],
    });
    if (ok) {
      setPortTitle('');
      setPortDesc('');
      setActiveAdder(null);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      {/* Hourly Rate & Skills */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.cardTitle, { color: palette.text }]}>
          Consultation Rate &amp; Skills
        </Text>

        <View style={styles.inlineRow}>
          <View style={{ flex: 1 }}>
            <AppInput
              label="Hourly Rate ($/hr)"
              keyboardType="numeric"
              value={hourlyRate}
              onChangeText={setHourlyRate}
              leftIcon={<DollarSign size={16} color={palette.accent} />}
            />
          </View>
          <AppButton
            title="Update Rate"
            size="sm"
            loading={isSaving}
            onPress={handleSaveRate}
            style={{ marginTop: 20 }}
          />
        </View>

        <View style={styles.chipsWrap}>
          {skills.map((s, idx) => (
            <View key={idx} style={[styles.skillPill, { backgroundColor: palette.accentSoft }]}>
              <Text style={{ color: palette.accentText, fontSize: 12, fontWeight: '700' }}>
                {s}
              </Text>
              <Pressable
                onPress={() => onSaveSection({ skills: skills.filter((item) => item !== s) })}
                hitSlop={6}
              >
                <Text style={{ color: palette.danger, fontWeight: '900', fontSize: 14 }}>×</Text>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.inlineRow}>
          <TextInput
            value={newSkill}
            onChangeText={setNewSkill}
            placeholder="Add expertise skill..."
            placeholderTextColor={palette.textMuted}
            style={[
              styles.smallInput,
              { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
            ]}
          />
          <AppButton title="Add" size="sm" onPress={handleAddSkill} disabled={!newSkill.trim()} />
        </View>
      </View>

      {/* Consultation Services */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.titleIcon}>
            <Briefcase size={17} color={palette.accent} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>Services &amp; Offerings</Text>
          </View>
          <Pressable
            onPress={() => setActiveAdder(activeAdder === 'service' ? null : 'service')}
            style={[styles.addBtn, { backgroundColor: palette.surfaceSecondary }]}
          >
            <Plus size={14} color={palette.text} />
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>

        {activeAdder === 'service' ? (
          <View style={[styles.adderBox, { backgroundColor: palette.surfaceSecondary }]}>
            <AppInput
              placeholder="Service title (e.g. Architecture Review)"
              value={srvTitle}
              onChangeText={setSrvTitle}
            />
            <View style={styles.inlineRow}>
              <AppInput
                placeholder="Duration"
                value={srvDuration}
                onChangeText={setSrvDuration}
                containerStyle={{ flex: 1 }}
              />
              <AppInput
                placeholder="Price $"
                keyboardType="numeric"
                value={srvPrice}
                onChangeText={setSrvPrice}
                containerStyle={{ width: 95 }}
              />
            </View>
            <AppButton title="Save Service" size="sm" loading={isSaving} onPress={handleAddService} />
          </View>
        ) : null}

        {services.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Standard 1-on-1 rate: ${user.hourlyRate || 150}/hr
          </Text>
        ) : (
          services.map((srv) => (
            <View key={srv.id} style={[styles.itemBox, { borderColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800' }}>
                  {srv.title}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                  ${srv.price} • {srv.duration}
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  onSaveSection({ services: services.filter((item) => item.id !== srv.id) })
                }
              >
                <Trash2 size={16} color={palette.danger} />
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Experience */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.titleIcon}>
            <Briefcase size={17} color={palette.accent} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>Work Experience</Text>
          </View>
          <Pressable
            onPress={() => setActiveAdder(activeAdder === 'exp' ? null : 'exp')}
            style={[styles.addBtn, { backgroundColor: palette.surfaceSecondary }]}
          >
            <Plus size={14} color={palette.text} />
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>

        {activeAdder === 'exp' ? (
          <View style={[styles.adderBox, { backgroundColor: palette.surfaceSecondary }]}>
            <AppInput placeholder="Role (e.g. Staff Engineer)" value={expRole} onChangeText={setExpRole} />
            <AppInput placeholder="Company" value={expCompany} onChangeText={setExpCompany} />
            <AppInput placeholder="Period (e.g. 2021 - Present)" value={expPeriod} onChangeText={setExpPeriod} />
            <AppInput placeholder="Accomplishments..." value={expDesc} onChangeText={setExpDesc} multiline />
            <AppButton title="Save Experience" size="sm" loading={isSaving} onPress={handleAddExperience} />
          </View>
        ) : null}

        {experience.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>No work experience added yet.</Text>
        ) : (
          experience.map((exp) => (
            <View key={exp.id} style={[styles.itemBox, { borderColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800' }}>
                  {exp.role}
                </Text>
                <Text style={{ color: palette.accent, fontSize: 11.5, fontWeight: '700' }}>
                  {exp.company} {exp.period ? `• ${exp.period}` : ''}
                </Text>
                {exp.description ? (
                  <Text style={{ color: palette.textSecondary, fontSize: 12, marginTop: 3 }}>
                    {exp.description}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={() =>
                  onSaveSection({ experience: experience.filter((item) => item.id !== exp.id) })
                }
              >
                <Trash2 size={16} color={palette.danger} />
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Education & Certifications */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.titleIcon}>
            <GraduationCap size={17} color={palette.accent} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Education &amp; Certifications
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => setActiveAdder(activeAdder === 'edu' ? null : 'edu')}
              style={[styles.addBtn, { backgroundColor: palette.surfaceSecondary }]}
            >
              <Plus size={13} color={palette.text} />
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: '700' }}>Edu</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveAdder(activeAdder === 'cert' ? null : 'cert')}
              style={[styles.addBtn, { backgroundColor: palette.surfaceSecondary }]}
            >
              <Plus size={13} color={palette.text} />
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: '700' }}>Cert</Text>
            </Pressable>
          </View>
        </View>

        {activeAdder === 'edu' ? (
          <View style={[styles.adderBox, { backgroundColor: palette.surfaceSecondary }]}>
            <AppInput placeholder="University / Institution" value={eduSchool} onChangeText={setEduSchool} />
            <AppInput placeholder="Degree / Program" value={eduDegree} onChangeText={setEduDegree} />
            <AppInput placeholder="Year" value={eduYear} onChangeText={setEduYear} />
            <AppButton title="Save Education" size="sm" loading={isSaving} onPress={handleAddEducation} />
          </View>
        ) : null}

        {activeAdder === 'cert' ? (
          <View style={[styles.adderBox, { backgroundColor: palette.surfaceSecondary }]}>
            <AppInput placeholder="Certification name..." value={certText} onChangeText={setCertText} />
            <AppButton title="Save Certification" size="sm" loading={isSaving} onPress={handleAddCert} />
          </View>
        ) : null}

        {education.map((edu) => (
          <View key={edu.id} style={[styles.itemBox, { borderColor: palette.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontSize: 13, fontWeight: '800' }}>{edu.school}</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11.5 }}>
                {edu.degree} {edu.year ? `(${edu.year})` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                onSaveSection({ education: education.filter((item) => item.id !== edu.id) })
              }
            >
              <Trash2 size={16} color={palette.danger} />
            </Pressable>
          </View>
        ))}

        {certifications.map((cert, i) => (
          <View key={i} style={[styles.itemBox, { borderColor: palette.border }]}>
            <Award size={15} color="#f59e0b" />
            <Text style={{ flex: 1, color: palette.text, fontSize: 12.5, fontWeight: '700' }}>
              {cert}
            </Text>
            <Pressable
              onPress={() =>
                onSaveSection({
                  certifications: certifications.filter((_, idx) => idx !== i),
                })
              }
            >
              <Trash2 size={16} color={palette.danger} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Portfolio Case Studies */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.cardHeader}>
          <View style={styles.titleIcon}>
            <Award size={17} color={palette.accent} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>Portfolio Case Studies</Text>
          </View>
          <Pressable
            onPress={() => setActiveAdder(activeAdder === 'port' ? null : 'port')}
            style={[styles.addBtn, { backgroundColor: palette.surfaceSecondary }]}
          >
            <Plus size={14} color={palette.text} />
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: '700' }}>Add</Text>
          </Pressable>
        </View>

        {activeAdder === 'port' ? (
          <View style={[styles.adderBox, { backgroundColor: palette.surfaceSecondary }]}>
            <AppInput placeholder="Case study title" value={portTitle} onChangeText={setPortTitle} />
            <AppInput placeholder="Tag (e.g. Cloud / Fintech)" value={portTag} onChangeText={setPortTag} />
            <AppInput placeholder="Outcome & impact summary..." value={portDesc} onChangeText={setPortDesc} multiline />
            <AppButton title="Save Case Study" size="sm" loading={isSaving} onPress={handleAddPortfolio} />
          </View>
        ) : null}

        {portfolio.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            No portfolio case studies published yet.
          </Text>
        ) : (
          portfolio.map((port) => (
            <View key={port.id} style={[styles.itemBox, { borderColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.accent, fontSize: 10.5, fontWeight: '800' }}>
                  {port.tag}
                </Text>
                <Text style={{ color: palette.text, fontSize: 13.5, fontWeight: '800' }}>
                  {port.title}
                </Text>
                {port.description ? (
                  <Text style={{ color: palette.textSecondary, fontSize: 12, marginTop: 2 }}>
                    {port.description}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={() =>
                  onSaveSection({ portfolio: portfolio.filter((item) => item.id !== port.id) })
                }
              >
                <Trash2 size={16} color={palette.danger} />
              </Pressable>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallInput: {
    flex: 1,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  skillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  adderBox: {
    padding: 12,
    borderRadius: RADII.lg,
    gap: 8,
  },
  itemBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
});
