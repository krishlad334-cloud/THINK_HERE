import React from 'react';
import { ExternalLink, FileText, Mic, ZoomIn } from 'lucide-react';

function isImageAttachment(attachment) {
  if (!attachment) return false;
  const type = String(attachment.type || '').toLowerCase();
  const url = String(attachment.url || '');
  const name = String(attachment.name || '');
  if (type === 'image' || type.startsWith('image/')) return true;
  if (/^data:image\//i.test(url)) return true;
  return /\.(png|jpe?g|gif|webp|avif|bmp|svg)(\?|#|$)/i.test(url || name);
}

function isAudioAttachment(attachment) {
  if (!attachment) return false;
  const type = String(attachment.type || '').toLowerCase();
  const url = String(attachment.url || '');
  const name = String(attachment.name || '');
  if (type === 'audio' || type.startsWith('audio/')) return true;
  if (/^data:audio\//i.test(url)) return true;
  if (/\.(mp3|m4a|ogg|wav|aac|opus)(\?|#|$)/i.test(url || name)) return true;
  return /\.webm(\?|#|$)/i.test(url || name) && /voice|audio/i.test(name);
}

export default function AttachmentLink({
  attachment,
  className = '',
  showSize = true,
  onPreviewImage,
}) {
  if (!attachment) return null;

  const isImg = Boolean(attachment.url) && isImageAttachment(attachment);
  const isAudio = Boolean(attachment.url) && isAudioAttachment(attachment);

  if (isAudio) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full min-w-[215px] max-w-[300px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Mic className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
            <span className="truncate">{attachment.name || 'Voice Message'}</span>
          </span>
          {showSize && attachment.size && (
            <span className="text-[10px] text-slate-400 flex-shrink-0">{attachment.size}</span>
          )}
        </div>
        <audio
          controls
          preload="metadata"
          src={attachment.url}
          className="w-full h-8 block"
        />
      </div>
    );
  }

  if (isImg) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (onPreviewImage) {
            onPreviewImage(attachment);
          } else {
            window.open(attachment.url, '_blank', 'noopener,noreferrer');
          }
        }}
        className="group/img relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 block text-left cursor-pointer shadow-2xs hover:border-[#0891b2] transition-all max-w-full"
        title={`Preview ${attachment.name || 'image'}`}
      >
        <img
          src={attachment.url}
          alt={attachment.name || 'Image attachment'}
          loading="lazy"
          className="w-full max-w-[200px] sm:max-w-[240px] max-h-44 object-cover block"
        />
        <span className="absolute inset-0 bg-slate-950/0 group-hover/img:bg-slate-950/25 transition-colors flex items-center justify-center">
          <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow" />
        </span>
        {attachment.name && (
          <span className="block px-2 py-1 text-[10px] font-medium text-slate-600 bg-white/95 truncate max-w-[200px] sm:max-w-[240px] border-t border-slate-100">
            {attachment.name}
          </span>
        )}
      </button>
    );
  }

  const content = (
    <>
      <FileText className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
      <span className="truncate min-w-0 max-w-[160px] sm:max-w-[220px] font-semibold">
        {attachment.name}
      </span>
      {showSize && attachment.size && (
        <span className="text-[10px] text-slate-400 flex-shrink-0">({attachment.size})</span>
      )}
      {attachment.url && (
        <ExternalLink className="w-3 h-3 text-slate-400 flex-shrink-0" />
      )}
    </>
  );

  if (attachment.url) {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors hover:border-[#0891b2] max-w-full min-w-0 ${className}`}
        title={`Open ${attachment.name}`}
      >
        {content}
      </a>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs max-w-full min-w-0 ${className}`}
    >
      {content}
    </span>
  );
}
