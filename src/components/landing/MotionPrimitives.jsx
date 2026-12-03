import React from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { LANDING_EASE, VIEWPORT_ONCE } from './motionConfig';

/**
 * Top viewport scroll progress indicator driven by scrollYProgress.
 */
export function ScrollProgressBar({ reducedMotion = false }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  if (reducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-[60] h-[2.5px] origin-left bg-gradient-to-r from-[#A855F7] via-[#5EEAD4] to-[#FACC15] shadow-[0_0_12px_rgba(94,234,212,0.55)]"
    />
  );
}

/**
 * Motion wrapper that reveals section headings and copy smoothly on scroll.
 */
export function MotionReveal({
  children,
  delay = 0,
  y = 22,
  x = 0,
  scale = 1,
  reducedMotion = false,
  className = '',
}) {
  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, x, scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.65, delay, ease: LANDING_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Ambient luminous particles drifting slowly behind the landing experience.
 */
export function AmbientParticles({ reducedMotion = false }) {
  if (reducedMotion) return null;

  const particles = [
    { left: '12%', top: '18%', size: 5, color: '#A855F7', dur: 7.5, delay: 0 },
    { left: '28%', top: '62%', size: 4, color: '#5EEAD4', dur: 9.2, delay: 1.1 },
    { left: '48%', top: '26%', size: 6, color: '#5EEAD4', dur: 8.4, delay: 0.4 },
    { left: '68%', top: '74%', size: 5, color: '#FACC15', dur: 10.2, delay: 1.6 },
    { left: '84%', top: '22%', size: 4, color: '#F472B6', dur: 8.8, delay: 0.8 },
    { left: '91%', top: '56%', size: 5, color: '#A855F7', dur: 9.6, delay: 2.0 },
  ];

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {particles.map((p, idx) => (
        <motion.span
          key={idx}
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            boxShadow: `0 0 14px ${p.color}`,
          }}
          animate={{
            y: [0, -24, 0],
            x: [0, idx % 2 === 0 ? 12 : -12, 0],
            opacity: [0.18, 0.55, 0.18],
            scale: [0.9, 1.25, 0.9],
          }}
          transition={{
            duration: p.dur,
            delay: p.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute rounded-full will-change-transform"
        />
      ))}
    </div>
  );
}
