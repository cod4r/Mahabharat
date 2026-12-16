window.SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
};

const { url, anonKey } = window.SUPABASE_CONFIG;
const isConfigured = url.startsWith("https://")
  && !url.includes("YOUR_PROJECT_REF")
  && anonKey.length > 20
  && !anonKey.includes("YOUR_SUPABASE");

window.supabaseClient = isConfigured && window.supabase?.createClient
  ? window.supabase.createClient(url, anonKey)
  : null;
