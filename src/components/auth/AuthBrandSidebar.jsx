import React from 'react';
import { Clock, ShieldCheck, Sparkles, Video } from 'lucide-react';
import Logo from '../common/Logo';

const BRAND_HIGHLIGHTS = [
  {
    icon: Clock,
    iconBg: 'bg-[#5EEAD4]/15 text-[#5EEAD4]',
    title: '24-Hour Clarity Guarantee',
    description:
      'Never stay blocked. Vetted human consultants or AI roadmaps deliver within 24 hours.',
  },
  {
    icon: Video,
    iconBg: 'bg-[#A855F7]/20 text-[#C084FC]',
    title: 'Private Chat & Live Video Calls',
    description:
      'WhatsApp-style quote replies, diagnostic file sharing, and encrypted WebRTC video rooms.',
  },
];

export default function AuthBrandSidebar() {
  return (
    <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] relative flex-col justify-between p-10 xl:p-14 bg-gradient-to-br from-[#0A0816] via-[#090B1F] to-[#041C2C] text-white overflow-hidden select-none flex-shrink-0">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#A855F7]/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 -right-24 w-80 h-80 bg-[#5EEAD4]/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 w-96 h-96 bg-[#0891b2]/20 rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px]" />
      </div>

      <div className="relative z-10">
        <Logo size="lg" showTagline={true} dark={true} />
      </div>

      <div className="relative z-10 my-auto py-8 space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-[#5EEAD4]/25 text-xs font-semibold text-[#5EEAD4] shadow-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
          <span>24-Hour Verified Consultation Platform</span>
        </div>

        <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-white leading-[1.22]">
          Turn complex problems into{' '}
          <span className="bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] bg-clip-text text-transparent">
            validated roadmaps.
          </span>
        </h2>

        <p className="text-sm xl:text-base text-slate-300/85 leading-relaxed max-w-lg">
          Connect 1-on-1 in dedicated consultation rooms with vetted industry leaders, or receive structured AI fallback blueprints within 24 hours.
        </p>

        <div className="space-y-3 pt-2 max-w-md">
          {BRAND_HIGHLIGHTS.map((item) => {
            const HighlightIcon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 shadow-xs"
              >
                <div className={`p-2 rounded-xl ${item.iconBg} flex-shrink-0 mt-0.5`}>
                  <HighlightIcon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">{item.title}</h4>
                  <p className="text-[11px] text-slate-300/80 mt-0.5">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2.5 max-w-md pt-1">
          {[
            { value: '24h', label: 'Max Delivery' },
            { value: '<4%', label: 'Expert Vetting' },
            { value: '100%', label: 'Private & Masked' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-white/[0.05] border border-white/10 px-3 py-2 text-center"
            >
              <div className="text-sm font-black text-[#5EEAD4]">{stat.value}</div>
              <div className="text-[10px] text-slate-300/75 font-medium">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 pt-4 border-t border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#5EEAD4]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-200/90 leading-snug font-medium">
              &ldquo;Direct connection between clients and vetted domain specialists with zero middleman friction.&rdquo;
            </p>
            <span className="text-[11px] font-bold text-[#5EEAD4]/90 block mt-1">
              OverThink Verified Network • End-to-End Persistent Profiles
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
