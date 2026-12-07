import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { MotionReveal } from '../components/landing/MotionPrimitives';

const FAQ_ITEMS = [
  {
    q: 'Is it free to submit a thought and use AI clarity?',
    a: 'Yes! Creating an account, submitting your thoughts, and receiving structured AI diagnostic roadmaps is completely free. You can also connect directly with verified consultants inside dedicated consultation rooms.',
  },
  {
    q: 'How does the 24-hour solution guarantee work?',
    a: 'As soon as you submit an OverThink, verified specialists in that category can claim it and start a 1-on-1 chat & video consultation. If no human specialist responds within 24 hours, OverThink automatically generates a tailored diagnostic roadmap so you are never left waiting.',
  },
  {
    q: 'Are my conversations, files, and contact details private?',
    a: 'Yes. OverThink masks personal phone numbers, emails, and external handles inside chat by default, keeping all messages, attachments, and WebRTC audio/video calls protected inside your single-tab authenticated session.',
  },
  {
    q: 'Can I share resumes, architecture diagrams, or code specs?',
    a: 'Yes. You can attach images, PDFs, and documents both when submitting an OverThink and inside live 1-on-1 chat, plus preview uploaded images and run instant resume ATS analysis in the Career & Jobs hub.',
  },
];

export default function FAQSection({ reducedMotion = false }) {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section id="faq" className="relative py-14 sm:py-16 lg:py-20">
      <div className="landing-container">
        <MotionReveal
          reducedMotion={reducedMotion}
          className="mx-auto mb-10 max-w-3xl text-center space-y-3"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/35 bg-[#15122B]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A855F7]">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Questions Answered</span>
          </span>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F5F3FF] sm:text-5xl">
            Everything You Need to Know
          </h2>
        </MotionReveal>

        <div className="mx-auto max-w-3xl space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className={`rounded-2xl border transition-colors backdrop-blur-xl ${
                  isOpen
                    ? 'border-[#5EEAD4]/55 bg-[#15122B]/90'
                    : 'border-[#4C4585]/45 bg-[#15122B]/60 hover:border-[#4C4585]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-bold text-[#F5F3FF]">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 flex-shrink-0 text-[#5EEAD4] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-[#A9A4C8] border-t border-[#4C4585]/30 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
