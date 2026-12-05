/** Supabase rejects plaintext connections when SSL enforcement is enabled. */
export function databaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // URL errors otherwise include the input, which contains the password.
    throw new Error("La conexión PostgreSQL no tiene un formato válido.");
  }
  const supabase =
    url.hostname.endsWith(".supabase.com") ||
    url.hostname.endsWith(".supabase.co");
  if (!supabase) return value;

  const mode = url.searchParams.get("sslmode");
  if (!mode || ["disable", "allow", "prefer", "no-verify"].includes(mode)) {
    url.searchParams.set("sslmode", "verify-full");
  }
  // A conflicting boolean option must not turn TLS off.
  url.searchParams.delete("ssl");
  if (!url.searchParams.has("sslrootcert")) {
    url.searchParams.set("sslrootcert", path.join(process.cwd(), "config", "supabase-ca.crt"));
  }
  return url.toString();
}
import path from "node:path";

