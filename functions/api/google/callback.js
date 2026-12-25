import { encryptToken, json, supabaseAdminFetch } from "../../_lib/google.js"

function page(message, success = false) {
  const color = success ? "#b9d58a" : "#f0a39a"
  return new Response(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kubang Kata Studio</title><body style="margin:0;background:#101410;color:#eef0e8;font:16px Arial;display:grid;place-items:center;min-height:100vh"><main style="max-width:520px;padding:32px"><h2 style="color:${color}">${success ? "Google Drive terhubung" : "Koneksi Google Drive belum berhasil"}</h2><p>${message}</p><p><a style="color:#d4e2a0" href="https://kbkata.pages.dev/">Kembali ke Kubang Kata Studio</a></p></main></body></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "set-cookie": "kk_google_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/google/callback; Max-Age=0" } })
}
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url)
    if (url.searchParams.get("error")) return page("Google membatalkan izin koneksi. Silakan kembali ke studio dan coba lagi.")
    const state = url.searchParams.get("state")
    const cookie = request.headers.get("cookie") || ""
    const expected = cookie.match(/(?:^|; )kk_google_oauth_state=([^;]+)/)?.[1]
    if (!state || !expected || state !== expected) return page("Validasi keamanan OAuth gagal. Mulai koneksi dari dalam studio.")
    const code = url.searchParams.get("code")
    if (!code) return page("Kode otorisasi dari Google tidak ditemukan.")
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_TOKEN_ENCRYPTION_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) return page("Konfigurasi rahasia backend belum lengkap di Cloudflare Pages.")
    const redirectUri = new URL("/api/google/callback", request.url).toString()
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: "authorization_code" })
    })
    const tokenData = await tokenResponse.json()
    if (!tokenResponse.ok) return page("Google menolak pertukaran token: " + (tokenData.error_description || tokenData.error || "unknown_error"))
    if (!tokenData.refresh_token) return page("Google tidak memberikan refresh token. Cabut akses aplikasi Kubang Kata Studio dari akun Google, lalu ulangi koneksi dengan izin baru.")
    const userResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { authorization: "Bearer " + tokenData.access_token } })
    const googleUser = await userResponse.json()
    if (!userResponse.ok || !googleUser.email) return page("Email akun Google tidak berhasil dibaca.")
    const encrypted = await encryptToken(tokenData.refresh_token, env.GOOGLE_TOKEN_ENCRYPTION_KEY)
    const saveResponse = await supabaseAdminFetch(env, "google_drive_connections?on_conflict=id", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: "primary", google_email: googleUser.email, ...encrypted, updated_at: new Date().toISOString() })
    })
    if (!saveResponse.ok) return page("Token berhasil diterima tetapi gagal disimpan secara aman. Periksa konfigurasi Supabase backend.")
    return page("Akun " + googleUser.email + " sudah terhubung. Token refresh disimpan dalam bentuk terenkripsi.", true)
  } catch (error) {
    return page(error.message || "Terjadi kesalahan saat menyambungkan Google Drive.")
  }
}
