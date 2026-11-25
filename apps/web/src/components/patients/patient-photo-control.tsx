'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { deletePatientPhoto, uploadPatientPhoto } from '@/lib/api';
import { ApiError } from '@/lib/errors';
import { ACCEPTED_PHOTO_TYPES, findPhotoProblem } from '@/lib/validation/patient-photo';
import { useApiErrorHandler } from '@/hooks/use-api-error-handler';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { PatientAvatar } from './patient-avatar';

const PAYLOAD_TOO_LARGE = 413;
const SERVICE_UNAVAILABLE = 503;

interface PatientPhotoControlProps {
  patientId: string;
  patientName: string;
  photoUrl: string | null;
}

type PendingAction = 'uploading' | 'removing' | null;

export function PatientPhotoControl({ patientId, patientName, photoUrl: initialPhotoUrl }: PatientPhotoControlProps) {
  const t = useTranslations('common');
  const router = useRouter();
  const handleApiError = useApiErrorHandler();
  const fileInput = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const [pending, setPending] = useState<PendingAction>(null);
  const [error, setError] = useState<string | null>(null);

  const describePhotoError = (failure: unknown): string | null => {
    if (failure instanceof ApiError && failure.status === PAYLOAD_TOO_LARGE) return t('patientPhoto.tooLarge');
    if (failure instanceof ApiError && failure.status === SERVICE_UNAVAILABLE) return t('patientPhoto.storageUnavailable');
    return handleApiError(failure);
  };

  const runPhotoAction = async (action: Exclude<PendingAction, null>, change: () => Promise<string | null>) => {
    setPending(action);
    setError(null);
    try {
      setPhotoUrl(await change());
      router.refresh();
    } catch (failure) {
      setError(describePhotoError(failure));
    } finally {
      setPending(null);
    }
  };

  const upload = (file: File) => {
    const problem = findPhotoProblem(file);
    if (problem) {
      setError(t(`patientPhoto.${problem}`));
      return;
    }
    runPhotoAction('uploading', async () => (await uploadPatientPhoto(patientId, file)).photoUrl);
  };

  const remove = () => {
    if (!confirm(t('patientPhoto.confirmRemove', { name: patientName }))) return;
    runPhotoAction('removing', async () => {
      await deletePatientPhoto(patientId);
      return null;
    });
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <PatientAvatar
        name={patientName}
        photoUrl={photoUrl}
        className="h-14 w-14 md:h-20 md:w-20 text-xl md:text-2xl ring-4 ring-white shadow-sm"
      />
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPTED_PHOTO_TYPES.join(',')}
        className="sr-only"
        aria-label={photoUrl ? t('patientPhoto.replace') : t('patientPhoto.upload')}
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) upload(file);
        }}
      />
      <div className="flex gap-1">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={pending !== null}
          onClick={() => fileInput.current?.click()}
          className="text-brand hover:bg-brand/10"
        >
          {pending === 'uploading'
            ? t('patientPhoto.uploading')
            : photoUrl
              ? t('patientPhoto.replace')
              : t('patientPhoto.upload')}
        </Button>
        {photoUrl && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={pending !== null}
            onClick={remove}
            className="text-red-600 hover:bg-red-50"
          >
            {pending === 'removing' ? t('patientPhoto.removing') : t('patientPhoto.remove')}
          </Button>
        )}
      </div>
      <ErrorAlert message={error} className="max-w-xs text-xs px-3 py-2" />
    </div>
  );
}
