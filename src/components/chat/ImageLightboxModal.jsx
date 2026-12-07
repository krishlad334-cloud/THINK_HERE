import React, { useEffect } from 'react';
import { Download, ExternalLink, X } from 'lucide-react';

export default function ImageLightboxModal({ image, onClose }) {
  useEffect(() => {
    if (!image) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [image, onClose]);

  if (!image?.url) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex flex-col bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between px-4 py-3 border-b border-white/10 text-white"
      >
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold truncate">{image.name || 'Image Attachment'}</p>
          {image.size && <p className="text-[11px] text-slate-400">{image.size}</p>}
        </div>
        <div className="flex items-center gap-2">
          <a
            href={image.url}
            download={image.name || 'attachment'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Download"
          >
            <Download className="w-4 h-4" />
          </a>
          <a
            href={image.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Open in new tab"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white transition-colors cursor-pointer"
            aria-label="Close image preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        <img
          src={image.url}
          alt={image.name || 'Preview'}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-full rounded-2xl object-contain shadow-2xl"
        />
      </div>
    </div>
  );
}
