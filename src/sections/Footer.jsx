import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileText, Globe, Mail, ShieldCheck, X } from 'lucide-react';
import Logo from '../components/common/Logo';
import { subscribeNewsletter } from '../utils/thinkStorage';
import { MotionReveal } from '../components/landing/MotionPrimitives';

const CURRENT_YEAR = new Date().getFullYear();

const LEGAL_MODAL_CONTENT = {
  privacy: {
    title: 'Privacy & Contact Masking Policy',
    icon: ShieldCheck,
    body: [
      'OverThink keeps your personal contact details (email, phone number, external handles) shielded inside 1-on-1 consultation chats.',
      'Sessions use strict single-tab authentication tokens and do not persist JWTs across unrelated browser tabs.',
      'Uploaded attachments and consultation histories are accessible only to you and the verified specialist assigned to your OverThink.',
    ],
  },
  terms: {
    title: 'Terms of Consultation & 24h Guarantee',
    icon: FileText,
    body: [
      'Every OverThink submission receives either a verified human specialist consultation or an automated AI diagnostic roadmap within 24 hours.',
      'Both clients and consultants agree to keep all communications inside OverThink for safety and quality assurance.',
      'Consultants must pass platform qualification before accessing live client submissions.',
    ],
  },
  contact: {
    title: 'Contact OverThink Support',
    icon: Mail,
    body: [
      'Have questions about partnerships, consultant verification, or your account?',
      'Use the workspace Help & Settings tab once signed in, or subscribe below to receive product announcements and release updates.',
    ],
  },
};

export default function Footer({ onNavigate, reducedMotion = false }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [infoModalKey, setInfoModalKey] = useState(null);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || isSubmitting) return;

    setIsSubmitting(true);
    setStatus(null);
    try {
      const res = await subscribeNewsletter(cleanEmail, 'landing_footer');
      setStatus({
        type: 'success',
        text: res.alreadySubscribed
          ? 'You are already subscribed to OverThink updates.'
          : res.message || 'Subscribed to OverThink clarity dispatches!',
      });
      if (!res.alreadySubscribed) {
        setEmail('');
      }
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.message || 'Please enter a valid email address.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeModal = infoModalKey ? LEGAL_MODAL_CONTENT[infoModalKey] : null;
  const ModalIcon = activeModal?.icon || ShieldCheck;

  return (
    <footer
      id="footer"
      className="relative z-10 border-t border-[#4C4585]/40 bg-[#0A0816]/95 py-10"
    >
      <MotionReveal reducedMotion={reducedMotion} y={16}>
        <div className="landing-container flex flex-col items-center justify-between gap-6 md:flex-row">
          <button
            type="button"
            onClick={() => onNavigate?.('#hero')}
            className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4]"
            aria-label="Back to top"
          >
            <Logo size="sm" showTagline={true} dark={true} />
          </button>

          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center justify-center gap-5 sm:gap-6 text-xs sm:text-sm text-[#A9A4C8]"
          >
            <button type="button" onClick={() => onNavigate?.('#how-it-works')} className="transition-colors hover:text-[#F5F3FF]">
              How it works
            </button>
            <button type="button" onClick={() => onNavigate?.('#preview')} className="transition-colors hover:text-[#F5F3FF]">
              Preview
            </button>
            <button type="button" onClick={() => onNavigate?.('#faq')} className="transition-colors hover:text-[#F5F3FF]">
              FAQ
            </button>
            <button type="button" onClick={() => setInfoModalKey('privacy')} className="transition-colors hover:text-[#F5F3FF]">
              Privacy
            </button>
            <button type="button" onClick={() => setInfoModalKey('terms')} className="transition-colors hover:text-[#F5F3FF]">
              Terms
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <motion.a
              href="https://thinkhere.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Live Website"
              whileHover={reducedMotion ? undefined : { y: -2, scale: 1.06 }}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4C4585]/50 bg-[#15122B]/70 text-[#A9A4C8] transition-colors hover:border-[#5EEAD4]/60 hover:text-[#5EEAD4]"
            >
              <Globe className="h-3.5 w-3.5" />
            </motion.a>
            <motion.button
              type="button"
              onClick={() => setInfoModalKey('privacy')}
              aria-label="Privacy Policy"
              whileHover={reducedMotion ? undefined : { y: -2, scale: 1.06 }}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4C4585]/50 bg-[#15122B]/70 text-[#A9A4C8] transition-colors hover:border-[#5EEAD4]/60 hover:text-[#5EEAD4] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
            </motion.button>
            <motion.button
              type="button"
              onClick={() => setInfoModalKey('contact')}
              aria-label="Contact Support"
              whileHover={reducedMotion ? undefined : { y: -2, scale: 1.06 }}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4C4585]/50 bg-[#15122B]/70 text-[#A9A4C8] transition-colors hover:border-[#5EEAD4]/60 hover:text-[#5EEAD4] cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>

        <div className="landing-container mt-6">
          <div className="border-t border-[#4C4585]/25 pt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="text-xs sm:text-sm text-[#A9A4C8] text-center sm:text-left">
              &copy; {CURRENT_YEAR} OverThink Platform. Developed by{' '}
              <span className="font-bold text-[#F5F3FF]">Krish Lad</span>.
            </div>

            <form onSubmit={handleSubscribe} className="w-full sm:w-auto flex flex-col items-center sm:items-end gap-1.5">
              <div className="flex w-full sm:w-auto items-center gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status) setStatus(null);
                  }}
                  placeholder="Subscribe for clarity updates..."
                  aria-label="Newsletter email address"
                  className="min-w-0 flex-1 sm:w-64 md:w-72 rounded-xl border border-[#4C4585]/60 bg-[#15122B]/80 px-3.5 py-2 text-xs text-[#F5F3FF] placeholder:text-[#A9A4C8]/70 focus:border-[#5EEAD4] focus:outline-none"
                />
                <motion.button
                  type="submit"
                  disabled={isSubmitting}
                  whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] px-3.5 py-2 text-xs font-bold text-[#0A0816] transition hover:opacity-95 disabled:opacity-60 cursor-pointer flex-shrink-0"
                >
                  <span>{isSubmitting ? 'Joining...' : 'Subscribe'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </motion.button>
              </div>
              {status && (
                <p
                  className={`text-[11px] flex items-center gap-1 ${
                    status.type === 'error' ? 'text-rose-300' : 'text-[#5EEAD4]'
                  }`}
                >
                  {status.type === 'success' && <CheckCircle2 className="h-3 w-3" />}
                  <span>{status.text}</span>
                </p>
              )}
            </form>
          </div>
        </div>
      </MotionReveal>

      {activeModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#0A0816]/80 backdrop-blur-md"
          onClick={() => setInfoModalKey(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#4C4585]/60 bg-[#15122B] p-5 sm:p-6 text-[#F5F3FF] shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5EEAD4]/15 text-[#5EEAD4]">
                  <ModalIcon className="h-4 w-4" />
                </div>
                <h3 className="text-sm sm:text-base font-bold">{activeModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInfoModalKey(null)}
                className="p-1.5 rounded-lg text-[#A9A4C8] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-[#A9A4C8]">
              {activeModal.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setInfoModalKey(null)}
              className="w-full rounded-xl bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] py-2.5 text-xs font-bold text-[#0A0816] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </footer>
  );
}
