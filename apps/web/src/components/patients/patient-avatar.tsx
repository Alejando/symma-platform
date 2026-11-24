'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

interface PatientAvatarProps {
  name: string;
  photoUrl?: string | null;
  className?: string;
}

const AVATAR_PIXELS = 160;

export function patientInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/** Signed photo URLs expire; a broken one falls back to the initials until the next server render issues a new URL. */
export function PatientAvatar({ name, photoUrl, className }: PatientAvatarProps) {
  const t = useTranslations('common');
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = !!photoUrl && failedUrl !== photoUrl;

  return (
    <div
      className={cn(
        'relative rounded-full bg-brand/15 flex items-center justify-center overflow-hidden shrink-0 font-bold text-brand',
        className,
      )}
    >
      {showPhoto ? (
        <Image
          src={photoUrl}
          alt={t('patientPhoto.alt', { name })}
          width={AVATAR_PIXELS}
          height={AVATAR_PIXELS}
          unoptimized
          onError={() => setFailedUrl(photoUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{patientInitials(name)}</span>
      )}
    </div>
  );
}
