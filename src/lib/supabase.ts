import { createClient, SupabaseClient } from '@supabase/supabase-js';

// These two values are PUBLIC by design (the "anon" key is safe in browser code because
// Row Level Security protects the data). NEVER put the service_role key here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient = createClient(url || 'https://not-configured.invalid', anonKey || 'not-configured', {
  auth: {
    persistSession: true, // keep the user logged in after closing the browser
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'dukkanak-auth',
  },
});
