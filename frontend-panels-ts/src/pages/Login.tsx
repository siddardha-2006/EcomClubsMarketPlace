import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { Loader3D } from '../components/common/Loader3D';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { isAuthenticated, isLoading, user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isLoading && isAuthenticated && user) {
    return <Navigate to={user.role === 'super_admin' ? '/super-admin' : '/club-admin'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const loggedInUser = await login(email.trim(), password);
      navigate(loggedInUser.role === 'super_admin' ? '/super-admin' : '/club-admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4 sm:p-6">
      <div className="scene-3d w-full max-w-4xl">
        <div className="grid w-full overflow-hidden rounded-2xl border border-border-gray bg-white shadow-lg md:grid-cols-2">
          {/* Left Maroon Brand Panel with 3D Floating Cube Emblem */}
          <div className="flex flex-col justify-between bg-maroon p-8 text-white sm:p-10">
            <div>
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide">
                  <Sparkles className="h-4 w-4" />
                  <span>CAMPUS CLUB E-COMMERCE</span>
                </div>
                <div className="float-3d-badge rounded-xl bg-white/10 p-2 backdrop-blur-sm">
                  <Loader3D size="sm" variant="light" />
                </div>
              </div>

              <h1 className="mt-6 text-2xl font-bold leading-snug sm:text-3xl">
                Club Commerce &amp; Inventory Portal
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Manage campus clubs, coordinator accounts, product catalogs, and stock levels from one unified Maroon
                &amp; White administrative workspace.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-white/85">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                <div>
                  <p className="font-semibold text-white">Super Admin Panel</p>
                  <p className="text-white/75">Create dynamic clubs, manage coordinators, and oversee all listings.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                <div>
                  <p className="font-semibold text-white">Club Admin Panel</p>
                  <p className="text-white/75">Isolated club inventory with 2D product images and stock tracking.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Pure White Login Form */}
          <div className="flex flex-col justify-center p-8 sm:p-10">
            <div>
              <h2 className="text-xl font-bold text-charcoal">Sign in to your panel</h2>
              <p className="mt-1 text-sm text-muted-slate">
                You will be routed automatically based on your assigned role.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coordinator@campus.edu"
                    autoComplete="email"
                    required
                    className="w-full rounded-lg border border-border-gray bg-white py-2.5 pl-10 pr-3 text-sm text-charcoal placeholder:text-muted-slate/70 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full rounded-lg border border-border-gray bg-white py-2.5 pl-10 pr-10 text-sm text-charcoal placeholder:text-muted-slate/70 focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-slate hover:text-charcoal"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-maroon px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep focus:outline-none focus:ring-2 focus:ring-maroon/30 disabled:opacity-60"
              >
                {submitting ? <Loader3D size="sm" variant="light" inline label="Signing in…" /> : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-slate">
              Phase 1 Administrative Suite · JWT Secured REST API
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
