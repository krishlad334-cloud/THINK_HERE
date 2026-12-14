import React, { useEffect, useRef, useState } from 'react';
import { Camera, Image, Pencil, Trash2 } from 'lucide-react';

export default function AvatarPhotoEditor({ hasPhoto, onPhotoSelected, onRemovePhoto }) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);
  const libraryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onPhotoSelected(file);
  };

  const openPicker = (inputRef) => {
    setIsOpen(false);
    inputRef.current?.click();
  };

  return (
    <div className="absolute bottom-0 right-0 z-20" ref={wrapperRef}>
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*"
        onChange={selectPhoto}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={selectPhoto}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label="Edit profile photo"
        aria-expanded={isOpen}
        className="p-1.5 rounded-full bg-[#020617] hover:bg-[#091528] text-white shadow-md transition-transform hover:scale-110"
      >
        <Pencil className="w-3.5 h-3.5 text-[#0891b2]" />
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => openPicker(libraryInputRef)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Image className="h-4 w-4 text-slate-500" />
            Change picture
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => openPicker(cameraInputRef)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Camera className="h-4 w-4 text-slate-500" />
            Take photo
          </button>
          {hasPhoto && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                onRemovePhoto();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete photo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
