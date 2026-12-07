import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCheck,
  CheckCircle2,
  Cpu,
  MessageSquare,
  PhoneCall,
  Reply,
  ShieldCheck,
  Star,
  Video,
} from 'lucide-react';
import { MotionReveal } from '../components/landing/MotionPrimitives';
import { LANDING_EASE, VIEWPORT_ONCE } from '../components/landing/motionConfig';

export default function SamplePreview({ reducedMotion = false }) {
  const [activeTab, setActiveTab] = useState('chat');

  return (
    <section id="preview" className="relative py-14 sm:py-16 lg:py-20">
      <div className="landing-container">
        <MotionReveal
          reducedMotion={reducedMotion}
          className="mx-auto mb-10 sm:mb-12 max-w-3xl text-center space-y-3"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5EEAD4]/35 bg-[#15122B]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5EEAD4]">
            Inside the Workspace
          </span>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl">
            See How Your{' '}
            <span className="bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] bg-clip-text text-transparent">
              Solution Looks
            </span>
          </h2>
          <p className="text-sm sm:text-base text-[#A9A4C8]">
            Switch between a live 1-on-1 consultation room and an automated 24-hour AI diagnostic roadmap.
          </p>
        </MotionReveal>

        <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex justify-center">
            <div className="inline-flex rounded-2xl border border-[#4C4585]/60 bg-[#15122B]/80 p-1 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'chat'
                    ? 'bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] text-[#0A0816] shadow-md'
                    : 'text-[#A9A4C8] hover:text-[#F5F3FF]'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span>1-on-1 Consultation Chat</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('roadmap')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeTab === 'roadmap'
                    ? 'bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] text-[#0A0816] shadow-md'
                    : 'text-[#A9A4C8] hover:text-[#F5F3FF]'
                }`}
              >
                <Cpu className="h-4 w-4" />
                <span>24h AI Diagnostic Roadmap</span>
              </button>
            </div>
          </div>

          <motion.div
            key={activeTab}
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.35, ease: LANDING_EASE }}
            className="overflow-hidden rounded-3xl border border-[#4C4585]/60 bg-[#15122B]/85 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.5)]"
          >
            {activeTab === 'chat' ? (
              <div>
                <div className="flex items-center justify-between border-b border-[#4C4585]/45 bg-[#0A0816]/75 px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#A855F7] to-[#5EEAD4] text-xs font-black text-[#0A0816]">
                      AK
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F5F3FF]">
                        <span>Ananya Kapoor</span>
                        <ShieldCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                      </div>
                      <div className="text-[11px] text-emerald-400 font-medium">
                        ● Online • Ex-VP Product
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[#A9A4C8]">
                    <span className="rounded-xl border border-[#4C4585]/50 bg-[#15122B] p-2">
                      <PhoneCall className="h-3.5 w-3.5 text-[#5EEAD4]" />
                    </span>
                    <span className="rounded-xl border border-[#4C4585]/50 bg-[#15122B] p-2">
                      <Video className="h-3.5 w-3.5 text-[#A855F7]" />
                    </span>
                  </div>
                </div>

                <div className="space-y-4 p-4 sm:p-6 text-xs sm:text-sm">
                  <div className="ml-auto max-w-md rounded-2xl rounded-tr-xs border border-[#5EEAD4]/30 bg-[#5EEAD4]/15 p-3.5 text-[#F5F3FF]">
                    <p>
                      We have 180 active trials but only 4% convert to paid. Should I lower our $49/mo plan to $19/mo?
                    </p>
                    <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-[#A9A4C8]">
                      <span>10:14 AM</span>
                      <CheckCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                    </div>
                  </div>

                  <div className="mr-auto max-w-lg space-y-1.5">
                    <div className="rounded-2xl rounded-tl-xs border border-[#4C4585]/60 bg-[#0A0816]/80 p-3.5 text-[#F5F3FF]">
                      <div className="mb-2 rounded-xl border-l-2 border-[#5EEAD4] bg-[#15122B] px-2.5 py-1.5 text-[11px]">
                        <div className="flex items-center gap-1 font-bold text-[#5EEAD4]">
                          <Reply className="h-3 w-3" />
                          <span>You</span>
                        </div>
                        <p className="truncate text-[#A9A4C8]">
                          Should I lower our $49/mo plan to $19/mo?
                        </p>
                      </div>
                      <p className="leading-relaxed">
                        Don&apos;t cut to $19 yet—4% trial-to-paid usually points to onboarding friction, not price. Add a 3-tier anchor ($29 Starter / $49 Growth / $129 Team) and gate team exports at Day 7.
                      </p>
                      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-[#A9A4C8]">
                        <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
                        <span>10:16 AM</span>
                      </div>
                    </div>
                    <div className="flex gap-1.5 pl-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#5EEAD4]/40 bg-[#15122B] px-2.5 py-0.5 text-[11px]">
                        <span>❤️</span>
                        <span className="text-[#5EEAD4]">1</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4C4585]/60 bg-[#15122B] px-2.5 py-0.5 text-[11px]">
                        <span>👍</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4C4585]/40 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#A855F7]">
                      24-Hour Fallback Guarantee • Delivered in 04s
                    </span>
                    <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F5F3FF]">
                      SaaS Trial-to-Paid Conversion Diagnostic
                    </h3>
                  </div>
                  <span className="rounded-full border border-[#5EEAD4]/40 bg-[#5EEAD4]/15 px-3 py-1 text-[11px] font-bold text-[#5EEAD4]">
                    AI + Human Ready
                  </span>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-[#A9A4C8]">
                  Lowering price early reduces runway without fixing activation drop-off. Focus the next 14 days on time-to-first-value and packaging clarity.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      step: '01',
                      title: 'Day 1–3 Activation Audit',
                      desc: 'Track where 96% of trial users stall before reaching their first saved output.',
                    },
                    {
                      step: '02',
                      title: '3-Tier Value Anchor',
                      desc: 'Position $49 as the recommended middle tier with usage-based collaboration limits.',
                    },
                    {
                      step: '03',
                      title: '1-on-1 Expert Review',
                      desc: 'Escalate directly to a SaaS pricing consultant inside your private room anytime.',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-2xl border border-[#4C4585]/50 bg-[#0A0816]/75 p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#5EEAD4]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Step {item.step}</span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#F5F3FF]">{item.title}</h4>
                      <p className="text-[11px] sm:text-xs leading-relaxed text-[#A9A4C8]">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
