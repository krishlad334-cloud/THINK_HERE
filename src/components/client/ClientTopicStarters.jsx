import React from 'react';
import { Briefcase, Cpu, Lightbulb, Palette, Target, TrendingUp } from 'lucide-react';
import { TOPIC_SUGGESTIONS } from '../../data/mockSeedData';

const TOPIC_ICON_MAP = {
  Briefcase,
  Lightbulb,
  TrendingUp,
  Cpu,
  Palette,
  Target,
};

export default function ClientTopicStarters({ firstName, selectedPrompt = '', onSelectPrompt }) {
  return (
    <div className="w-full min-h-full flex flex-col items-center px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8">
      <div className="my-auto w-full max-w-3xl flex flex-col items-center text-center space-y-4 sm:space-y-6">
        <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-2 sm:p-2.5 shadow-xs flex items-center justify-center">
          <img src="/logo.svg" alt="OverThink" className="w-full h-full object-contain" />
        </div>

        <div className="space-y-1.5 sm:space-y-2 max-w-xl">
          <h1 className="text-[1.4rem] leading-[1.2] sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            What&apos;s on your mind today, {firstName}?
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md sm:max-w-lg mx-auto leading-relaxed">
            Start a new thought, question, or business challenge. Receive verified human consultation within 24 hours.
          </p>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:gap-3.5 w-full text-left pt-1 sm:pt-2">
          {TOPIC_SUGGESTIONS.slice(0, 4).map((suggestion, idx) => {
            const TopicIcon = TOPIC_ICON_MAP[suggestion.icon] || Lightbulb;
            const isSelected = Boolean(selectedPrompt) && selectedPrompt.trim() === suggestion.prompt.trim();

            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectPrompt(suggestion.prompt)}
                className={`p-3 sm:p-4 rounded-2xl border text-left transition-all group cursor-pointer flex flex-col justify-between gap-1.5 sm:gap-2 active:scale-[0.99] ${
                  isSelected
                    ? 'bg-[#ecfeff]/70 border-[#0891b2] ring-2 ring-[#0891b2]/20 shadow-xs'
                    : 'bg-slate-50/80 border-slate-200/80 hover:border-[#020617] hover:bg-white hover:shadow-xs'
                }`}
              >
                <div className="flex items-start gap-2 sm:gap-2.5">
                  <div
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0891b2] text-white'
                        : 'bg-white border border-slate-200/80 text-[#0891b2] group-hover:bg-[#ecfeff]'
                    }`}
                  >
                    <TopicIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h4 className="text-[11.5px] sm:text-xs font-bold text-slate-800 group-hover:text-[#020617] leading-snug pt-0.5">
                    {suggestion.label}
                  </h4>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  &ldquo;{suggestion.prompt}&rdquo;
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
