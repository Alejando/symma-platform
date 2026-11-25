import { useTranslations } from 'next-intl';
import { LoginForm } from '@/components/auth/login-form';
import { LanguageSwitcher } from '@/components/i18n/language-switcher';

export default function LoginPage() {
  const t = useTranslations('common');

  return (
    <div className="bg-[#f6f8f8] min-h-screen flex flex-col items-center justify-center p-4 font-display antialiased">
      <div className="layout-container flex w-full justify-center">
        {/* Central Login Card */}
        <div className="w-full max-w-[440px] flex flex-col bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden">
          <LanguageSwitcher className="self-end px-6 pt-4" />
          {/* Brand / Header Section */}
          <div className="px-8 pt-6 pb-6 flex flex-col items-center text-center gap-4">
            {/* Logo mark */}
            <div className="w-12 h-12 rounded-lg bg-brand/10 flex items-center justify-center text-brand mb-2">
              <span className="material-symbols-outlined text-[28px]">medical_services</span>
            </div>
            {/* Page Heading */}
            <div className="flex flex-col gap-2">
              <p className="text-[#0d1b1a] tracking-tight text-[28px] font-bold leading-tight">
                {t('login.welcomeBack')}
              </p>
              <p className="text-brand-muted text-sm font-normal leading-normal max-w-[280px] mx-auto">
                {t('login.enterCredentials')}
              </p>
            </div>
          </div>

          {/* Form Section */}
          <LoginForm />

          {/* Aesthetic Bottom Border */}
          <div className="h-1.5 w-full bg-gradient-to-r from-transparent via-brand/40 to-transparent opacity-50"></div>
        </div>

        {/* Background Elements for Atmosphere */}
        <div className="fixed top-0 left-0 w-full h-full -z-10 overflow-hidden pointer-events-none">
          <div className="absolute -top-[10%] -left-[5%] w-[40%] h-[40%] rounded-full bg-brand/5 blur-[100px]"></div>
          <div className="absolute top-[20%] -right-[5%] w-[30%] h-[30%] rounded-full bg-brand/5 blur-[80px]"></div>
        </div>
      </div>
    </div>
  );
}
