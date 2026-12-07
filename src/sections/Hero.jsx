import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import MagneticButton from '../components/landing/MagneticButton';
import FloatingWindow from '../components/landing/FloatingWindow';
import ThoughtChips from '../components/landing/ThoughtChips';
import { LANDING_EASE } from '../components/landing/motionConfig';

gsap.registerPlugin(ScrollTrigger);

const HEADLINE_WORDS = [
  { text: 'Every', grad: false },
  { text: 'Thought', grad: true },
  { text: 'Deserves', grad: false },
  { text: 'a', grad: false },
  { text: 'Solution.', grad: true },
];

const CHAOTIC_WINDOWS = [
  { id: 'w1', variant: 'article', title: 'startup-advice.blog', x: '1%', y: '6%', mx: '1%', my: '4%', w: 'w-28 min-[400px]:w-32 sm:w-44 lg:w-40 xl:w-48 2xl:w-56', rot: -6, depth: 1.2, z: 'z-10' },
  { id: 'w2', variant: 'analytics', title: 'metrics-overload.io', r: '1%', y: '4%', mr: '1%', my: '4%', w: 'w-28 min-[400px]:w-32 sm:w-44 lg:w-40 xl:w-48 2xl:w-56', rot: 5, depth: 1.0, z: 'z-0' },
  { id: 'w3', variant: 'video', title: '10x-founder-talk.mp4', x: '27%', y: '30%', mx: '26%', my: '27%', w: 'w-32 min-[400px]:w-36 sm:w-48 lg:w-44 xl:w-52 2xl:w-60', rot: -2, depth: 1.5, z: 'z-20' },
  { id: 'w4', variant: 'grid', title: 'competitor-research', r: '2%', y: '47%', mr: '1%', my: '51%', w: 'w-28 min-[400px]:w-32 sm:w-44 lg:w-40 xl:w-48 2xl:w-56', rot: 6, depth: 1.3, z: 'z-10' },
  { id: 'w5', variant: 'article', title: 'reddit-thread-492', x: '0%', y: '42%', mx: '0%', my: '38%', w: 'w-28 min-[400px]:w-32 sm:w-40 lg:w-40 xl:w-44 2xl:w-52', rot: 7, depth: 1.35, z: 'z-10' },
  { id: 'w6', variant: 'analytics', title: 'pricing-calculator', x: '14%', y: '65%', mx: '8%', my: '65%', w: 'w-28 min-[400px]:w-32 sm:w-44 lg:w-40 xl:w-48 2xl:w-56', rot: -5, depth: 1.15, z: 'z-20' },
  { id: 'w7', variant: 'sticky', title: '', r: '6%', y: '75%', mr: '4%', my: '77%', w: '!w-24 min-[400px]:!w-28 sm:!w-36 xl:!w-40 2xl:!w-44', rot: -7, depth: 1.65, z: 'z-20' },
  { id: 'w8', variant: 'papers', title: '', x: '34%', y: '2%', mx: '33%', my: '0%', w: '!w-24 min-[400px]:!w-28 sm:!w-36 xl:!w-40 2xl:!w-44', rot: 7, depth: 1.45, z: 'z-10' },
  { id: 'w9', variant: 'camera', title: '', r: '0%', y: '30%', mr: '0%', my: '29%', w: 'scale-90 sm:scale-100 xl:scale-110', rot: -4, depth: 1.75, z: 'z-30' },
];

export default function Hero({
  onStartThink,
  onExplore,
  isAuthenticated = false,
  onGoToApp,
  isMobile = false,
  reducedMotion = false,
}) {
  const [heroThought, setHeroThought] = useState('');
  const sectionRef = useRef(null);
  const windowsRef = useRef([]);
  const targetMouseRef = useRef({ x: 0, y: 0 });
  const smoothMouseRef = useRef({ x: 0, y: 0 });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const copyScrollY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const copyScrollOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0.2]);
  const scrollCueOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);

  useEffect(() => {
    if (reducedMotion) return undefined;

    const onMove = (e) => {
      if (isMobile) return;
      targetMouseRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMouseRef.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    let rafId = null;
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const alpha = 1 - Math.exp(-6.5 * dt);

      const sm = smoothMouseRef.current;
      const tg = targetMouseRef.current;
      sm.x += (tg.x - sm.x) * alpha;
      sm.y += (tg.y - sm.y) * alpha;

      const t = now / 1000;
      windowsRef.current.forEach((el, idx) => {
        if (!el) return;
        const depth = Number(el.dataset.depth) || 1;
        const rot = Number(el.dataset.rot) || 0;
        const driftX = Math.sin(t * 0.9 + idx * 0.85) * (isMobile ? 4.5 : 3.5);
        const driftY = Math.cos(t * 0.75 + idx * 1.1) * (isMobile ? 5.5 : 4.0);
        const dx = (isMobile ? 0 : sm.x * depth * 14) + driftX;
        const dy = (isMobile ? 0 : sm.y * depth * 12) + driftY;
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;
      });
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    rafId = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isMobile, reducedMotion]);

  useEffect(() => {
    if (!sectionRef.current || reducedMotion) return undefined;

    const ctx = gsap.context(() => {
      const items = windowsRef.current.filter(Boolean);
      gsap.to(items, {
        scale: 0.86,
        opacity: 0,
        y: -40,
        stagger: 0.025,
        ease: 'power2.inOut',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'center top',
          end: 'bottom top',
          scrub: 0.75,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const visibleWindows = CHAOTIC_WINDOWS;

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative flex min-h-[100dvh] flex-col justify-between pt-20 pb-6 sm:pt-24 sm:pb-8 lg:pt-24 lg:pb-7 overflow-hidden"
    >
      <div className="landing-container my-auto grid grid-cols-1 items-center gap-8 sm:gap-10 py-4 sm:py-6 lg:grid-cols-12 lg:gap-10 xl:gap-14">
        <motion.div
          style={reducedMotion ? undefined : { y: copyScrollY, opacity: copyScrollOpacity }}
          className="relative z-20 space-y-5 sm:space-y-6 lg:col-span-6 will-change-transform"
        >
          <h1 className="font-display text-[2.15rem] font-bold leading-[1.06] tracking-tight text-[#F5F3FF] sm:text-5xl md:text-[3.5rem] lg:text-[clamp(2.85rem,4.1vw,4.85rem)]">
            {HEADLINE_WORDS.map((w, idx) => (
              <span key={w.text} className="mr-2.5 sm:mr-3 xl:mr-3.5 inline-block overflow-hidden align-bottom pb-1">
                <motion.span
                  initial={reducedMotion ? false : { y: '115%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.68,
                    delay: 0.16 + idx * 0.08,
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

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45, ease: LANDING_EASE }}
            className="max-w-xl xl:max-w-2xl text-sm leading-relaxed text-[#A9A4C8] sm:text-base md:text-lg xl:text-xl"
          >
            Share any thought, question, problem, business idea, or career
            challenge—and get clear, meaningful solutions from vetted human
            consultants or AI within <span className="font-semibold text-[#F5F3FF]">24 hours</span>.
          </motion.p>

          <ThoughtChips
            reducedMotion={reducedMotion}
            onSelectChip={(chipText) => setHeroThought(chipText)}
          />

          <motion.form
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.54, ease: LANDING_EASE }}
            onSubmit={(e) => {
              e.preventDefault();
              const clean = heroThought.trim();
              if (isAuthenticated) {
                onGoToApp?.(clean);
              } else {
                onStartThink?.(clean);
              }
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-[#4C4585]/60 bg-[#15122B]/80 p-1.5 backdrop-blur-xl shadow-[0_8px_30px_rgba(10,8,22,0.5)] focus-within:border-[#5EEAD4]/80 transition-colors max-w-xl"
          >
            <div className="flex items-center gap-2 flex-1 px-2.5 py-1.5 min-w-0">
              <Sparkles className="h-4 w-4 text-[#5EEAD4] flex-shrink-0" />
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
          </motion.form>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6, ease: LANDING_EASE }}
            className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1"
          >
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
          </motion.div>
        </motion.div>

        <div className="relative flex min-h-[340px] min-[420px]:min-h-[380px] sm:min-h-[440px] md:min-h-[470px] lg:col-span-6 lg:min-h-[470px] xl:min-h-[540px] 2xl:min-h-[590px] items-center justify-center overflow-visible">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <div className="absolute left-10 top-10 h-32 w-32 xl:h-44 xl:w-44 rounded-full bg-[#A855F7]/25 blur-2xl animate-float-slow" />
            <div className="absolute right-10 bottom-14 h-36 w-36 xl:h-48 xl:w-48 rounded-full bg-[#5EEAD4]/22 blur-2xl animate-float-slow" />
            <div className="absolute left-1/2 top-1/2 h-56 w-56 xl:h-72 xl:w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-radial from-[#A855F7]/28 via-[#5EEAD4]/14 to-transparent blur-2xl" />
          </div>

          {visibleWindows.map((win, idx) => (
            <div
              key={win.id}
              ref={(el) => {
                windowsRef.current[idx] = el;
              }}
              data-depth={win.depth}
              data-rot={win.rot}
              style={{
                left: isMobile ? win.mx : win.x,
                right: isMobile ? win.mr : win.r,
                top: isMobile ? win.my : win.y,
                transform: `rotate(${win.rot}deg)`,
                willChange: 'transform',
              }}
              className={`pointer-events-none absolute ${win.z || 'z-10'}`}
            >
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, scale: 0.72, y: 26 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  duration: 0.72,
                  delay: 0.2 + idx * 0.055,
                  ease: LANDING_EASE,
                }}
              >
                <FloatingWindow
                  variant={win.variant}
                  title={win.title}
                  className={win.w}
                />
              </motion.div>
            </div>
          ))}
        </div>
      </div>

      <motion.button
        type="button"
        initial={reducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.72, ease: LANDING_EASE }}
        style={reducedMotion ? undefined : { opacity: scrollCueOpacity }}
        onClick={() => onExplore?.('#how-it-works')}
        className="relative z-20 mx-auto mt-4 lg:mt-2 flex flex-col items-center gap-1 self-center text-[11px] font-medium uppercase tracking-[0.2em] text-[#A9A4C8] transition hover:text-[#5EEAD4]"
      >
        <span>Scroll to clear the noise</span>
        <ChevronDown className="h-4 w-4 animate-bounce text-[#5EEAD4]" />
      </motion.button>
    </section>
  );
}
