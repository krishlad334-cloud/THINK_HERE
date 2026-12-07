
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
import PasswordStrengthMeter from './PasswordStrengthMeter';

const ACCOUNT_OPTIONS = [
  {
    id: 'client',
    title: 'Client Account',
    badge: '24h AI + Human Guarantee',
    description:
      'Submit problems, business challenges, or technical questions and get guaranteed solutions from top consultants.',
    icon: User,
  },
  {
    id: 'consultant',
    title: 'Consultant Account',
    badge: 'Verified Network',
    description:
      'Browse client submissions, claim consultation ownership, advise founders, and earn on successful delivery.',
    icon: Briefcase,
  },
];

const DIAL_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
];

const STEP_SUBTITLES = {
  1: 'Select how you want to use the OverThink platform.',
  2: 'Enter your personal details to create your profile.',
  3: 'Create a secure password to save your account.',
};

export default function RegisterForm({
  onSuccess,
  onSwitchToLogin,
}) {
  const { register, loginDemoConsultant } = useApp();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState('client');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [dialCode, setDialCode] = useState('+91');
  const [mobile, setMobile] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDemoLoggingIn, setIsDemoLoggingIn] = useState(false);

  const clearError = () => {
    if (error) setError('');
  };

  const handleDemoConsultant = async () => {
    if (isDemoLoggingIn || isRegistering) return;
    setError('');
    setIsDemoLoggingIn(true);
    try {
      const response = await loginDemoConsultant();
      if (!response?.success) {
        setError(response?.error || response?.message || 'Could not enter Demo Consultant mode.');
        return;
      }
      if (onSuccess) {
        onSuccess(response.user, false, response.session?.sid);
      }
    } catch (err) {
      setError(err?.message || 'Unable to connect to the server for Demo Consultant.');
    } finally {
      setIsDemoLoggingIn(false);
    }
  };

  // STEP 1: Select Account Type
  const handleStep1Next = () => {
    setError('');

    if (!['client', 'consultant'].includes(role)) {
      setError('Please select a valid account type.');
      return;
    }

    setStep(2);
  };

  // STEP 2: Validate Personal Details
  const handleStep2Next = () => {
    setError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const digitsOnly = mobile.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (cleanName.length > 100) {
      setError('Your name cannot exceed 100 characters.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      setError('Please enter a valid 10 to 15 digit mobile number.');
      return;
    }

    setStep(3);
  };

  // STEP 3: Register Account
  const handleFinalSubmit = async (e) => {
    e.preventDefault();

    if (isRegistering) return;

    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password.length > 128) {
      setError('Password cannot exceed 128 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    const registrationData = {
      role,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.replace(/\D/g, ''),
      password,
    };

    setIsRegistering(true);

    try {
      const response = await register(registrationData);

      if (!response?.success) {
        setError(
          response?.error ||
          response?.message ||
          'Registration failed. Please try again.'
        );
        return;
      }

      if (onSuccess) {
        onSuccess(response.user || { role }, true, response.session?.sid);
      }
    } catch (err) {
      console.error('Registration error:', err);

      setError(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Unable to connect to the server. Please try again.'
      );
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Heading */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Create Account
          </h1>

          <span className="text-xs font-bold text-[#020617] bg-[#ecfeff] px-2.5 py-0.5 rounded-full">
            Step {step} of 3
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {STEP_SUBTITLES[step]}
        </p>

        {/* Progress Bar */}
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

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs font-medium flex items-start gap-2.5 animate-fadeIn"
        >
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />

          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {/* STEP 1: ACCOUNT TYPE */}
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
                  onClick={() => {
                    setRole(option.id);
                    clearError();
                  }}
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
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {option.title}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ecfeff] text-[#0891b2]">
                        {option.badge}
                      </span>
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
                    {isSelected && (
                      <Check className="w-3 h-3 stroke-[3]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleStep1Next}
            disabled={isDemoLoggingIn}
            className="w-full mt-3 py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer transform active:scale-98 disabled:opacity-60"
          >
            <span>Continue to Personal Details</span>
            <ArrowRight className="w-4 h-4 text-[#0891b2]" />
          </button>

          {role === 'consultant' && (
            <button
              type="button"
              onClick={handleDemoConsultant}
              disabled={isDemoLoggingIn}
              className="w-full p-3.5 rounded-2xl border border-[#0891b2]/35 bg-[#ecfeff]/70 hover:bg-[#ecfeff] hover:border-[#0891b2] transition-all flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60 group"
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-900 block">
                  {isDemoLoggingIn ? 'Opening Demo Consultant...' : 'Skip Form & Exam -> Enter Demo Consultant'}
                </span>
                <span className="text-[11px] text-slate-600 block mt-0.5">
                  Instant verified access to the Consultant Workspace
                </span>
              </div>
              {isDemoLoggingIn ? (
                <RotateCcw className="w-4 h-4 text-[#0891b2] animate-spin flex-shrink-0" />
              ) : (
                <ArrowRight className="w-4 h-4 text-[#0891b2] flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
              )}
            </button>
          )}
        </div>
      )}

      {/* STEP 2: PERSONAL DETAILS */}
      {step === 2 && (
        <div className="space-y-4">

          {/* Full Name */}
          <div>
            <label
              htmlFor="register-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Full Name *
            </label>

            <div className="relative">
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError();
                }}
                placeholder="e.g. John Doe"
                maxLength={100}
                required
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
              />

              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Email Address *
            </label>

            <div className="relative">
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError();
                }}
                placeholder="name@company.com"
                maxLength={254}
                required
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
              />

              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Mobile */}
          <div>
            <label
              htmlFor="register-mobile"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Mobile Number *
            </label>

            <div className="flex gap-2">
              <select
                aria-label="Country dial code"
                value={dialCode}
                onChange={(e) => setDialCode(e.target.value)}
                className="px-2.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] shadow-2xs"
              >
                {DIAL_CODES.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.label}
                  </option>
                ))}
              </select>

              <div className="relative flex-1">
                <input
                  id="register-mobile"
                  type="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    clearError();
                  }}
                  placeholder="10-digit mobile number"
                  maxLength={20}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs"
                />

                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* Navigation */}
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

      {/* STEP 3: PASSWORD */}
      {step === 3 && (
        <form onSubmit={handleFinalSubmit} className="space-y-4">

          {/* Account Summary */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-bold text-slate-900 block truncate">
                {name.trim()}
              </span>

              <span className="text-[11px] text-slate-500 truncate block">
                {email.trim().toLowerCase()} •{' '}
                {role === 'consultant'
                  ? 'Consultant Account'
                  : 'Client Account'}
              </span>
            </div>

            <button
              type="button"
              disabled={isRegistering}
              onClick={() => {
                setError('');
                setStep(2);
              }}
              className="text-[11px] font-bold text-[#0891b2] hover:underline flex-shrink-0 cursor-pointer disabled:opacity-50"
            >
              Edit Details
            </button>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Create Password (Min 8 Characters) *
            </label>

            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError();
                }}
                placeholder="At least 8 characters"
                minLength={8}
                maxLength={128}
                required
                disabled={isRegistering}
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs disabled:opacity-60"
              />

              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>

          {/* Confirm Password */}
          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Confirm Password *
            </label>

            <div className="relative">
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearError();
                }}
                placeholder="Re-enter your password"
                required
                disabled={isRegistering}
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs disabled:opacity-60"
              />

              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Lock className="w-4 h-4" />
              </div>

              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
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

          {/* Password Match */}
          {password && confirmPassword && (
            <div className="flex items-center gap-1.5 text-xs">
              {password === confirmPassword ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600" />
                  <span className="text-cyan-700 font-medium">
                    Passwords match
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-red-600 font-medium">
                    Passwords do not match
                  </span>
                </>
              )}
            </div>
          )}

          {/* Navigation and Submit */}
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
              className="flex-1 py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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

      {/* Login Link */}
      <div className="text-center text-xs text-slate-500 pt-2">
        Already have an account?{' '}

        <button
          type="button"
          onClick={onSwitchToLogin}
          disabled={isRegistering}
          className="text-[#020617] font-bold hover:underline cursor-pointer disabled:opacity-50"
        >
          Sign In
        </button>
      </div>
    </div>
  );
}
