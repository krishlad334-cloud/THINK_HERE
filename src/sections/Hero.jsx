import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCheck, ChevronDown, MessageSquare, PhoneCall, ShieldCheck, Video } from 'lucide-react';
import MagneticButton from '../components/landing/MagneticButton';
import ThoughtChips from '../components/landing/ThoughtChips';
import { LANDING_EASE } from '../components/landing/motionConfig';

const HEADLINE_WORDS = [
  { text: 'Every', grad: false },
  { text: 'Thought', grad: true },
  { text: 'Deserves', grad: false },
  { text: 'a', grad: false },
  { text: 'Solution.', grad: true },
];

export default function Hero({
  onStartThink,
  onExplore,
  isAuthenticated = false,
  onGoToApp,
  reducedMotion = false,
}) {
  const [heroThought, setHeroThought] = useState('');

  return (
    <section
      id="hero"
      className="relative flex min-h-[100dvh] flex-col justify-between pt-20 pb-6 sm:pt-24 sm:pb-8 lg:pt-24 lg:pb-8 overflow-hidden"
    >
      <div className="landing-container my-auto grid grid-cols-1 items-center gap-8 sm:gap-10 py-4 sm:py-6 lg:grid-cols-12 lg:gap-10 xl:gap-14">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: LANDING_EASE }}
          className="relative z-20 space-y-5 sm:space-y-6 lg:col-span-6"
        >
          <h1 className="font-display text-[2.15rem] font-bold leading-[1.06] tracking-tight text-[#F5F3FF] sm:text-5xl md:text-[3.5rem] lg:text-[clamp(2.85rem,4.1vw,4.6rem)]">
            {HEADLINE_WORDS.map((w, idx) => (
              <span key={w.text} className="mr-2.5 sm:mr-3 xl:mr-3.5 inline-block overflow-hidden align-bottom pb-1">
                <motion.span
                  initial={reducedMotion ? false : { y: '115%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.65,
                    delay: 0.1 + idx * 0.07,
                    ease: LANDING_EASE,
                  }}
                  className={`inline-block ${
                    w.grad
                      ? 'bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] bg-clip-text text-transparent'
                      : 'text-[#F5F3FF]'
                  }`}
                >
                  {w.text}
                </motion.span>
              </span>
            ))}
          </h1>

          <p className="max-w-xl xl:max-w-2xl text-sm leading-relaxed text-[#A9A4C8] sm:text-base md:text-lg">
            Share any thought, question, business idea, or career challenge — and get clear, practical guidance from verified human consultants within{' '}
            <span className="font-semibold text-[#F5F3FF]">24 hours</span>.
          </p>

          <ThoughtChips
            reducedMotion={reducedMotion}
            onSelectChip={(chipText) => setHeroThought(chipText)}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = heroThought.trim();
              if (isAuthenticated) {
                onGoToApp?.(clean);
              } else {
                onStartThink?.(clean);
              }
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-[#4C4585]/60 bg-[#15122B]/85 p-1.5 backdrop-blur-xl shadow-[0_8px_30px_rgba(10,8,22,0.5)] focus-within:border-[#5EEAD4]/80 transition-colors max-w-xl"
          >
            <div className="flex items-center gap-2 flex-1 px-3 py-1.5 min-w-0">
              <MessageSquare className="h-4 w-4 text-[#5EEAD4] flex-shrink-0" />
              <input
                type="text"
                value={heroThought}
                onChange={(e) => setHeroThought(e.target.value)}
                placeholder="Type a thought, decision, or blocker..."
                aria-label="Type your thought"
                className="w-full bg-transparent text-xs sm:text-sm text-[#F5F3FF] placeholder:text-[#A9A4C8]/75 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0A0816] shadow-[0_0_20px_rgba(168,85,247,0.3)] hover:opacity-95 transition cursor-pointer flex-shrink-0"
            >
              <span>{heroThought.trim() ? 'Get Clarity Now' : isAuthenticated ? 'Open Workspace' : 'Share your thought'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
            <MagneticButton
              variant="secondary"
              reducedMotion={reducedMotion}
              onClick={() => onExplore?.('#how-it-works')}
            >
              <span>See how it works</span>
            </MagneticButton>
            <button
              type="button"
              onClick={() => onExplore?.('#preview')}
              className="text-xs sm:text-sm font-semibold text-[#5EEAD4] hover:text-[#F5F3FF] transition-colors px-2 py-2 cursor-pointer"
            >
              Preview Consultation Room &rarr;
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.2, ease: LANDING_EASE }}
          className="relative lg:col-span-6"
        >
          <div className="relative mx-auto max-w-lg rounded-3xl border border-[#4C4585]/60 bg-[#15122B]/90 p-5 sm:p-6 shadow-[0_24px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-[#4C4585]/40 pb-3.5 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#A855F7] to-[#5EEAD4] text-xs font-black text-[#0A0816]">
                  AK
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[#F5F3FF]">
                    <span>Ananya Kapoor</span>
                    <ShieldCheck className="h-4 w-4 text-[#5EEAD4]" />
                  </div>
                  <p className="text-xs text-emerald-400 font-medium">Online • Verified Product Advisor</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-xl border border-[#4C4585]/50 bg-[#0A0816]/70 p-2 text-[#5EEAD4]">
                  <PhoneCall className="h-4 w-4" />
                </span>
                <span className="rounded-xl border border-[#4C4585]/50 bg-[#0A0816]/70 p-2 text-[#A855F7]">
                  <Video className="h-4 w-4" />
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-xs border border-[#5EEAD4]/35 bg-[#5EEAD4]/12 p-3.5 text-[#F5F3FF]">
                <p>
                  We have 180 trial signups this month, but only 4% convert. Should we cut pricing or fix onboarding first?
                </p>
                <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-[#A9A4C8]">
                  <span>10:14 AM</span>
                  <CheckCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                </div>
              </div>

              <div className="mr-auto max-w-[90%] rounded-2xl rounded-tl-xs border border-[#4C4585]/60 bg-[#0A0816]/80 p-3.5 text-[#F5F3FF]">
                <p className="leading-relaxed">
                  Keep pricing steady for now. Segment the last 20 non-converting trials by day-1 activation — most SaaS funnels double conversion by removing setup friction before changing price.
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-[#A9A4C8]">
                  <span className="text-[#5EEAD4] font-semibold">1-on-1 Consultation Active</span>
                  <span>10:16 AM</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <button
        type="button"
        onClick={() => onExplore?.('#how-it-works')}
        className="relative z-20 mx-auto mt-4 lg:mt-2 flex flex-col items-center gap-1 self-center text-[11px] font-medium uppercase tracking-[0.2em] text-[#A9A4C8] transition hover:text-[#5EEAD4] cursor-pointer"
      >
        <span>Scroll to see how it works</span>
        <ChevronDown className="h-4 w-4 animate-bounce text-[#5EEAD4]" />
      </button>
    </section>
  );
}
