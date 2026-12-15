/** Trimmed https URL, ≤ 500 chars, no credentials or whitespace; otherwise null. */
export function safeHttpsUrl(x: unknown): string | null {
  if (typeof x !== 'string') return null;
  const trimmed = x.trim();
  if (trimmed.length === 0 || trimmed.length > 500 || /\s/.test(trimmed)) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return null;
  return trimmed;
}
