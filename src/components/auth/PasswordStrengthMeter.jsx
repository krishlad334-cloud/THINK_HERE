import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';

function evaluatePasswordStrength(password = '') {
  const checks = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'Number', met: /\d/.test(password) },
    { label: 'Special symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.met).length;
  const level =
    score <= 1
      ? { label: 'Weak', barClass: 'bg-rose-500', textClass: 'text-rose-600' }
      : score === 2
        ? { label: 'Fair', barClass: 'bg-amber-500', textClass: 'text-amber-600' }
        : score === 3
          ? { label: 'Good', barClass: 'bg-[#0891b2]', textClass: 'text-[#0891b2]' }
          : { label: 'Strong', barClass: 'bg-emerald-500', textClass: 'text-emerald-600' };

  return { checks, score, level };
}

export default function PasswordStrengthMeter({ password = '' }) {
  if (!password) return null;

  const { checks, score, level } = evaluatePasswordStrength(password);

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-4 gap-1.5 flex-1">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                score >= idx ? level.barClass : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
        <span className={`text-[11px] font-bold ${level.textClass}`}>{level.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {checks.map((item) => (
          <span
            key={item.label}
            className={`inline-flex items-center gap-1 text-[11px] ${
              item.met ? 'text-slate-700 font-medium' : 'text-slate-400'
            }`}
          >
            {item.met ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
            ) : (
              <Circle className="w-3 h-3 text-slate-300 flex-shrink-0" />
            )}
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
