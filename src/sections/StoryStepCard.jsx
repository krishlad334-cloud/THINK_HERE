import React from 'react';
import { motion } from 'framer-motion';
import HumanMindStage from '../components/landing/HumanMindStage';
import { LANDING_EASE, VIEWPORT_ONCE } from '../components/landing/motionConfig';

export default function StoryStepCard({
  step,
  index,
  isLast = false,
  routeChoice,
  onSelectRoute,
  reducedMotion = false,
  nextAccent,
}) {
  const isReversed = index % 2 === 1;

  return (
    <article className="relative flex flex-col items-center">
      <div className="grid w-full grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-14">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.62, ease: LANDING_EASE }}
          className={`mx-auto max-w-2xl text-center lg:mx-0 lg:max-w-none lg:text-left lg:col-span-5 space-y-3 sm:space-y-4 ${
            isReversed ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#4C4585]/50 bg-[#15122B]/70 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#A9A4C8]">
            <span
              className={`h-2 w-2 rounded-full ${reducedMotion ? '' : 'animate-pulse'}`}
              style={{ backgroundColor: step.accent, boxShadow: `0 0 8px ${step.accent}` }}
            />
            <span>Step {step.num} of 06</span>
          </div>

          <h3 className="font-display text-2xl sm:text-4xl xl:text-[2.65rem] font-bold tracking-tight text-[#F5F3FF] leading-tight">
            <span className="mr-2.5" style={{ color: step.accent }}>
              {step.num}.
            </span>
            {step.title}
          </h3>

          <p className="max-w-xl mx-auto lg:mx-0 text-sm sm:text-base xl:text-lg leading-relaxed text-[#A9A4C8]">
            {step.desc}
          </p>
        </motion.div>

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 26, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.68, delay: 0.08, ease: LANDING_EASE }}
          className={`lg:col-span-7 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}
        >
          <HumanMindStage
            step={step}
            index={index}
            routeChoice={routeChoice}
            onSelectRoute={onSelectRoute}
            reducedMotion={reducedMotion}
          />
        </motion.div>
      </div>

      {!isLast && (
        <div
          aria-hidden="true"
          className="mt-6 sm:mt-8 lg:mt-10 flex flex-col items-center gap-1.5"
        >
          <motion.div
            initial={reducedMotion ? false : { scaleY: 0, opacity: 0 }}
            whileInView={{ scaleY: 1, opacity: 0.6 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.55, ease: LANDING_EASE }}
            className="h-10 sm:h-14 w-[2px] origin-top rounded-full"
            style={{
              background: `linear-gradient(to bottom, ${step.accent}, ${nextAccent || step.accent})`,
            }}
          />
          <motion.span
            initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 0.85 }}
            viewport={VIEWPORT_ONCE}
            transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.2 }}
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: nextAccent || step.accent,
              boxShadow: `0 0 10px ${nextAccent || step.accent}`,
            }}
          />
        </div>
      )}
    </article>
  );
}
