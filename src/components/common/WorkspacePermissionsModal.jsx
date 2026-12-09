import React, { useState } from 'react';
import { Bell, Camera, CheckCircle2, Contact, Mic, ShieldCheck, X } from 'lucide-react';
import {
  markWebPermissionsPrompted,
  requestWorkspaceBrowserPermissions,
} from '../../utils/browserPermissions';

const PERMISSION_ITEMS = [
  {
    icon: Camera,
    label: 'Camera',
    desc: 'Required for live 1-on-1 video consultations',
  },
  {
    icon: Mic,
    label: 'Microphone',
    desc: 'Required for voice calls and speech-to-text input',
  },
  {
    icon: Bell,
    label: 'Notifications',
    desc: 'Alerts when a consultant accepts or replies to your thought',
  },
  {
    icon: Contact,
    label: 'Contacts (Supported Browsers)',
    desc: 'Optional contact picker support where your browser allows it',
  },
];

export default function WorkspacePermissionsModal({ isOpen, onClose }) {
  const [isRequesting, setIsRequesting] = useState(false);

  if (!isOpen) return null;

  const handleAllowAll = async () => {
    if (isRequesting) return;
    setIsRequesting(true);
    try {
      await requestWorkspaceBrowserPermissions();
    } finally {
      setIsRequesting(false);
      onClose?.();
    }
  };

  const handleSkip = () => {
    markWebPermissionsPrompted();
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-perm-title"
    >
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#ecfeff] border border-[#0891b2]/25 text-[#0891b2] flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="workspace-perm-title"
                  className="text-base font-extrabold text-slate-900 leading-snug"
                >
                  Allow Workspace Permissions
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enable calls, voice input, and real-time alerts
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkip}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close permissions prompt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
            {PERMISSION_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-[#0891b2] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800">{item.label}</p>
                    <p className="text-[11px] text-slate-500 leading-snug">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleSkip}
              disabled={isRequesting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              Not Now
            </button>
            <button
              type="button"
              onClick={handleAllowAll}
              disabled={isRequesting}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4 text-[#5EEAD4]" />
              <span>{isRequesting ? 'Requesting...' : 'Allow Permissions'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
