import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, Phone, Shield, User, Wrench, Building2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { RoleName } from '../types/citypulse';

export const AuthPage: React.FC = () => {
  const { login, register, quickDemoLogin } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const routeForRole = (role: RoleName) => {
    if (role === 'MUNICIPAL_AUTHORITY') return '/authority';
    if (role === 'FIELD_WORKER') return '/worker';
    if (role === 'SUPER_ADMIN') return '/admin';
    return '/citizen';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        navigate(routeForRole(user.role));
      } else {
        const result = await register(fullName, email, phoneNumber, password);
        if (result.confirmationRequired || !result.user) {
          setNotice(
            result.message ||
              'Registration successful! Please confirm your email address, then sign in.'
          );
          setMode('login');
        } else {
          navigate(routeForRole(result.user.role));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: RoleName) => {
    setError('');
    setLoading(true);
    try {
      const user = await quickDemoLogin(role);
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-6 card-surface p-6 sm:p-8 space-y-6">
        <div className="flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Citizen Registration
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Welcome back to CityPulse' : 'Create your Citizen Account'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {mode === 'login'
              ? 'Sign in to track issues, verify fixes, or manage municipal operations.'
              : 'Your identity is protected; public issue feeds never expose personal details.'}
          </p>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number (Optional)</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91 98100 00000"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register as Citizen'}
          </button>
        </form>
      </div>

      {/* Role Demo Accounts */}
      <div className="lg:col-span-6 space-y-4">
        <div className="card-surface p-6 space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              {isSupabaseConfigured ? 'Supabase Auth & RBAC Roles' : 'Lucknow Pilot Sandbox'}
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              {isSupabaseConfigured ? 'Role Access Guide' : 'Instant Role Preview'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {isSupabaseConfigured
                ? 'Supabase Authentication is active. Citizen registration creates a Citizen account automatically; municipal authority & admin permissions are assigned in public.profiles via RLS.'
                : 'Explore all four RBAC personas immediately in offline sandbox mode.'}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {[
              {
                role: 'CITIZEN' as RoleName,
                title: 'Citizen',
                email: 'citizen@citypulse.demo',
                icon: User,
                desc: 'Report Lucknow potholes & hazards, upload photos & track complaint status.',
              },
              {
                role: 'MUNICIPAL_AUTHORITY' as RoleName,
                title: 'Municipal Authority',
                email: 'authority@citypulse.demo',
                icon: Building2,
                desc: 'Verify, reject & assign complaints and oversee repair queues.',
              },
              {
                role: 'FIELD_WORKER' as RoleName,
                title: 'Field Worker',
                email: 'worker@citypulse.demo',
                icon: Wrench,
                desc: 'View assigned Lucknow repairs & upload completion photos.',
              },
              {
                role: 'SUPER_ADMIN' as RoleName,
                title: 'Super Admin',
                email: 'admin@citypulse.demo',
                icon: Shield,
                desc: 'Manage roles, zones, departments, verified reports & audit logs.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.role}
                  type="button"
                  disabled={isSupabaseConfigured}
                  onClick={() => handleDemo(card.role)}
                  className={`text-left p-4 rounded-xl border border-slate-200 transition-all space-y-1.5 ${
                    isSupabaseConfigured
                      ? 'bg-slate-50/70 opacity-85 cursor-default'
                      : 'hover:border-teal-500 hover:bg-teal-50/40'
                  }`}
                >
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                    <Icon className="w-4 h-4 text-teal-600" />
                    {card.title}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">{card.email}</div>
                  <p className="text-xs text-slate-600">{card.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
