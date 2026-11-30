import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/useApp';
import UserAvatar from '../common/UserAvatar';
import VerifiedBadge from '../common/VerifiedBadge';
import ProfilePortfolioSections from './ProfilePortfolioSections';
import { compressImageToDataUrl } from '../../utils/imageUtils';
import {
  Star,
  MapPin,
  Clock,
  DollarSign,
  Edit2,
  Save,
  CheckCircle2,
  Camera,
  Trash2,
} from 'lucide-react';

export default function ConsultantProfileView() {
  const { consultantUser, updateConsultantProfile, showToast } = useApp();

  const fileInputRef = useRef(null);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftHourlyRate, setDraftHourlyRate] = useState(150);
  const [draftLocation, setDraftLocation] = useState('');
  const [draftAvatar, setDraftAvatar] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [draftSkills, setDraftSkills] = useState([]);

  const headline = isEditing
    ? draftHeadline
    : consultantUser?.headline || consultantUser?.title || '';
  const bio = isEditing ? draftBio : consultantUser?.bio || '';
  const hourlyRate = isEditing
    ? draftHourlyRate
    : Number(consultantUser?.hourlyRate) || 150;
  const location = isEditing ? draftLocation : consultantUser?.location || '';
  const avatar = isEditing
    ? draftAvatar
    : consultantUser?.avatar || consultantUser?.profileImage || '';
  const skills = isEditing ? draftSkills : consultantUser?.skills || [];

  const triggerSuccessBanner = () => {
    setSavedSuccess(true);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSavedSuccess(false), 3500);
  };

  const startEditing = () => {
    setDraftHeadline(consultantUser?.headline || consultantUser?.title || '');
    setDraftBio(consultantUser?.bio || '');
    setDraftHourlyRate(Number(consultantUser?.hourlyRate) || 150);
    setDraftLocation(consultantUser?.location || '');
    setDraftAvatar(consultantUser?.avatar || consultantUser?.profileImage || '');
    setDraftSkills(consultantUser?.skills || []);
    setIsEditing(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressed = await compressImageToDataUrl(file);
      setDraftAvatar(compressed);
      if (updateConsultantProfile) {
        const updated = await updateConsultantProfile({
          avatar: compressed,
          profileImage: compressed,
        });
        if (updated) triggerSuccessBanner();
      }
    } catch (err) {
      showToast?.('Image Error', err.message || 'Could not upload photo.', 'error');
    }
  };

  const handleRemovePhoto = async () => {
    setDraftAvatar('');
    if (updateConsultantProfile) {
      const updated = await updateConsultantProfile({
        avatar: '',
        profileImage: '',
      });
      if (updated) triggerSuccessBanner();
    }
  };

  const handleSave = async () => {
    if (!updateConsultantProfile || isSaving) return;
    setIsSaving(true);
    try {
      const updated = await updateConsultantProfile({
        title: headline.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        hourlyRate: Number(hourlyRate) || 150,
        location: location.trim(),
        skills,
        avatar: avatar || '',
        profileImage: avatar || '',
      });
      if (updated) {
        setIsEditing(false);
        triggerSuccessBanner();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePortfolioSection = async (sectionUpdates) => {
    if (!updateConsultantProfile || isSaving) return null;
    setIsSaving(true);
    try {
      const updated = await updateConsultantProfile(sectionUpdates);
      if (updated) triggerSuccessBanner();
      return updated;
    } finally {
      setIsSaving(false);
    }
  };

  const addSkill = () => {
    if (newSkill.trim() && !draftSkills.includes(newSkill.trim())) {
      setDraftSkills((prev) => [...prev, newSkill.trim()]);
      setNewSkill('');
    }
  };

  const removeSkill = (s) => {
    setDraftSkills((prev) => prev.filter((item) => item !== s));
  };

  const isVerified = Boolean(consultantUser?.isVerified || consultantUser?.assessmentPassed);

  if (!consultantUser) return null;

  return (
    <div className="space-y-6 w-full pb-16">
      {savedSuccess && (
        <div className="p-4 bg-cyan-50 border border-cyan-300 rounded-2xl text-cyan-800 text-xs font-bold flex items-center gap-2.5 animate-in fade-in duration-200 shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-[#0891b2] flex-shrink-0" />
          <div>
            <p className="font-extrabold text-slate-900">Profile Changes Saved Permanently!</p>
            <p className="text-[11px] text-slate-500 font-medium">
              Your consultant profile, skills, and portfolio details are saved in the database.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="h-40 sm:h-48 bg-gradient-to-r from-[#020617] via-[#082f49] to-[#082f49] relative">
          {!isVerified && (
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-md border border-white/20">
                Verification Pending
              </span>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-8 pb-6 sm:pb-8 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-20 mb-4">
            <div className="relative inline-block">
              <UserAvatar
                src={avatar}
                name={consultantUser.name}
                role="consultant"
                size="3xl"
                rounded="3xl"
                className="ring-4 ring-white shadow-xl"
              />
              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute top-1 right-1 p-2 rounded-full bg-[#020617] hover:bg-[#091528] text-white shadow-md cursor-pointer transition-transform hover:scale-110 z-10"
                title="Upload Photo"
              >
                <Camera className="w-3.5 h-3.5 text-[#0891b2]" />
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute bottom-1 right-1 p-1.5 rounded-full bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 shadow-sm cursor-pointer z-10"
                  title="Remove Photo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => (isEditing ? handleSave() : startEditing())}
                className="px-4 py-2 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
              >
                {isEditing ? (
                  <>
                    <Save className="w-4 h-4 text-[#0891b2]" />
                    <span>{isSaving ? 'Saving...' : 'Save Profile Changes'}</span>
                  </>
                ) : (
                  <>
                    <Edit2 className="w-4 h-4 text-[#0891b2]" />
                    <span>Edit Profile Details</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black text-slate-900">{consultantUser.name}</h1>
              {isVerified ? (
                <VerifiedBadge size="lg" />
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-amber-50 text-amber-800 border-amber-200">
                  Exam Pending
                </span>
              )}
            </div>

            {isEditing ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setDraftHeadline(e.target.value)}
                  placeholder="Headline (e.g. Cloud Architect)..."
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  placeholder="Location (e.g. San Francisco, CA)..."
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900"
                />
                <input
                  type="number"
                  min={0}
                  value={hourlyRate}
                  onChange={(e) => setDraftHourlyRate(e.target.value)}
                  placeholder="Hourly Rate ($/hr)..."
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900"
                />
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-700 max-w-3xl leading-snug">
                {headline || 'Verified OverThink Domain Specialist'}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
              <span className="flex items-center gap-1 font-bold text-slate-800">
                <Star className="w-4 h-4 text-amber-500 fill-current" />
                {consultantUser.rating || '5.0'} ({consultantUser.reviewsCount || 0} reviews)
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {location || 'Remote'}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Avg. Response: {consultantUser.responseTime || '< 2 hours'}
              </span>
              <span className="flex items-center gap-1 font-extrabold text-slate-900">
                <DollarSign className="w-3.5 h-3.5 text-cyan-600" />
                ${hourlyRate}/hr
              </span>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              About & Value Proposition
            </h2>
            {isEditing ? (
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setDraftBio(e.target.value)}
                placeholder="Describe your experience, domain focus, and how you help clients..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
            ) : (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-4xl">
                {bio || 'No bio added yet. Click "Edit Profile Details" to describe your domain expertise and consulting focus.'}
              </p>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Skills & Areas of Expertise
              </h2>
            </div>

            {skills.length === 0 && !isEditing ? (
              <p className="text-xs text-slate-400 italic">
                No skills listed yet. Click "Edit Profile Details" to add your areas of expertise.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded-xl text-xs font-semibold bg-[#ecfeff] text-[#020617] border border-[#020617]/20 flex items-center gap-1.5"
                  >
                    <span>{skill}</span>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        className="text-slate-400 hover:text-rose-600 font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}

            {isEditing && (
              <div className="flex items-center gap-2 mt-3 max-w-sm">
                <input
                  type="text"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Add new skill..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs flex-1"
                />
                <button
                  type="button"
                  onClick={addSkill}
                  className="px-3 py-1.5 bg-[#020617] text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ProfilePortfolioSections
        consultantUser={consultantUser}
        hourlyRate={hourlyRate}
        isVerified={isVerified}
        onSaveSection={handleSavePortfolioSection}
        isSaving={isSaving}
      />
    </div>
  );
}
