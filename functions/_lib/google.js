const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } })

function supabaseUrl(env) {
  const value = env.SUPABASE_URL || env.VITE_SUPABASE_URL
  if (!value) throw new Error("SUPABASE_URL belum tersedia pada environment Cloudflare Pages Functions. Atur SUPABASE_URL di Settings > Variables and Secrets untuk Production.")
  return value.replace(/\/$/, "")
}
function supabaseAnonKey(env) {
  return env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY
}
export async function requireAdmin(request, env) {
  const auth = request.headers.get("authorization") || ""
  if (!auth.startsWith("Bearer ")) return { error: json({ error: "Sesi login diperlukan." }, 401) }
  const baseUrl = supabaseUrl(env)
  const anonKey = supabaseAnonKey(env)
  if (!anonKey) throw new Error("SUPABASE_ANON_KEY belum tersedia pada environment Cloudflare Pages Functions.")
  const response = await fetch(baseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, authorization: auth }
  })
  if (!response.ok) return { error: json({ error: "Sesi login tidak valid." }, 401) }
  const user = await response.json()
  if (user.app_metadata?.role !== "admin") return { error: json({ error: "Hanya administrator yang dapat mengelola koneksi Google Drive." }, 403) }
  return { user }
}

function hexToBytes(hex) {
  if (!/^[0-9a-f]{64}$/i.test(hex || "")) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY harus berisi 64 karakter hexadecimal.")
  return Uint8Array.from(hex.match(/.{2}/g), byte => parseInt(byte, 16))
}
function toBase64(bytes) {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
export async function encryptToken(token, hexKey) {
  const key = await crypto.subtle.importKey("raw", hexToBytes(hexKey), "AES-GCM", false, ["encrypt"])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token))
  return { encrypted_refresh_token: toBase64(new Uint8Array(encrypted)), token_iv: toBase64(iv) }
}

function fromBase64(value) {
  const binary = atob(value)
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}
export async function decryptToken(encrypted, ivBase64, hexKey) {
  const key = await crypto.subtle.importKey("raw", hexToBytes(hexKey), "AES-GCM", false, ["decrypt"])
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(ivBase64) }, key, fromBase64(encrypted))
  return new TextDecoder().decode(clear)
}

export async function supabaseAdminFetch(env, path, options = {}) {
  const baseUrl = supabaseUrl(env)
  return fetch(baseUrl + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  })
}
export { json }
