import React, { useState } from 'react';
import { Award, Briefcase, GraduationCap, Plus, Trash2 } from 'lucide-react';

export default function ProfilePortfolioSections({
  consultantUser,
  hourlyRate,
  isVerified,
  onSaveSection,
  isSaving = false,
}) {
  const [activeAdder, setActiveAdder] = useState(null);
  const [serviceDraft, setServiceDraft] = useState({ title: '', price: hourlyRate || 150, duration: '60 min Consultation' });
  const [expDraft, setExpDraft] = useState({ role: '', company: '', period: '', description: '' });
  const [eduDraft, setEduDraft] = useState({ school: '', degree: '', year: '' });
  const [certDraft, setCertDraft] = useState('');
  const [portDraft, setPortDraft] = useState({ title: '', tag: 'Case Study', description: '' });

  if (!consultantUser) return null;

  const services = consultantUser.services || [];
  const experience = consultantUser.experience || [];
  const education = consultantUser.education || [];
  const certifications = consultantUser.certifications || [];
  const portfolio = consultantUser.portfolio || [];

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!serviceDraft.title.trim() || !onSaveSection) return;
    const next = [
      ...services,
      {
        id: `srv-${Date.now()}`,
        title: serviceDraft.title.trim(),
        price: Number(serviceDraft.price) || 150,
        duration: serviceDraft.duration.trim() || '60 min Consultation',
      },
    ];
    const ok = await onSaveSection({ services: next });
    if (ok) {
      setServiceDraft({ title: '', price: hourlyRate || 150, duration: '60 min Consultation' });
      setActiveAdder(null);
    }
  };

  const handleRemoveService = async (id) => {
    if (!onSaveSection) return;
    await onSaveSection({ services: services.filter((s) => s.id !== id) });
  };

  const handleAddExperience = async (e) => {
    e.preventDefault();
    if (!expDraft.role.trim() || !expDraft.company.trim() || !onSaveSection) return;
    const next = [
      ...experience,
      {
        id: `exp-${Date.now()}`,
        role: expDraft.role.trim(),
        company: expDraft.company.trim(),
        period: expDraft.period.trim(),
        description: expDraft.description.trim(),
      },
    ];
    const ok = await onSaveSection({ experience: next });
    if (ok) {
      setExpDraft({ role: '', company: '', period: '', description: '' });
      setActiveAdder(null);
    }
  };

  const handleRemoveExperience = async (id) => {
    if (!onSaveSection) return;
    await onSaveSection({ experience: experience.filter((item) => item.id !== id) });
  };

  const handleAddEducation = async (e) => {
    e.preventDefault();
    if (!eduDraft.school.trim() || !eduDraft.degree.trim() || !onSaveSection) return;
    const next = [
      ...education,
      {
        id: `edu-${Date.now()}`,
        school: eduDraft.school.trim(),
        degree: eduDraft.degree.trim(),
        year: eduDraft.year.trim(),
      },
    ];
    const ok = await onSaveSection({ education: next });
    if (ok) {
      setEduDraft({ school: '', degree: '', year: '' });
      setActiveAdder(null);
    }
  };

  const handleRemoveEducation = async (id) => {
    if (!onSaveSection) return;
    await onSaveSection({ education: education.filter((item) => item.id !== id) });
  };

  const handleAddCertification = async (e) => {
    e.preventDefault();
    if (!certDraft.trim() || !onSaveSection) return;
    const next = [...certifications, certDraft.trim()];
    const ok = await onSaveSection({ certifications: next });
    if (ok) {
      setCertDraft('');
      setActiveAdder(null);
    }
  };

  const handleRemoveCertification = async (index) => {
    if (!onSaveSection) return;
    await onSaveSection({ certifications: certifications.filter((_, idx) => idx !== index) });
  };

  const handleAddPortfolio = async (e) => {
    e.preventDefault();
    if (!portDraft.title.trim() || !onSaveSection) return;
    const next = [
      ...portfolio,
      {
        id: `port-${Date.now()}`,
        title: portDraft.title.trim(),
        tag: portDraft.tag.trim() || 'Case Study',
        description: portDraft.description.trim(),
      },
    ];
    const ok = await onSaveSection({ portfolio: next });
    if (ok) {
      setPortDraft({ title: '', tag: 'Case Study', description: '' });
      setActiveAdder(null);
    }
  };

  const handleRemovePortfolio = async (id) => {
    if (!onSaveSection) return;
    await onSaveSection({ portfolio: portfolio.filter((item) => item.id !== id) });
  };

  return (
    <>
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#020617]" />
            <span>Consultation Services & Offerings</span>
          </h2>
          {onSaveSection && (
            <button
              type="button"
              onClick={() => setActiveAdder(activeAdder === 'service' ? null : 'service')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
          )}
        </div>

        {activeAdder === 'service' && (
          <form onSubmit={handleAddService} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              required
              value={serviceDraft.title}
              onChange={(e) => setServiceDraft((p) => ({ ...p, title: e.target.value }))}
              placeholder="Service title (e.g. Architecture Review)"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
            <input
              type="text"
              value={serviceDraft.duration}
              onChange={(e) => setServiceDraft((p) => ({ ...p, duration: e.target.value }))}
              placeholder="Duration (e.g. 60 min Call)"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                value={serviceDraft.price}
                onChange={(e) => setServiceDraft((p) => ({ ...p, price: e.target.value }))}
                placeholder="Price $"
                className="w-24 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 px-3 py-2 rounded-xl bg-[#020617] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {services.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between relative group"
              >
                {onSaveSection && (
                  <button
                    type="button"
                    onClick={() => handleRemoveService(srv.id)}
                    className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Remove service"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="pr-6">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">{srv.title}</h4>
                  <p className="text-xs text-slate-500 mt-1">{srv.duration}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-base font-extrabold text-slate-900">${srv.price}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#020617] border border-slate-200">
                    Fixed Scope
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">
            Standard 1-on-1 OverThink consultation rate: ${hourlyRate}/hr.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#020617]" />
              <span>Work Experience</span>
            </h2>
            {onSaveSection && (
              <button
                type="button"
                onClick={() => setActiveAdder(activeAdder === 'experience' ? null : 'experience')}
                className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>

          {activeAdder === 'experience' && (
            <form onSubmit={handleAddExperience} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={expDraft.role}
                  onChange={(e) => setExpDraft((p) => ({ ...p, role: e.target.value }))}
                  placeholder="Role (e.g. Staff Engineer)"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <input
                  type="text"
                  required
                  value={expDraft.company}
                  onChange={(e) => setExpDraft((p) => ({ ...p, company: e.target.value }))}
                  placeholder="Company"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <input
                type="text"
                value={expDraft.period}
                onChange={(e) => setExpDraft((p) => ({ ...p, period: e.target.value }))}
                placeholder="Period (e.g. 2021 - Present)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <textarea
                rows={2}
                value={expDraft.description}
                onChange={(e) => setExpDraft((p) => ({ ...p, description: e.target.value }))}
                placeholder="Key accomplishments..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-1.5 rounded-xl bg-[#020617] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Save Experience
              </button>
            </form>
          )}

          {experience.length > 0 ? (
            <div className="space-y-4">
              {experience.map((exp) => (
                <div
                  key={exp.id}
                  className="relative pl-6 pb-4 border-l-2 border-[#020617]/20 last:border-0 last:pb-0 pr-6"
                >
                  <span className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-[#020617] ring-4 ring-white" />
                  {onSaveSection && (
                    <button
                      type="button"
                      onClick={() => handleRemoveExperience(exp.id)}
                      className="absolute right-0 top-0 p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Remove experience"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <h4 className="text-xs font-bold text-slate-900">{exp.role}</h4>
                  <p className="text-[11px] font-semibold text-[#020617]">
                    {exp.company}
                    {exp.period ? ` • ${exp.period}` : ''}
                  </p>
                  {exp.description && (
                    <p className="text-xs text-slate-600 mt-1">{exp.description}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No work experience entries added yet.</p>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#0891b2]" />
              <span>Education & Certifications</span>
            </h2>
            {onSaveSection && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveAdder(activeAdder === 'education' ? null : 'education')}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Edu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAdder(activeAdder === 'cert' ? null : 'cert')}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cert</span>
                </button>
              </div>
            )}
          </div>

          {activeAdder === 'education' && (
            <form onSubmit={handleAddEducation} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <input
                type="text"
                required
                value={eduDraft.school}
                onChange={(e) => setEduDraft((p) => ({ ...p, school: e.target.value }))}
                placeholder="University / Institution"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={eduDraft.degree}
                  onChange={(e) => setEduDraft((p) => ({ ...p, degree: e.target.value }))}
                  placeholder="Degree / Program"
                  className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
                <input
                  type="text"
                  value={eduDraft.year}
                  onChange={(e) => setEduDraft((p) => ({ ...p, year: e.target.value }))}
                  placeholder="Year"
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-1.5 rounded-xl bg-[#020617] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Save Education
              </button>
            </form>
          )}

          {activeAdder === 'cert' && (
            <form onSubmit={handleAddCertification} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex gap-2">
              <input
                type="text"
                required
                value={certDraft}
                onChange={(e) => setCertDraft(e.target.value)}
                placeholder="Certification name..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-[#020617] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                Save
              </button>
            </form>
          )}

          {education.length > 0 ? (
            <div className="space-y-3">
              {education.map((edu) => (
                <div key={edu.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{edu.school}</h4>
                    <p className="text-xs text-slate-600">
                      {edu.degree}
                      {edu.year ? ` (${edu.year})` : ''}
                    </p>
                  </div>
                  {onSaveSection && (
                    <button
                      type="button"
                      onClick={() => handleRemoveEducation(edu.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Remove education"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No education history added yet.</p>
          )}

          <div className="pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Verified Certifications
            </h3>
            {certifications.length > 0 ? (
              <div className="space-y-1.5">
                {certifications.map((cert, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs text-slate-700">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-amber-500 flex-shrink-0" />
                      <span className="truncate">{cert}</span>
                    </div>
                    {onSaveSection && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCertification(i)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer flex-shrink-0"
                        title="Remove certification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                {isVerified
                  ? 'OverThink Verified Consultant Certification'
                  : 'Pass the Consultant Qualification Exam to earn your Verified status.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-[#020617]" />
            <span>Featured Portfolio Projects & Case Studies</span>
          </h2>
          {onSaveSection && (
            <button
              type="button"
              onClick={() => setActiveAdder(activeAdder === 'portfolio' ? null : 'portfolio')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Project</span>
            </button>
          )}
        </div>

        {activeAdder === 'portfolio' && (
          <form onSubmit={handleAddPortfolio} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={portDraft.title}
                onChange={(e) => setPortDraft((p) => ({ ...p, title: e.target.value }))}
                placeholder="Project / Case study title"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={portDraft.tag}
                onChange={(e) => setPortDraft((p) => ({ ...p, tag: e.target.value }))}
                placeholder="Tag (e.g. Cloud / Fintech)"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={portDraft.description}
              onChange={(e) => setPortDraft((p) => ({ ...p, description: e.target.value }))}
              placeholder="Outcome & impact summary..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 rounded-xl bg-[#020617] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Save Project
            </button>
          </form>
        )}

        {portfolio.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {portfolio.map((port) => (
              <div key={port.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 relative">
                {onSaveSection && (
                  <button
                    type="button"
                    onClick={() => handleRemovePortfolio(port.id)}
                    className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#ecfeff] text-[#0891b2] border border-[#0891b2]/30">
                  {port.tag}
                </span>
                <h4 className="text-sm font-bold text-slate-900 pr-6">{port.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{port.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">No portfolio case studies published yet.</p>
        )}
      </div>
    </>
  );
}
