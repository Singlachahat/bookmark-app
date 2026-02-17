export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing Supabase env vars. Create a `.env.local` file with:\n" +
        "NEXT_PUBLIC_SUPABASE_URL=...\n" +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY=...\n",
    );
  }

  return { url, anonKey };
}

