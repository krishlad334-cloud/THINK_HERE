import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  User,
} from 'lucide-react';
import { useApp } from '../../context/useApp';

const ACCOUNT_OPTIONS = [
  {
    id: 'client',
    title: 'Client Account',
    description:
      'Submit problems, business challenges, or technical questions and get guaranteed solutions from top consultants.',
    icon: User,
  },
  {
    id: 'consultant',
    title: 'Consultant Account',
    description:
      'Browse client submissions, claim consultation ownership, advise founders, and earn on successful delivery.',
    icon: Briefcase,
  },
];

const STEP_SUBTITLES = {
  1: 'Select how you want to use the OverThink platform.',
  2: 'Enter your personal details to create your profile.',
  3: 'Create a secure password to save your account.',
};

export default function RegisterForm({ onSuccess, onSwitchToLogin }) {
  const { register } = useApp();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const handleStep1Next = () => {
    setError('');
    if (!role) {
      setError('Please select an account type to continue.');
      return;
    }
    setStep(2);
  };

  const handleStep2Next = () => {
    setError('');
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobile.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!cleanMobile) {
      setError('Please enter your mobile phone number.');
      return;
    }
    const digitsOnly = cleanMobile.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      setError('Please enter a valid 10 to 15 digit mobile number.');
      return;
    }

    setStep(3);
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!password) {
      setError('Please create a password for your account.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    setIsRegistering(true);
    try {
      const regRes = await register({
        role,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim().replace(/\D/g, ''),
        password,
      });

      if (!regRes?.success) {
        setError(regRes?.error || 'Registration failed. Please try again.');
      } else if (onSuccess) {
        onSuccess(regRes.user || { role }, true);
      }
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Create Account
          </h1>
          <span className="text-xs font-bold text-[#020617] bg-[#ecfeff] px-2.5 py-0.5 rounded-full">
            Step {step} of 3
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">{STEP_SUBTITLES[step]}</p>

        <div className="grid grid-cols-3 gap-2 mt-4">
          {[1, 2, 3].map((index) => (
            <div
              key={index}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                step >= index ? 'bg-[#020617]' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs font-medium flex items-start gap-2.5 animate-fadeIn">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div className="space-y-3">
            {ACCOUNT_OPTIONS.map((option) => {
              const OptionIcon = option.icon;
              const isSelected = role === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setRole(option.id)}
                  className={`w-full p-4 rounded-2xl border text-left transition-all flex items-start gap-3.5 relative cursor-pointer ${
                    isSelected
                      ? 'border-[#020617] bg-[#020617]/5 ring-2 ring-[#020617]/20 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isSelected
                        ? 'bg-[#020617] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <OptionIcon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 pr-6">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{option.title}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {option.description}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 absolute top-4 right-4 ${
                      isSelected
                        ? 'border-[#020617] bg-[#020617] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleStep1Next}
            className="w-full mt-3 py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer transform active:scale-98"
          >
            <span>Continue to Personal Details</span>
            <ArrowRight className="w-4 h-4 text-[#0891b2]" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Full Name *
            </label>
            <div className="relative">
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. John Doe"
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
                autoFocus
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address *
            </label>
            <div className="relative">
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="name@company.com"
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mobile Number *
            </label>
            <div className="relative">
              <input
                type="tel"
                autoComplete="tel"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (error) setError('');
                }}
                placeholder="10-digit mobile number"
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep(1);
              }}
              className="py-3 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleStep2Next}
              className="flex-1 py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Continue to Password</span>
              <ArrowRight className="w-4 h-4 text-[#0891b2]" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={handleFinalSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-bold text-slate-900 block truncate">{name.trim()}</span>
              <span className="text-[11px] text-slate-500 truncate block">
                {email.trim().toLowerCase()} • {role === 'consultant' ? 'Consultant Account' : 'Client Account'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep(2);
              }}
              className="text-[11px] font-bold text-[#0891b2] hover:underline flex-shrink-0 cursor-pointer"
            >
              Edit Details
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Create Password (Min 8 Characters) *
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="At least 8 characters"
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
                autoFocus
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Confirm Password *
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Re-enter your password"
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                tabIndex={-1}
              >
                {showConfirmPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {password && confirmPassword && (
            <div className="flex items-center gap-1.5 text-xs">
              {password === confirmPassword ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600" />
                  <span className="text-cyan-700 font-medium">Passwords match</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-red-600 font-medium">Passwords do not match</span>
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled={isRegistering}
              onClick={() => {
                setError('');
                setStep(2);
              }}
              className="py-3 px-4 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="submit"
              disabled={isRegistering}
              className="flex-1 py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {isRegistering ? (
                <>
                  <RotateCcw className="w-4 h-4 animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <CheckCircle2 className="w-4 h-4 text-[#0891b2]" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      <div className="text-center text-xs text-slate-500 pt-2">
        Already have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="text-[#020617] font-bold hover:underline cursor-pointer"
        >
          Sign In
        </button>
      </div>
    </div>
  );
}
