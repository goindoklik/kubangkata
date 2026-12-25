import { json, requireAdmin } from "../../_lib/google.js"

export async function onRequestGet({ request, env }) {
  try {
    const { error } = await requireAdmin(request, env)
    if (error) return error
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return json({ error: "Google OAuth Client ID atau Client Secret belum diatur di Cloudflare." }, 500)
    const state = crypto.randomUUID()
    const redirectUri = new URL("/api/google/callback", request.url).toString()
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
    url.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state
    }).toString()
    return new Response(JSON.stringify({ authorization_url: url.toString() }), {
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        "set-cookie": "kk_google_oauth_state=" + state + "; HttpOnly; Secure; SameSite=Lax; Path=/api/google/callback; Max-Age=600"
      }
    })
  } catch (error) {
    return json({ error: error.message || "Gagal memulai koneksi Google." }, 500)
  }
}
