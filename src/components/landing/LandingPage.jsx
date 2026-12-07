import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion, useIsMobile } from '../../hooks/useReducedMotion';
import { useSmoothScroll } from '../../hooks/useSmoothScroll';

import Loader from './Loader';
import Cursor from './Cursor';
import Navbar from './Navbar';
import { AmbientParticles, ScrollProgressBar } from './MotionPrimitives';

import Hero from '../../sections/Hero';
import HowItWorks from '../../sections/HowItWorks';
import HumanVsAI from '../../sections/HumanVsAI';
import UseCases from '../../sections/UseCases';
import TwentyFourHour from '../../sections/TwentyFourHour';
import SamplePreview from '../../sections/SamplePreview';
import Testimonials from '../../sections/Testimonials';
import FAQSection from '../../sections/FAQSection';
import FinalCTA from '../../sections/FinalCTA';
import Footer from '../../sections/Footer';

gsap.registerPlugin(ScrollTrigger);

export default function LandingPage({
  onSignIn,
  onStartThink,
  isAuthenticated = false,
  currentUser = null,
  onGoToApp,
  onLogout,
  skipLoader = false,
}) {
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobile(768);
  const isCompact = useIsMobile(1024);

  const { scrollTo } = useSmoothScroll({ disabled: reducedMotion });

  useEffect(() => {
    const refreshId = setTimeout(() => ScrollTrigger.refresh(), 350);
    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener('orientationchange', onResize);
    document.fonts?.ready?.then(() => ScrollTrigger.refresh());
    return () => {
      clearTimeout(refreshId);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#0A0816] font-sans text-[#F5F3FF] antialiased selection:bg-[#A855F7]/30 selection:text-[#F5F3FF]">
      {!skipLoader && <Loader reducedMotion={reducedMotion} />}

      <Cursor disabled={isMobile || reducedMotion} />
      <ScrollProgressBar reducedMotion={reducedMotion} />

      <Navbar
        onNavigate={(target) => scrollTo(target)}
        onSignIn={onSignIn}
        onStartThink={onStartThink}
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onGoToApp={onGoToApp}
        onLogout={onLogout}
        reducedMotion={reducedMotion}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="landing-dot-grid absolute inset-0 opacity-70" />
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : {
                  x: [0, 32, -16, 0],
                  y: [0, -24, 18, 0],
                  scale: [1, 1.08, 0.96, 1],
                }
          }
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-44 left-[18%] h-[360px] w-[360px] sm:h-[520px] sm:w-[520px] xl:h-[42vw] xl:w-[42vw] max-h-[760px] max-w-[760px] rounded-full bg-[#A855F7]/12 blur-[140px] will-change-transform"
        />
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : {
                  x: [0, -28, 20, 0],
                  y: [0, 26, -18, 0],
                  scale: [1, 0.95, 1.08, 1],
                }
          }
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/3 -right-24 h-[340px] w-[340px] sm:h-[480px] sm:w-[480px] xl:h-[38vw] xl:w-[38vw] max-h-[700px] max-w-[700px] rounded-full bg-[#5EEAD4]/10 blur-[140px] will-change-transform"
        />
        <div className="landing-grain absolute inset-0" />
      </div>

      <AmbientParticles reducedMotion={reducedMotion} />

      <main className="relative z-10">
        <Hero
          onStartThink={onStartThink}
          onExplore={(target) => scrollTo(target)}
          isAuthenticated={isAuthenticated}
          onGoToApp={onGoToApp}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
        <HowItWorks reducedMotion={reducedMotion} />
        <HumanVsAI reducedMotion={reducedMotion} />
        <UseCases isMobile={isCompact} reducedMotion={reducedMotion} />
        <TwentyFourHour reducedMotion={reducedMotion} />
        <SamplePreview reducedMotion={reducedMotion} />
        <Testimonials reducedMotion={reducedMotion} />
        <FAQSection reducedMotion={reducedMotion} />
        <FinalCTA
          onStartThink={onStartThink}
          onSignIn={onSignIn}
          isAuthenticated={isAuthenticated}
          onGoToApp={onGoToApp}
          reducedMotion={reducedMotion}
        />
      </main>

      <Footer onNavigate={(target) => scrollTo(target)} reducedMotion={reducedMotion} />
    </div>
  );
}
