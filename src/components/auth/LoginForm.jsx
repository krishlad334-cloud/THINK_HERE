
import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RotateCcw,
  User,
} from 'lucide-react';
import { useApp } from '../../context/useApp';

export default function LoginForm({
  onSuccess,
  onSwitchToRegister,
  onOpenForgotModal,
}) {
  const { login, loginDemoConsultant } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isDemoLoggingIn, setIsDemoLoggingIn] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLoggingIn) return;

    setError('');

    const cleanIdentifier = identifier.trim();

    if (!cleanIdentifier) {
      setError('Please enter your registered email or mobile number.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsLoggingIn(true);

    try {
      const response = await login(
        cleanIdentifier,
        password,
        { rememberMe }
      );

      if (!response?.success) {
        setError(
          response?.error ||
          response?.message ||
          'Invalid email/mobile number or password.'
        );
        return;
      }

      if (onSuccess) {
        onSuccess(response.user, false);
      }
    } catch (err) {
      console.error('Login error:', err);

      setError(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Unable to connect to the server. Please try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const clearError = () => {
    if (error) setError('');
  };

  const handleDemoConsultant = async () => {
    if (isLoggingIn || isDemoLoggingIn) return;
    setError('');
    setIsDemoLoggingIn(true);
    try {
      const response = await loginDemoConsultant();
      if (!response?.success) {
        setError(response?.error || response?.message || 'Could not enter Demo Consultant mode.');
        return;
      }
      if (onSuccess) {
        onSuccess(response.user, false);
      }
    } catch (err) {
      setError(err?.message || 'Unable to connect to the server for Demo Consultant.');
    } finally {
      setIsDemoLoggingIn(false);
    }
  };

  const isBusy = isLoggingIn || isDemoLoggingIn;

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Welcome Back
        </h1>

        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sign in with your registered email address or mobile number.
        </p>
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

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email or Mobile */}
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Email Address or Mobile Number
          </label>

          <div className="relative">
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                clearError();
              }}
              placeholder="Email or mobile number"
              disabled={isLoggingIn}
              required
              className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#020617]/20 focus:border-[#020617] transition-all shadow-2xs disabled:opacity-60"
            />

            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              {identifier.includes('@') ? (
                <Mail className="w-4 h-4" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700"
            >
              Password
            </label>

            <button
              type="button"
              onClick={onOpenForgotModal}
              disabled={isLoggingIn}
              className="text-xs text-[#020617] hover:text-[#082f49] font-medium hover:underline transition-colors cursor-pointer disabled:opacity-50"
            >
              Forgot password?
            </button>
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              placeholder="Enter your password"
              disabled={isLoggingIn}
              required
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
        </div>

        {/* Remember Me */}
        <div className="flex items-center">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isLoggingIn}
              className="w-4 h-4 text-[#020617] rounded border-slate-300 focus:ring-[#020617] focus:ring-offset-0 cursor-pointer"
            />

            <span className="text-xs text-slate-600 font-medium">
              Remember this browser session
            </span>
          </label>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isBusy}
          className="w-full py-3 px-4 bg-[#020617] hover:bg-[#082f49] text-white rounded-xl text-sm font-bold shadow-md shadow-[#020617]/20 hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer transform active:scale-98"
        >
          {isLoggingIn ? (
            <>
              <RotateCcw className="w-4 h-4 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Sign In to OverThink</span>
              <ArrowRight className="w-4 h-4 text-[#0891b2]" />
            </>
          )}
        </button>
      </form>

      {/* Temporary Demo Consultant Quick Access */}
      <div className="pt-1 space-y-3">
        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full" />
          <span className="bg-[#fafbfc] px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">
            Quick Demo Access
          </span>
          <div className="border-t border-slate-200 w-full" />
        </div>

        <button
          type="button"
          onClick={handleDemoConsultant}
          disabled={isBusy}
          className="w-full p-3.5 rounded-2xl border border-[#0891b2]/35 bg-[#ecfeff]/70 hover:bg-[#ecfeff] hover:border-[#0891b2] transition-all flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#020617] text-[#22d3ee] flex items-center justify-center flex-shrink-0 shadow-xs">
              {isDemoLoggingIn ? (
                <RotateCcw className="w-4 h-4 animate-spin" />
              ) : (
                <Briefcase className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                {isDemoLoggingIn ? 'Opening Demo Consultant...' : 'Demo Consultant (Instant Access)'}
              </span>
              <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug">
                Skip login form &amp; qualification exam — enter Consultant Panel directly
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0891b2] flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* Register Link */}
      <div className="text-center text-xs text-slate-500 pt-1">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          disabled={isBusy}
          className="text-[#020617] font-bold hover:underline cursor-pointer disabled:opacity-50"
        >
          Create an account
        </button>
      </div>
    </div>
  );
}
