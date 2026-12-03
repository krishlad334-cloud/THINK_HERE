import React from 'react';
import { motion } from 'framer-motion';
import HumanMindStage from '../components/landing/HumanMindStage';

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
          initial={reducedMotion ? false : { opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className={`mx-auto max-w-2xl text-center lg:mx-0 lg:max-w-none lg:text-left lg:col-span-5 space-y-3 sm:space-y-4 ${
            isReversed ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#4C4585]/50 bg-[#15122B]/70 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#A9A4C8]">
            <span
              className="h-2 w-2 rounded-full"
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

        <div className={`lg:col-span-7 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}>
          <HumanMindStage
            step={step}
            index={index}
            routeChoice={routeChoice}
            onSelectRoute={onSelectRoute}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>

      {!isLast && (
        <div
          aria-hidden="true"
          className="mt-6 sm:mt-8 lg:mt-10 flex flex-col items-center gap-1.5"
        >
          <div
            className="h-10 sm:h-14 w-[2px] rounded-full opacity-55"
            style={{
              background: `linear-gradient(to bottom, ${step.accent}, ${nextAccent || step.accent})`,
            }}
          />
          <span
            className="h-2 w-2 rounded-full opacity-75"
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
