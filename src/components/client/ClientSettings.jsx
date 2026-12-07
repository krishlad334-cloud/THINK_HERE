import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/useApp';
import UserAvatar from '../common/UserAvatar';
import VerifiedBadge from '../common/VerifiedBadge';
import { isClientThought, isConsultantThought } from '../../utils/thoughtFilters';
import { compressImageToDataUrl } from '../../utils/imageUtils';
import {
  User,
  Shield,
  CheckCircle,
  Lock,
  Save,
  Camera,
  ShieldCheck,
  Clock,
  Trash2,
  AlertCircle,
  Moon,
  Sun,
} from 'lucide-react';

export default function ClientSettings() {
  const {
    currentUser,
    updateUserProfile,
    thoughts,
    role,
    showToast,
    workspaceTheme,
    toggleWorkspaceTheme,
  } = useApp();

  const fileInputRef = useRef(null);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const [draft, setDraft] = useState(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const name = draft?.name ?? currentUser?.name ?? '';
  const email = draft?.email ?? currentUser?.email ?? '';
  const mobile = draft?.mobile ?? currentUser?.mobile ?? '';
  const bio = draft?.bio ?? currentUser?.bio ?? '';
  const location = draft?.location ?? currentUser?.location ?? '';
  const title = draft?.title ?? currentUser?.headline ?? currentUser?.title ?? '';
  const avatar =
    draft?.avatar !== undefined
      ? draft.avatar
      : (currentUser?.avatar ?? currentUser?.profileImage ?? '');
  const inPlatformMasking =
    draft?.inPlatformMasking ?? currentUser?.preferences?.inPlatformMasking ?? true;
  const timerAlerts =
    draft?.timerAlerts ?? currentUser?.preferences?.timerAlerts ?? true;
  const emailNotifications =
    draft?.emailNotifications ?? currentUser?.preferences?.emailNotifications ?? true;

  const updateField = (field, value) => {
    setFormError('');
    setDraft((prev) => ({ ...(prev || {}), [field]: value }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const compressed = await compressImageToDataUrl(file);
      updateField('avatar', compressed);
    } catch (err) {
      const msg = err.message || 'Could not process image.';
      setFormError(msg);
      showToast?.('Image Error', msg, 'error');
    }
  };

  const handleRemovePhoto = () => {
    updateField('avatar', '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentUser?.id || !updateUserProfile || isSaving) return;
    setFormError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.trim().replace(/\D/g, '');

    if (cleanName.length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (cleanMobile && (cleanMobile.length < 10 || cleanMobile.length > 15)) {
      setFormError('Mobile number must be between 10 and 15 digits.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateUserProfile(currentUser.id, {
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        bio: bio.trim(),
        location: location.trim(),
        title: title.trim(),
        avatar: avatar || '',
        profileImage: avatar || '',
        preferences: {
          inPlatformMasking,
          timerAlerts,
          emailNotifications,
        },
      });

      if (updated) {
        setDraft(null);
        setSavedSuccess(true);
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => setSavedSuccess(false), 3000);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const userThoughts = (thoughts || []).filter((t) =>
    role === 'consultant' ? isConsultantThought(t, currentUser) : isClientThought(t, currentUser)
  );
  const solutionsCount = userThoughts.filter(
    (t) =>
      t.status === 'resolved' ||
      t.status === 'answered' ||
      t.solution ||
      (t.solutions && t.solutions.length > 0)
  ).length;
  const isConsultantVerified = Boolean(currentUser?.assessmentPassed || currentUser?.isVerified);
  const accountBadge =
    role === 'consultant'
      ? isConsultantVerified
        ? 'Consultant'
        : 'Verification Pending'
      : 'Client Account';

  return (
    <div className="space-y-6 w-full pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Profile & Account Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage your personal profile, contact privacy safeguards, and notification preferences
          </p>
        </div>

        {savedSuccess && (
          <div className="p-3 bg-cyan-50 border border-cyan-300 rounded-xl text-cyan-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-[#0891b2]" />
            <span>Profile and privacy settings permanently saved!</span>
          </div>
        )}
      </div>

      {formError && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-5 text-center">
            <div className="relative inline-block mx-auto">
              <UserAvatar
                src={avatar}
                name={name || currentUser?.name}
                role={role}
                size="2xl"
                className="ring-4 ring-slate-100 shadow-md mx-auto"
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
                className="absolute bottom-0 right-0 p-2 rounded-full bg-[#020617] hover:bg-[#091528] text-white shadow-md cursor-pointer transition-transform hover:scale-110"
                title="Upload Photo"
              >
                <Camera className="w-3.5 h-3.5 text-[#0891b2]" />
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute bottom-0 left-0 p-1.5 rounded-full bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 shadow-sm cursor-pointer"
                  title="Remove Photo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 inline-flex items-center gap-1.5 justify-center">
                <span>{currentUser?.name}</span>
                {role === 'consultant' && isConsultantVerified && <VerifiedBadge size="sm" />}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{currentUser?.email}</p>
              <p className="text-[11px] font-semibold text-slate-500 mt-1">{accountBadge}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-100">
              <div className="p-2.5 bg-slate-50 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Thoughts</span>
                <span className="text-base font-black text-slate-900">{userThoughts.length}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Solutions</span>
                <span className="text-base font-black text-[#0891b2]">{solutionsCount}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">SLA</span>
                <span className="text-base font-black text-[#020617]">24h</span>
              </div>
            </div>

            <div className="pt-2 text-left space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#0891b2]" />
                <span>Contact Masking Active</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <Lock className="w-4 h-4 text-[#020617]" />
                <span>End-to-End Chat Encryption</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                <Clock className="w-4 h-4 text-amber-500" />
                <span>Verified Consultant Connection</span>
              </div>
            </div>
          </div>

          <div className="bg-[#ecfeff] rounded-2xl border border-[#0891b2]/20 p-5 space-y-2">
            <h4 className="text-xs font-bold text-[#020617] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0891b2]" />
              OverThink Privacy Guarantee
            </h4>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Your real contact details are strictly shielded. Human consultants only communicate with you through OverThink's internal channels.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-7 space-y-5 shadow-xs">
            <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-[#020617]" />
                <span>Personal Profile Information</span>
              </h3>
              <span className="text-xs text-slate-400">Saved permanently in database</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => updateField('mobile', e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Headline / Role</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="e.g. Startup Founder"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder="e.g. Mumbai, India"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bio & Areas of Interest</label>
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => updateField('bio', e.target.value)}
                placeholder="Tell consultants about your background, goals, or focus areas..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all leading-relaxed"
              />
              <p className="text-[10px] text-slate-400 mt-1">Brief summary displayed within OverThink consultations.</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#0891b2]" />
                <span>Contact Privacy & Safeguards</span>
              </h3>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200">
                ENABLED
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100">
                <div className="pr-4">
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    {workspaceTheme === 'dark' ? (
                      <Moon className="w-3.5 h-3.5 text-[#5EEAD4]" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span>Workspace Appearance</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Switch between crisp Light Mode and cosmic Dark Mode matching the OverThink landing experience.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleWorkspaceTheme}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#0891b2] transition-colors cursor-pointer flex-shrink-0"
                >
                  {workspaceTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                </button>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100">
                <div className="pr-4">
                  <p className="text-xs font-bold text-slate-800">In-Platform Masking</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Automatically detect and hide personal phone numbers, Telegram IDs, and personal emails during consultation chat.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={inPlatformMasking}
                  onChange={(e) => updateField('inPlatformMasking', e.target.checked)}
                  className="w-4 h-4 accent-[#020617] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100">
                <div className="pr-4">
                  <p className="text-xs font-bold text-slate-800">24-Hour Timer Alerts</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Receive urgent notifications when your thought reaches 2 hours prior to the 24-hr consultant SLA deadline.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={timerAlerts}
                  onChange={(e) => updateField('timerAlerts', e.target.checked)}
                  className="w-4 h-4 accent-[#020617] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 bg-slate-50/80 rounded-2xl border border-slate-100">
                <div className="pr-4">
                  <p className="text-xs font-bold text-slate-800">Email Updates & Roadmap Delivery</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Receive full roadmap deliverables and consultation summaries directly to your registered email.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => updateField('emailNotifications', e.target.checked)}
                  className="w-4 h-4 accent-[#020617] rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold flex items-center gap-2 shadow-sm shadow-[#020617]/25 cursor-pointer transition-all transform active:scale-98 disabled:opacity-60"
            >
              <Save className="w-4 h-4 text-[#0891b2]" />
              <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
