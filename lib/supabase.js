/**
 * Supabase client factory.
 *
 * Exports two clients:
 *  - supabaseAdmin  → uses the service_role key (bypasses RLS, for server-side admin ops)
 *  - supabaseClient → uses the anon key (respects RLS)
 */

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    '\n⚠  Missing Supabase environment variables.\n' +
    '   Copy .env.example to .env and fill in your Supabase project credentials.\n' +
    '   Get them from: https://supabase.com → Project Settings → API\n'
  );
  process.exit(1);
}

/** Admin client — bypasses RLS. Use only on the server. */
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/** Public client — respects RLS. */
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/** OAuth URL factory — implicit flow returns the session to the browser callback. */
const supabaseOAuthClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    flowType: 'implicit',
  },
});

module.exports = { supabaseAdmin, supabaseClient, supabaseOAuthClient };
