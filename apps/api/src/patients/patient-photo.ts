import { randomUUID } from 'crypto';

export const PATIENT_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Multer rejects a file as soon as it reaches this size, so it sits one byte above the largest photo. */
export const PATIENT_PHOTO_UPLOAD_LIMIT_BYTES = PATIENT_PHOTO_MAX_BYTES + 1;

export type PatientPhotoContentType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
}

const EXTENSION_BY_CONTENT_TYPE: Record<PatientPhotoContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const SIGNATURE_MATCHERS: Record<
  PatientPhotoContentType,
  (bytes: Buffer) => boolean
> = {
  'image/jpeg': (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]),
  'image/png': (bytes) =>
    startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/webp': (bytes) =>
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP',
};

/** The declared type must be allowed and match the file signature, so a renamed file is rejected. */
export function verifiedPhotoContentType(
  photo: UploadedPhoto,
): PatientPhotoContentType | null {
  if (!isAllowedContentType(photo.mimetype)) {
    return null;
  }
  return SIGNATURE_MATCHERS[photo.mimetype](photo.buffer)
    ? photo.mimetype
    : null;
}

/** A fresh key per upload, so a replaced photo is never served from a stale cache. */
export function patientPhotoKeyFor(
  patientId: string,
  contentType: PatientPhotoContentType,
): string {
  return `patient-photos/${patientId}/${randomUUID()}.${EXTENSION_BY_CONTENT_TYPE[contentType]}`;
}

function isAllowedContentType(
  mimetype: string,
): mimetype is PatientPhotoContentType {
  return Object.hasOwn(EXTENSION_BY_CONTENT_TYPE, mimetype);
}

function startsWith(bytes: Buffer, signature: number[]): boolean {
  return (
    bytes.length >= signature.length &&
    signature.every((byte, index) => bytes[index] === byte)
  );
}
