'use client';

import { useRouter } from 'next/navigation';
import { Button } from './button';

export function RetryButton({ label }: { label: string }) {
  const router = useRouter();

  return (
    <Button onClick={() => router.refresh()} variant="outline">
      {label}
    </Button>
  );
}
