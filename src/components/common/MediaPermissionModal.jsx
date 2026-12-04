import React from 'react';
import { MicOff, ShieldAlert, VideoOff, X } from 'lucide-react';
import { useCallAndSocket } from '../../context/useCallAndSocket';

export default function MediaPermissionModal() {
  const { mediaPermissionError, clearMediaPermissionError } = useCallAndSocket();

  if (!mediaPermissionError) return null;

  const isVideo = mediaPermissionError.callType === 'video';
  const isDenied = mediaPermissionError.code === 'permission_denied';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-permission-title"
    >
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                  isDenied
                    ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                    : 'bg-amber-50 text-amber-600 border border-amber-200/80'
                }`}
              >
                {isDenied ? (
                  isVideo ? <VideoOff className="w-6 h-6" /> : <MicOff className="w-6 h-6" />
                ) : (
                  <ShieldAlert className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3
                  id="media-permission-title"
                  className="text-base font-extrabold text-slate-900 leading-snug"
                >
                  {mediaPermissionError.title}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                  Browser Media Settings
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearMediaPermissionError}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close permission dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {mediaPermissionError.description}
          </p>

          {Array.isArray(mediaPermissionError.steps) && mediaPermissionError.steps.length > 0 && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
                How to enable access
              </span>
              <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside">
                {mediaPermissionError.steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={clearMediaPermissionError}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
