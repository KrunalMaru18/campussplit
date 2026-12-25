import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, AlertCircle, Sun, Moon, Server, Settings, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import ServerSettingsModal from '../components/common/ServerSettingsModal';
import { getServerBaseUrl } from '../services/api';
import BrandLogo from '../components/common/BrandLogo';

export default function Login() {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showServerModal, setShowServerModal] = useState(false);
  const [currentServer, setCurrentServer] = useState(getServerBaseUrl());

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const authenticatedUser = await login(email.trim().toLowerCase(), password);
      const role = authenticatedUser?.role;

      if (role === 'super_admin') {
        toast.success('Welcome back, Super Admin!');
        navigate('/admin', { replace: true });
      } else if (role === 'admin') {
        toast.success('Welcome back, Admin!');
        navigate('/admin', { replace: true });
      } else {
        toast.success('Welcome back to CampusSplit!');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen min-h-dvh flex flex-col justify-center app-auth-safe sm:px-6 lg:px-8 bg-[#F6F3EC] dark:bg-[#141414] text-[#1B1B1B] dark:text-[#FAF7F0] transition-colors duration-200 relative overflow-x-clip">
      {/* Top right theme toggle */}
      <div className="absolute app-auth-toggle-safe sm:right-6">
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2.5 rounded-xl bg-white dark:bg-[#242424] border border-[#E5DEC9] dark:border-[#39352D] text-[#141414] dark:text-amber-400 hover:bg-[#EFEAE0] dark:hover:bg-[#2B2B2B] shadow-sm transition-all"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#C6A15B]" />}
        </button>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <BrandLogo size="lg" showText={false} />
        </div>
        <h1 className="text-[clamp(1.6rem,6vw,1.875rem)] font-black text-[#1B1B1B] dark:text-[#FAF7F0] tracking-tight">
          Welcome Back
        </h1>
        <p className="text-xs sm:text-sm text-[#A9A49A] dark:text-[#A9A49A] font-semibold">
          Split Smart. Stay Together.
        </p>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="campus-card py-6 px-5 sm:py-8 sm:px-10 space-y-5 sm:space-y-6 shadow-2xl animate-card-enter">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-black text-[#1B1B1B] dark:text-[#FAF7F0] uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-[#A9A49A]" />
                <input
                  type="email"
                  name="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white dark:bg-[#141414] border border-[#E6CB91] dark:border-[#39352D] rounded-xl text-sm text-[#1B1B1B] dark:text-[#FAF7F0] placeholder-[#A9A49A] font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-[#1B1B1B] dark:text-[#FAF7F0] uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-[#A9A49A]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  required
                  className="w-full pl-10 pr-11 py-2.5 bg-white dark:bg-[#141414] border border-[#E6CB91] dark:border-[#39352D] rounded-xl text-sm text-[#1B1B1B] dark:text-[#FAF7F0] placeholder-[#A9A49A] font-semibold"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#A9A49A] hover:text-[#C6A15B] dark:hover:text-[#E6CB91] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl gradient-brand text-[#141414] font-black text-sm shadow-lg shadow-[#C6A15B]/30 hover:brightness-105 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2 min-h-[44px]"
            >
              {loading ? <span>Signing in...</span> : <span>Login</span>}
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>

          <div className="text-center text-xs text-[#A9A49A] dark:text-[#A9A49A] pt-2 border-t border-[#E5DEC9] dark:border-[#39352D] font-semibold">
            Don&apos;t have an account?{' '}
            <NavLink
              to="/signup"
              className="font-black text-[#C6A15B] dark:text-[#E6CB91] hover:underline"
            >
              Create an account
            </NavLink>
          </div>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => setShowServerModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFEAE0] dark:bg-[#141414] text-[11px] font-bold text-[#A9A49A] dark:text-[#A9A49A] hover:text-[#141414] dark:hover:text-white transition-colors border border-[#E5DEC9] dark:border-[#39352D]"
            >
              <Server className="w-3 h-3 text-[#C6A15B] dark:text-[#E6CB91]" />
              <span>
                Backend:{' '}
                <strong className="font-mono text-[#C6A15B] dark:text-[#E6CB91]">
                  {currentServer ? 'Cloud Live' : 'Auto'}
                </strong>
              </span>
              <Settings className="w-3 h-3 text-[#A9A49A] ml-0.5" />
            </button>
          </div>
        </div>
      </div>

      <ServerSettingsModal
        isOpen={showServerModal}
        onClose={() => {
          setShowServerModal(false);
          setCurrentServer(getServerBaseUrl());
        }}
      />
    </div>
  );
}
