import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const THOUGHTS = [
  'Should I pivot my SaaS pricing model?',
  'How do I negotiate my VP Engineering offer?',
  'Is my business idea worth pursuing?',
];

export default function ThoughtChips({ reducedMotion = false, onSelectChip }) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % THOUGHTS.length);
    }, 2600);
    return () => clearInterval(id);
  }, [reducedMotion]);

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-wrap gap-2.5 pt-1"
      aria-label="Example thoughts shared on OverThink"
    >
      {THOUGHTS.map((text, idx) => {
        const isActive = idx === activeIdx;
        return (
          <motion.button
            key={text}
            type="button"
            onClick={() => {
              setActiveIdx(idx);
              onSelectChip?.(text);
            }}
            whileHover={reducedMotion ? undefined : { y: -2 }}
            whileTap={reducedMotion ? undefined : { scale: 0.97 }}
            animate={
              reducedMotion
                ? undefined
                : {
                    scale: isActive ? 1.02 : 0.985,
                  }
            }
            transition={{ duration: 0.3 }}
            className={`relative inline-flex max-w-full items-center gap-2 overflow-hidden rounded-full border px-3 py-1.5 sm:px-3.5 sm:py-2 text-left text-[11px] sm:text-xs xl:text-sm font-medium backdrop-blur-md transition-colors cursor-pointer ${
              isActive
                ? 'border-[#5EEAD4]/70 text-[#F5F3FF] shadow-[0_0_22px_rgba(94,234,212,0.22)]'
                : 'border-[#4C4585]/45 bg-[#15122B]/50 text-[#A9A4C8] hover:text-[#F5F3FF]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="hero-active-thought-chip"
                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                className="pointer-events-none absolute inset-0 rounded-full bg-[#15122B]/90"
              />
            )}
            <span
              className={`relative z-10 h-2 w-2 shrink-0 rounded-full transition-all ${
                isActive
                  ? 'bg-[#5EEAD4] shadow-[0_0_10px_#5EEAD4] scale-110'
                  : 'bg-[#5EEAD4]/40'
              }`}
            />
            <span className="relative z-10">&ldquo;{text}&rdquo;</span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}
