const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

function looksLikePlaceholder(value: string): boolean {
  return (
    !value ||
    value.includes('your-project') ||
    value.includes('your-anon-key') ||
    value.includes('example.supabase.co')
  );
}

export const supabaseUrl = rawUrl;
export const supabaseAnonKey = rawKey;
export const isSupabaseConfigured =
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(rawUrl) &&
  rawKey.length > 40 &&
  !looksLikePlaceholder(rawUrl) &&
  !looksLikePlaceholder(rawKey);
