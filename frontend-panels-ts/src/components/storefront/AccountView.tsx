import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ClipboardList,
  Eye,
  EyeOff,
  LogOut,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  customerLoginRequest,
  customerRegisterRequest,
  updateCustomerProfile,
} from '../../api/apiClient';
import type { User } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';

interface AccountViewProps {
  customerUser: User | null;
  verifyingSession: boolean;
  bagCount: number;
  ordersCount: number;
  onAuthSuccess: (token: string, user: User) => void;
  onProfileUpdated: (user: User) => void;
  onSignOut: () => void;
  onBrowseCatalog: () => void;
  onOpenBag: () => void;
  onOpenOrders: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  customerUser,
  verifyingSession,
  bagCount,
  ordersCount,
  onAuthSuccess,
  onProfileUpdated,
  onSignOut,
  onBrowseCatalog,
  onOpenBag,
  onOpenOrders,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Profile editor state (when signed in)
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    if (customerUser) {
      setEditName(customerUser.full_name);
      setEditPhone(customerUser.phone ?? '');
      setEditAvatarUrl(customerUser.avatar_url ?? '');
      setAvatarBroken(false);
      setProfileError(null);
    }
  }, [customerUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      const digits = phone.replace(/\D+/g, '');
      if (digits.length < 10 || digits.length > 15) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
    } else if (!identifier.trim()) {
      setError('Please enter your email address or mobile number.');
      return;
    }

    setSubmitting(true);

    try {
      const res =
        mode === 'register'
          ? await customerRegisterRequest(fullName.trim(), email.trim(), phone.trim(), password)
          : await customerLoginRequest(identifier.trim(), password);

      let finalUser = res.user;
      if (mode === 'register' && avatarUrlInput.trim()) {
        const normalized = normalizeImageUrl(avatarUrlInput.trim());
        if (normalized.ok) {
          const updated = await updateCustomerProfile(
            { avatar_url: normalized.url },
            res.token
          );
          finalUser = updated.user;
        }
      }

      onAuthSuccess(res.token, finalUser);
      setPassword('');
      setShowPassword(false);
      setAvatarUrlInput('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to authenticate. Please verify your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    if (!editName.trim() || editName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    if (editPhone.trim()) {
      const digits = editPhone.replace(/\D+/g, '');
      if (digits.length < 10 || digits.length > 15) {
        setProfileError('Please enter a valid 10-digit mobile number.');
        return;
      }
    }

    let normalizedAvatar: string | null = null;
    if (editAvatarUrl.trim()) {
      const check = normalizeImageUrl(editAvatarUrl.trim());
      if (!check.ok) {
        setProfileError(check.error);
        return;
      }
      normalizedAvatar = check.url;
    }

    setSavingProfile(true);
    try {
      const res = await updateCustomerProfile({
        full_name: editName.trim(),
        ...(editPhone.trim() ? { phone: editPhone.trim() } : {}),
        avatar_url: normalizedAvatar,
      });
      onProfileUpdated(res.user);
      setAvatarBroken(false);
      setEditingProfile(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const previewAvatarCheck = editAvatarUrl.trim() ? normalizeImageUrl(editAvatarUrl.trim()) : null;
  const previewAvatarSrc =
    previewAvatarCheck && previewAvatarCheck.ok ? previewAvatarCheck.url : null;

  return (
    <section
      aria-label="Member Account"
      className="sf-tab-enter mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-4">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
            Campus Community
          </span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#0A0A0A] sm:text-4xl">
            {customerUser ? (
              <>
                Your <span className="italic">Account</span>
              </>
            ) : (
              <>
                Member <span className="italic">Sign In</span>
              </>
            )}
          </h1>
        </div>

        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
          {customerUser ? 'Signed In' : 'Student Access'}
        </span>
      </div>

      {verifyingSession ? (
        <div className="my-10 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-10 text-center">
          <div className="mx-auto h-6 w-6 animate-spin border-2 border-[#0A0A0A] border-t-transparent" />
          <p className="mt-3 text-xs uppercase tracking-[0.08em] text-[#525252]">
            Verifying session…
          </p>
        </div>
      ) : customerUser ? (
        <div className="mt-6 space-y-6">
          <div className="border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-5">
              <div className="flex items-center gap-4">
                {customerUser.avatar_url && !avatarBroken ? (
                  <img
                    src={customerUser.avatar_url}
                    alt={customerUser.full_name}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (
                        img.dataset.driveFallbackTried === '1' ||
                        !img.src.includes('drive.google.com')
                      ) {
                        setAvatarBroken(true);
                        return;
                      }
                      handleDriveImageError(e);
                    }}
                    className="h-14 w-14 shrink-0 rounded-full border border-[#0A0A0A]/20 object-cover bg-[#F7F7F7]"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-sm font-semibold uppercase tracking-wider text-[#FFFFFF]">
                    {customerUser.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div>
                  <p className="font-serif text-2xl font-medium text-[#0A0A0A]">
                    {customerUser.full_name}
                  </p>
                  <p className="text-xs text-[#525252]">{customerUser.email}</p>
                  {customerUser.phone && (
                    <p className="text-xs text-[#525252] tabular-nums">{customerUser.phone}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile((prev) => !prev);
                      setProfileError(null);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                  >
                    <Camera className="h-3 w-3" aria-hidden="true" />
                    <span>{editingProfile ? 'Close Photo Editor' : 'Edit Profile & Photo'}</span>
                  </button>
                </div>
              </div>

              <span className="border border-[#0A0A0A]/[0.18] bg-[#F7F7F7] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                Campus Member
              </span>
            </div>

            {/* Inline Profile Photo & Name Editor */}
            {editingProfile && (
              <form
                onSubmit={handleSaveProfile}
                className="mt-5 space-y-4 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-4"
              >
                {profileError && (
                  <div className="border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A]">
                    {profileError}
                  </div>
                )}

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#0A0A0A]/20 bg-[#FFFFFF]">
                    {previewAvatarSrc ? (
                      <img
                        src={previewAvatarSrc}
                        alt="Profile preview"
                        referrerPolicy="no-referrer"
                        onError={handleDriveImageError}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserIcon className="h-5 w-5 text-[#737373]" aria-hidden="true" />
                    )}
                  </div>

                  <div className="flex-1 space-y-3">
                    <div>
                      <label
                        htmlFor="profile-name"
                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                      >
                        Display Name
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                        minLength={2}
                        maxLength={120}
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-phone"
                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                      >
                        Mobile Number (For Delivery Calls)
                      </label>
                      <input
                        id="profile-phone"
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        minLength={10}
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-avatar-url"
                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                      >
                        Profile Photo Link (Google Drive or HTTPS)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          id="profile-avatar-url"
                          type="text"
                          value={editAvatarUrl}
                          onChange={(e) => setEditAvatarUrl(e.target.value)}
                          placeholder="https://drive.google.com/file/d/.../view"
                          className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                        />
                        {editAvatarUrl && (
                          <button
                            type="button"
                            onClick={() => setEditAvatarUrl('')}
                            title="Clear photo"
                            className="border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-2.5 text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] hover:text-[#0A0A0A]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626] disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving…' : 'Save Profile'}
                  </button>
                </div>
              </form>
            )}

            <dl className="mt-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.1] py-3">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Pickup Bag</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">
                  {bagCount} {bagCount === 1 ? 'Item' : 'Items'} Saved
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Collection Method</dt>
                <dd className="font-medium text-[#0A0A0A]">In-Person Campus Club Desk</dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenOrders}
                className="inline-flex items-center gap-2 bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
              >
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>My Orders ({ordersCount})</span>
              </button>
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:bg-[#F7F7F7]"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenBag}
                className="inline-flex items-center gap-2 border border-[#0A0A0A]/[0.2] bg-[#FFFFFF] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bag ({bagCount})</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="ml-auto inline-flex items-center gap-1.5 border border-[#0A0A0A]/[0.16] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] transition-colors hover:border-[#0A0A0A] hover:text-[#0A0A0A]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] p-6 md:col-span-7">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 border border-[#0A0A0A]/[0.14] bg-[#F7F7F7] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                  mode === 'login'
                    ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                    : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                  mode === 'register'
                    ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                    : 'text-[#525252] hover:text-[#0A0A0A]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="border border-[#0A0A0A] bg-[#F7F7F7] px-3.5 py-2.5 text-xs text-[#0A0A0A]">
                  {error}
                </div>
              )}

              {mode === 'register' ? (
                <>
                  <div>
                    <label
                      htmlFor="customer-full-name"
                      className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="customer-full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      required
                      minLength={2}
                      maxLength={120}
                      className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-email"
                      className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                    >
                      Campus Email *
                    </label>
                    <input
                      id="customer-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@campus.edu"
                      autoComplete="email"
                      required
                      className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone"
                      className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                    >
                      Mobile Number * (For Login &amp; Delivery Calls)
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      autoComplete="tel"
                      required
                      minLength={10}
                      className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label
                    htmlFor="customer-identifier"
                    className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                  >
                    Email or Mobile Number
                  </label>
                  <input
                    id="customer-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="student@campus.edu or 9876543210"
                    autoComplete="username"
                    required
                    className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="customer-password"
                  className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="customer-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] py-2.5 pl-3 pr-10 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#525252] hover:text-[#0A0A0A]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="customer-avatar"
                    className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                  >
                    Profile Photo Link (Optional · Google Drive or HTTPS)
                  </label>
                  <input
                    id="customer-avatar"
                    type="text"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2.5 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#0A0A0A] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626] disabled:opacity-50"
              >
                {submitting
                  ? mode === 'register'
                    ? 'Creating Account…'
                    : 'Signing In…'
                  : mode === 'register'
                  ? 'Create Member Account'
                  : 'Sign In'}
              </button>
            </form>
          </div>

          <aside className="flex flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-6 md:col-span-5">
            <div>
              <UserIcon className="h-5 w-5 stroke-[1.5] text-[#0A0A0A]" aria-hidden="true" />
              <h2 className="mt-4 font-serif text-2xl font-medium text-[#0A0A0A]">
                Campus Pickup <span className="italic">Access</span>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#525252]">
                Sign in with your student account to add your profile photo, link your pickup bag,
                and confirm reservations with campus clubs.
              </p>
            </div>

            <div className="mt-6 border-t border-[#0A0A0A]/[0.12] pt-4 text-[11px] text-[#525252]">
              <p className="font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                Zero Platform Fees
              </p>
              <p className="mt-1">
                Direct student-to-club pickup on campus with transparent availability.
              </p>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
};
