'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { TOO_MANY_LOGIN_ATTEMPTS } from '@/lib/login-errors';

export function LoginForm() {
  const router = useRouter();
  const t = useTranslations('common');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (result?.code === TOO_MANY_LOGIN_ATTEMPTS) {
        setError(t('messages.tooManyLoginAttempts'));
      } else if (result?.error) {
        setError(t('messages.invalidCredentials'));
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setError(t('messages.errorOccurred'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="px-8 pb-10 flex flex-col gap-5">
      {/* Error Message */}
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Email TextField */}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col min-w-40 flex-1">
          <p className="text-[#0d1b1a] text-sm font-medium leading-normal pb-2">
            {t('labels.emailAddress')}
          </p>
          <input
            className="form-input flex w-full min-w-0 flex-1 resize-none overflow-hidden rounded-lg text-[#0d1b1a] focus:outline-0 focus:ring-2 focus:ring-brand/20 border border-[#cfe7e5] bg-[#f8fcfb] focus:border-brand h-12 placeholder:text-brand-muted/70 p-[15px] text-base font-normal leading-normal transition-all"
            placeholder={t('login.emailPlaceholder')}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
      </div>

      {/* Password TextField */}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col min-w-40 flex-1">
          <p className="text-[#0d1b1a] text-sm font-medium leading-normal pb-2">
            {t('labels.password')}
          </p>
          <div className="relative flex w-full flex-1 items-stretch rounded-lg group">
            <input
              className="form-input flex w-full min-w-0 flex-1 resize-none overflow-hidden rounded-lg text-[#0d1b1a] focus:outline-0 focus:ring-2 focus:ring-brand/20 border border-[#cfe7e5] bg-[#f8fcfb] focus:border-brand h-12 placeholder:text-brand-muted/70 p-[15px] pr-12 text-base font-normal leading-normal transition-all"
              placeholder={t('login.enterPassword')}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute right-0 top-0 bottom-0 pr-3 text-brand-muted hover:text-brand hover:bg-transparent"
              onClick={() => setShowPassword(!showPassword)}
            >
              <span className="material-symbols-outlined text-[20px]">
                {showPassword ? 'visibility' : 'visibility_off'}
              </span>
            </Button>
          </div>
        </label>
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <Button
          type="submit"
          disabled={loading}
          className="w-full h-11 bg-brand hover:bg-brand-hover disabled:bg-brand/50 text-white text-sm font-bold tracking-[0.015em] shadow-md shadow-brand/20"
        >
          {loading ? t('buttons.signingIn') : t('buttons.signIn')}
        </Button>
      </div>

      <div className="flex items-center justify-center pt-2">
        <Link
          className="text-sm font-semibold text-brand hover:text-brand-hover transition-colors"
          href="/privacy"
        >
          {t('privacy.link')}
        </Link>
      </div>
    </form>
  );
}
