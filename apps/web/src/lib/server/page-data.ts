export type PageData<T> = { status: 'loaded'; data: T } | { status: 'failed'; error: unknown };

export async function loadPageData<T>(load: () => Promise<T>): Promise<PageData<T>> {
  try {
    return { status: 'loaded', data: await load() };
  } catch (error) {
    return { status: 'failed', error };
  }
}
