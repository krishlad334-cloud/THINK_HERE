import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STORY_STEPS } from '../data/landingStorySteps';
import StoryStepCard from './StoryStepCard';
import { MotionReveal } from '../components/landing/MotionPrimitives';
import { LANDING_EASE, VIEWPORT_ONCE } from '../components/landing/motionConfig';

export default function HowItWorks({ reducedMotion = false }) {
  const [routeChoice, setRouteChoice] = useState('human');

  useEffect(() => {
    const refreshId = setTimeout(() => ScrollTrigger.refresh(), 240);
    return () => clearTimeout(refreshId);
  }, []);

  return (
    <section
      id="how-it-works"
      className="relative py-16 sm:py-20 lg:py-24"
    >
      <div className="landing-container">
        <MotionReveal
          reducedMotion={reducedMotion}
          className="mx-auto mb-14 sm:mb-20 max-w-3xl xl:max-w-4xl text-center space-y-3"
        >
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl xl:text-[3.25rem]">
            From Overthinking to{' '}
            <span className="bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] bg-clip-text text-transparent">
              Clear Solution
            </span>
          </h2>
          <p className="text-sm sm:text-base xl:text-lg text-[#A9A4C8]">
            Six moments inside one human mind—see how chaos transforms into a 24-hour action plan, step by step.
          </p>
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { scaleX: 0, opacity: 0 }}
            whileInView={{ scaleX: 1, opacity: 1 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.7, delay: 0.18, ease: LANDING_EASE }}
            className="mx-auto mt-3 h-[2px] w-24 origin-center rounded-full bg-gradient-to-r from-[#A855F7] to-[#5EEAD4]"
          />
        </MotionReveal>

        <div className="space-y-12 sm:space-y-16 lg:space-y-20">
          {STORY_STEPS.map((step, idx) => (
            <StoryStepCard
              key={step.num}
              step={step}
              index={idx}
              isLast={idx === STORY_STEPS.length - 1}
              routeChoice={routeChoice}
              onSelectRoute={setRouteChoice}
              reducedMotion={reducedMotion}
              nextAccent={STORY_STEPS[idx + 1]?.accent}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
