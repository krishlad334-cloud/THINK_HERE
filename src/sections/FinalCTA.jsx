import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import MagneticButton from '../components/landing/MagneticButton';
import { LANDING_EASE, VIEWPORT_ONCE } from '../components/landing/motionConfig';

export default function FinalCTA({
  onStartThink,
  onSignIn,
  isAuthenticated = false,
  onGoToApp,
  reducedMotion = false,
}) {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'center center'],
  });
  const glowScale = useTransform(scrollYProgress, [0, 1], [0.72, 1.08]);
  const glowOpacity = useTransform(scrollYProgress, [0, 1], [0.35, 1]);

  return (
    <section
      id="final-cta"
      ref={sectionRef}
      className="relative flex items-center justify-center py-16 sm:py-20 lg:py-24 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          style={reducedMotion ? undefined : { scale: glowScale, opacity: glowOpacity }}
          className="h-[340px] w-[340px] sm:h-[520px] sm:w-[520px] rounded-full bg-gradient-radial from-[#FACC15]/25 via-[#A855F7]/18 to-transparent blur-3xl animate-pulse-glow will-change-transform"
        />
      </div>

      <div className="landing-container relative z-20 text-center">
        <div className="mx-auto max-w-4xl xl:max-w-5xl space-y-6 sm:space-y-7">
          <motion.h2
            initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.65, delay: 0.06, ease: LANDING_EASE }}
            className="font-display text-3xl min-[400px]:text-4xl font-bold tracking-tight text-[#F5F3FF] sm:text-6xl xl:text-[4.25rem]"
          >
            Every Thought Deserves a{' '}
            <span className="bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] bg-clip-text text-transparent">
              Solution.
            </span>
          </motion.h2>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.65, delay: 0.14, ease: LANDING_EASE }}
            className="mx-auto max-w-xl xl:max-w-2xl text-base text-[#A9A4C8] sm:text-lg xl:text-xl"
          >
            Clear the open tabs in your mind. Share your thought now and move
            forward with human expertise or AI clarity within 24 hours.
          </motion.p>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.65, delay: 0.22, ease: LANDING_EASE }}
            className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2"
          >
            <MagneticButton
              reducedMotion={reducedMotion}
              onClick={isAuthenticated ? onGoToApp : onStartThink}
            >
              <span>{isAuthenticated ? 'Open Workspace' : 'Share your thought'}</span>
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>

            {!isAuthenticated && (
              <MagneticButton
                variant="secondary"
                reducedMotion={reducedMotion}
                onClick={onSignIn}
              >
                <span>Sign In</span>
              </MagneticButton>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
