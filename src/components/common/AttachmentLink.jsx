import React from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export default function AttachmentLink({ attachment, className = '', showSize = true }) {
  if (!attachment) return null;

  const content = (
    <>
      <FileText className="w-3.5 h-3.5 text-[#0891b2] flex-shrink-0" />
      <span className="truncate max-w-[160px] font-semibold">{attachment.name}</span>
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
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors hover:border-[#0891b2] ${className}`}
        title={`Open ${attachment.name}`}
      >
        {content}
      </a>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs ${className}`}>
      {content}
    </span>
  );
}
