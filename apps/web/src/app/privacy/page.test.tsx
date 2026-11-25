import { render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { esMessages } from '@/test/render-with-intl';
import PrivacyNoticePage from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: () =>
    Promise.resolve(createTranslator({ locale: 'es', messages: esMessages, namespace: 'common.privacy' })),
}));

describe('PrivacyNoticePage', () => {
  it('opens with the notice that it is a demo text without legal validity', async () => {
    render(await PrivacyNoticePage());

    const notice = screen.getByRole('note');
    expect(notice).toHaveTextContent(
      'Versión de demostración: este aviso es un texto ilustrativo de un prototipo académico de demostración y no tiene validez legal.',
    );
    expect(notice.compareDocumentPosition(screen.getByRole('heading', { level: 1 }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});
