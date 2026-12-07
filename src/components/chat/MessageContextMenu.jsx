import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  EyeOff,
  Forward,
  Info,
  Reply,
  Star,
  Trash2,
} from 'lucide-react';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const MENU_ITEM_CLASS =
  'w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer transition-colors';

/**
 * Portaled, viewport-aware context menu for chat messages (reactions + message actions).
 * Measures the anchor bubble and flips/clamps within the viewport so it never clips or overlaps.
 */
export default function MessageContextMenu({
  anchorRef,
  msg,
  isMine,
  copiedMsgId,
  onClose,
  onReply,
  onCopyText,
  onToggleStar,
  onForward,
  onInfo,
  onReact,
  onDeleteForMe,
  onDeleteMessage,
}) {
  const menuRef = useRef(null);
  const [layout, setLayout] = useState({
    top: -9999,
    left: -9999,
    maxHeight: undefined,
    origin: isMine ? 'top right' : 'top left',
    theme: 'light',
    ready: false,
  });

  const updatePosition = useCallback(() => {
    const anchorEl = anchorRef.current;
    const menuEl = menuRef.current;
    if (!anchorEl || !menuEl) return;

    const padding = 10;
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const anchorRect = anchorEl.getBoundingClientRect();
    const menuWidth = menuEl.offsetWidth || 216;
    const menuHeight = menuEl.scrollHeight || 280;
    const maxAllowedHeight = Math.max(180, vh - padding * 2);
    const effectiveHeight = Math.min(menuHeight, maxAllowedHeight);
    const resolvedTheme = anchorEl.closest?.('[data-theme]')?.getAttribute('data-theme') || 'light';

    let left = isMine ? anchorRect.right - menuWidth : anchorRect.left;
    left = Math.max(padding, Math.min(left, vw - menuWidth - padding));

    const clampedBottom = Math.min(anchorRect.bottom, vh - padding);
    const clampedTop = Math.max(anchorRect.top, padding);
    const spaceBelow = vh - anchorRect.bottom - padding - gap;
    const spaceAbove = anchorRect.top - padding - gap;

    let top;
    let verticalOrigin = 'top';

    if (spaceBelow >= effectiveHeight || (spaceBelow >= spaceAbove && spaceBelow >= 140)) {
      top = Math.max(padding, Math.min(clampedBottom + gap, vh - effectiveHeight - padding));
      verticalOrigin = 'top';
    } else if (spaceAbove >= 140) {
      top = Math.max(padding, clampedTop - effectiveHeight - gap);
      verticalOrigin = 'bottom';
    } else {
      top = Math.max(padding, Math.min(clampedBottom + gap, vh - effectiveHeight - padding));
      verticalOrigin = 'top';
    }

    setLayout({
      top,
      left,
      maxHeight: maxAllowedHeight,
      origin: `${verticalOrigin} ${isMine ? 'right' : 'left'}`,
      theme: resolvedTheme,
      ready: true,
    });
  }, [anchorRef, isMine]);

  useLayoutEffect(() => {
    updatePosition();
  }, [updatePosition]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const handleResize = () => updatePosition();
    const handleScroll = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose, updatePosition]);

  if (typeof document === 'undefined') return null;

  const isCopied = copiedMsgId === msg.id;

  return createPortal(
    <div data-theme={layout.theme} className="fixed inset-0 z-[90] pointer-events-none">
      <div
        ref={menuRef}
        role="menu"
        onClick={(e) => e.stopPropagation()}
        style={{
          top: `${layout.top}px`,
          left: `${layout.left}px`,
          maxHeight: layout.maxHeight ? `${layout.maxHeight}px` : undefined,
          transformOrigin: layout.origin,
          visibility: layout.ready ? 'visible' : 'hidden',
        }}
        className="pointer-events-auto fixed w-52 sm:w-56 bg-white rounded-2xl shadow-[0_14px_40px_-8px_rgba(2,6,23,0.24)] border border-slate-200/90 overflow-y-auto overflow-x-hidden animate-in fade-in zoom-in-95 duration-100"
      >
        <div className="flex items-center justify-between px-2.5 py-2 bg-slate-50 border-b border-slate-100 sticky top-0 z-10">
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onReact?.(msg.id, emoji);
                onClose();
              }}
              className="w-7 h-7 rounded-full hover:bg-white hover:scale-125 transition-transform flex items-center justify-center text-base cursor-pointer"
              title={`React ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        <div className="py-1">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onReply?.(msg);
              onClose();
            }}
            className={MENU_ITEM_CLASS}
          >
            <Reply className="w-3.5 h-3.5 text-[#0891b2]" />
            <span>Reply</span>
          </button>

          {msg.text && (
            <button
              type="button"
              role="menuitem"
              onClick={() => onCopyText?.(msg.id, msg.text)}
              className={MENU_ITEM_CLASS}
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0891b2]" />
                  <span className="text-[#0891b2] font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleStar?.(msg.id);
              onClose();
            }}
            className={MENU_ITEM_CLASS}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                msg.isStarred ? 'text-amber-500 fill-amber-400' : 'text-slate-400'
              }`}
            />
            <span>{msg.isStarred ? 'Unstar' : 'Star'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onForward?.(msg);
              onClose();
            }}
            className={MENU_ITEM_CLASS}
          >
            <Forward className="w-3.5 h-3.5 text-slate-400" />
            <span>Forward</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onInfo?.(msg);
              onClose();
            }}
            className={MENU_ITEM_CLASS}
          >
            <Info className="w-3.5 h-3.5 text-slate-400" />
            <span>Info</span>
          </button>

          {!msg.isProblemPost && (
            <div className="mt-1 pt-1 border-t border-slate-100">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onDeleteForMe?.(msg.id);
                  onClose();
                }}
                className="w-full px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer transition-colors"
              >
                <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                <span>Delete for me</span>
              </button>

              {isMine && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onDeleteMessage?.(msg.id);
                    onClose();
                  }}
                  className="w-full px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete for everyone</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
