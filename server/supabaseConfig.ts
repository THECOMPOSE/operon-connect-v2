export interface BackendStatus {
  mode: "supabase" | "local-persistent";
  supabaseConfigured: boolean;
  ownerEnvConfigured: boolean;
  schemaPath: string;
}

export function getBackendStatus(): BackendStatus {
  const url = (process.env["SUPABASE_URL"] || "").trim();
  const anon = (process.env["SUPABASE_ANON_KEY"] || "").trim();
  const ownerCode = (process.env["OWNER_ACCESS_CODE"] || "").trim();
  const supabaseConfigured = Boolean(url && anon && !url.includes("MY_"));
  return {
    mode: supabaseConfigured ? "supabase" : "local-persistent",
    supabaseConfigured,
    ownerEnvConfigured: ownerCode.length >= 6,
    schemaPath: "supabase/schema.sql",
  };
}
