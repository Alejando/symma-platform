export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export type PhotoProblem = 'invalidType' | 'tooLarge';

export function findPhotoProblem(file: Pick<File, 'type' | 'size'>): PhotoProblem | null {
  if (!(ACCEPTED_PHOTO_TYPES as readonly string[]).includes(file.type)) return 'invalidType';
  if (file.size > MAX_PHOTO_BYTES) return 'tooLarge';
  return null;
}
