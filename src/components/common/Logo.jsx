import React from 'react';

export function LogoIcon({ className = 'w-full h-full', dark = false }) {
  const leftStroke = dark ? '#A855F7' : '#0e7490';
  const rightStroke = dark ? '#5EEAD4' : '#22d3ee';
  const innerStroke = dark ? '#99F6E4' : '#67e8f9';

  return (
    <svg viewBox="0 0 100 100" fill="none" className={className}>
      <path
        d="M48 20 C42 18, 35 22, 33 28 C28 29, 25 34, 27 40 C23 44, 24 51, 28 55 C25 60, 29 67, 35 68 C39 69, 43 67, 48 65"
        stroke={leftStroke}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M42 32 C38 34, 38 42, 44 42" stroke={leftStroke} strokeWidth="5" strokeLinecap="round" />
      <path d="M36 48 C38 52, 44 54, 45 50" stroke={leftStroke} strokeWidth="5" strokeLinecap="round" />
      <path d="M48 20 L48 65" stroke={leftStroke} strokeWidth="6" strokeLinecap="round" />

      <path
        d="M52 20 C68 20, 78 32, 78 46 C78 56, 70 62, 65 67 L52 67"
        stroke={rightStroke}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="56" cy="38" r="4" stroke={innerStroke} strokeWidth="4" />
      <path d="M56 42 L53 62" stroke={rightStroke} strokeWidth="4.5" strokeLinecap="round" />

      <path d="M38 74 L62 74" stroke={leftStroke} strokeWidth="5" strokeLinecap="round" />
      <path d="M41 81 L59 81" stroke={leftStroke} strokeWidth="5" strokeLinecap="round" />
      <path d="M45 87 C47 91, 53 91, 55 87" stroke={rightStroke} strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ size = 'md', showTagline = false, showText = true, dark = false, className = '' }) {
  const iconSizes = {
    xs: 'w-6 h-6',
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  };

  const textSizes = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl',
  };

  const iconClass = iconSizes[size] || iconSizes.md;
  const textClass = textSizes[size] || textSizes.md;

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`relative flex-shrink-0 rounded-xl overflow-hidden p-1.5 flex items-center justify-center ${iconClass} group ${
          dark
            ? 'bg-[#15122B]/85 border border-[#4C4585]/60 shadow-[0_0_24px_rgba(168,85,247,0.22)]'
            : 'bg-white border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.06)]'
        }`}
      >
        <LogoIcon dark={dark} className="w-full h-full object-contain transform transition-transform group-hover:scale-105" />
      </div>

      {showText && (
        <div className="flex flex-col justify-center leading-none">
          <div className="flex items-baseline gap-1.5">
            <span className={`font-black tracking-tight ${textClass}`}>
              <span className={dark ? 'text-white' : 'text-[#020617]'}>Over</span>
              <span className={dark ? 'text-[#5EEAD4]' : 'text-[#22d3ee]'}>Think</span>
            </span>
          </div>
          {showTagline && (
            <span className={`text-[10px] font-medium tracking-tight mt-0.5 ${dark ? 'text-[#A9A4C8]' : 'text-slate-400'}`}>
              Every Thought Deserves a Solution
            </span>
          )}
        </div>
      )}
    </div>
  );
}
