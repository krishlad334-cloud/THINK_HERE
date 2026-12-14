import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Pause, Play, ZoomIn } from 'lucide-react';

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

const BUBBLE_WAVE_HEIGHTS = [7, 13, 18, 10, 20, 14, 9, 17, 22, 12, 16, 10, 19, 13, 8, 15, 11, 14];

function WhatsAppAudioBubble({ attachment, showSize }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return undefined;
    const onTime = () => setCurrentSec(el.currentTime || 0);
    const onMeta = () => {
      if (Number.isFinite(el.duration)) setDurationSec(el.duration);
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentSec(0);
    };
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('ended', onEnded);
    return () => {
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onMeta);
      el.removeEventListener('ended', onEnded);
    };
  }, [attachment.url]);

  const togglePlay = (e) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const formatTimer = (sec = 0) => {
    const safe = Math.max(0, Math.floor(sec));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
  };

  const ratio = durationSec > 0 ? Math.min(1, Math.max(0, currentSec / durationSec)) : 0;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-[235px] sm:w-[260px] rounded-2xl border border-slate-200/90 bg-slate-50 px-3 py-2 flex items-center gap-2.5"
    >
      <audio ref={audioRef} preload="metadata" src={attachment.url} className="hidden" />
      <button
        type="button"
        onClick={togglePlay}
        className="w-9 h-9 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-[3px] h-5">
          {BUBBLE_WAVE_HEIGHTS.map((h, i) => {
            const active = i / BUBBLE_WAVE_HEIGHTS.length <= ratio;
            return (
              <span
                key={i}
                style={{ height: `${h}px` }}
                className={`w-[3px] rounded-full transition-colors ${
                  active ? 'bg-[#00a884]' : 'bg-slate-300'
                }`}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
          <span className="tabular-nums">
            {durationSec > 0
              ? `${formatTimer(isPlaying || currentSec > 0 ? currentSec : durationSec)}`
              : 'Voice note'}
          </span>
          {showSize && attachment.size && <span>{attachment.size}</span>}
        </div>
      </div>
    </div>
  );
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
    return <WhatsAppAudioBubble attachment={attachment} showSize={showSize} />;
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
