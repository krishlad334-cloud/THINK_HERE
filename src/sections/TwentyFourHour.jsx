import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Clock } from 'lucide-react';
import { MotionReveal } from '../components/landing/MotionPrimitives';
import {
  LANDING_EASE,
  staggerContainerVariant,
  staggerItemVariant,
  VIEWPORT_ONCE,
} from '../components/landing/motionConfig';

gsap.registerPlugin(ScrollTrigger);

const RADIUS = 104;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function TwentyFourHour({ reducedMotion = false }) {
  const sectionRef = useRef(null);
  const ringRef = useRef(null);
  const [hours, setHours] = useState(reducedMotion ? 24 : 0);
  const [solved, setSolved] = useState(reducedMotion ? 12400 : 0);
  const [clarity, setClarity] = useState(reducedMotion ? 98 : 0);

  useEffect(() => {
    if (!sectionRef.current || reducedMotion) return undefined;

    const counters = { h: 0, s: 0, c: 0 };

    const ctx = gsap.context(() => {
      if (ringRef.current) {
        gsap.fromTo(
          ringRef.current,
          { strokeDashoffset: CIRCUMFERENCE },
          {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 75%',
              end: 'center center',
              scrub: 0.4,
            },
          }
        );
      }

      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 70%',
        once: true,
        onEnter: () => {
          gsap.to(counters, {
            h: 24,
            s: 12400,
            c: 98,
            duration: 1.4,
            ease: 'power3.out',
            onUpdate: () => {
              setHours(Math.round(counters.h));
              setSolved(Math.round(counters.s));
              setClarity(Math.round(counters.c));
            },
          });
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section id="promise-24h" ref={sectionRef} className="relative py-14 sm:py-16 lg:py-20">
      <div className="landing-container grid grid-cols-1 items-center gap-10 sm:gap-12 lg:grid-cols-12 xl:gap-16">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.9, y: 18 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.7, ease: LANDING_EASE }}
          className="flex justify-center lg:col-span-5"
        >
          <div className="relative flex h-56 w-56 min-[400px]:h-64 min-[400px]:w-64 sm:h-72 sm:w-72 xl:h-80 xl:w-80 2xl:h-96 2xl:w-96 items-center justify-center rounded-full border border-[#4C4585]/60 bg-[#15122B]/70 shadow-[0_0_80px_rgba(250,204,21,0.16)] backdrop-blur-xl">
            <motion.div
              aria-hidden="true"
              animate={reducedMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
              className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-[#5EEAD4]/25 will-change-transform"
            />
            <svg className="h-full w-full -rotate-90" viewBox="0 0 240 240">
              <defs>
                <linearGradient id="promise24Grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A855F7" />
                  <stop offset="55%" stopColor="#5EEAD4" />
                  <stop offset="100%" stopColor="#FACC15" />
                </linearGradient>
              </defs>
              <circle
                cx="120"
                cy="120"
                r={RADIUS}
                stroke="rgba(76, 69, 133, 0.35)"
                strokeWidth="12"
                fill="none"
              />
              <circle
                ref={ringRef}
                cx="120"
                cy="120"
                r={RADIUS}
                stroke="url(#promise24Grad)"
                strokeWidth="12"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={reducedMotion ? 0 : CIRCUMFERENCE}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <Clock className="mb-1.5 h-5 w-5 text-[#FACC15]" />
              <div className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold text-[#F5F3FF]">
                {String(hours).padStart(2, '0')}h
              </div>
              <div className="mt-1 text-[11px] uppercase tracking-[0.2em] text-[#5EEAD4]">
                Max Delivery
              </div>
            </div>
          </div>
        </motion.div>

        <div className="space-y-6 lg:col-span-7 text-center lg:text-left">
          <MotionReveal reducedMotion={reducedMotion} className="space-y-4">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl xl:text-[3.25rem]">
              Clarity Before Tomorrow Ends.
            </h2>
            <p className="mx-auto lg:mx-0 max-w-2xl text-sm leading-relaxed text-[#A9A4C8] sm:text-base xl:text-lg">
              No waiting weeks for calendar invites. Submit once and get a
              focused, practical solution within 24 hours.
            </p>
          </MotionReveal>

          <motion.div
            variants={reducedMotion ? undefined : staggerContainerVariant}
            initial={reducedMotion ? false : 'hidden'}
            whileInView="visible"
            viewport={VIEWPORT_ONCE}
            custom={0.1}
            className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3 text-left"
          >
            <motion.div
              variants={reducedMotion ? undefined : staggerItemVariant}
              whileHover={reducedMotion ? undefined : { y: -4 }}
              className="rounded-2xl border border-[#4C4585]/50 bg-[#15122B]/65 p-5 xl:p-6 backdrop-blur-md transition-colors hover:border-[#FACC15]/50"
            >
              <div className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#FACC15]">
                {hours}h
              </div>
              <div className="mt-1 text-xs xl:text-sm text-[#A9A4C8]">
                Guaranteed solution turnaround
              </div>
            </motion.div>
            <motion.div
              variants={reducedMotion ? undefined : staggerItemVariant}
              whileHover={reducedMotion ? undefined : { y: -4 }}
              className="rounded-2xl border border-[#4C4585]/50 bg-[#15122B]/65 p-5 xl:p-6 backdrop-blur-md transition-colors hover:border-[#5EEAD4]/50"
            >
              <div className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#5EEAD4]">
                {solved.toLocaleString()}+
              </div>
              <div className="mt-1 text-xs xl:text-sm text-[#A9A4C8]">
                Thoughts solved cleanly
              </div>
            </motion.div>
            <motion.div
              variants={reducedMotion ? undefined : staggerItemVariant}
              whileHover={reducedMotion ? undefined : { y: -4 }}
              className="rounded-2xl border border-[#4C4585]/50 bg-[#15122B]/65 p-5 xl:p-6 backdrop-blur-md transition-colors hover:border-[#A855F7]/50"
            >
              <div className="font-display text-2xl sm:text-3xl xl:text-4xl font-bold text-[#A855F7]">
                {clarity}%
              </div>
              <div className="mt-1 text-xs xl:text-sm text-[#A9A4C8]">
                Users report immediate clarity
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
