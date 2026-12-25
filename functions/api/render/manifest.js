import { json, supabaseAdminFetch, decryptToken } from "../../_lib/google.js"

function authorized(request, env) {
  const supplied = request.headers.get("x-render-secret") || ""
  return !!env.RENDER_SHARED_SECRET && supplied.length === env.RENDER_SHARED_SECRET.length && supplied === env.RENDER_SHARED_SECRET
}
async function signedAsset(env, path) {
  const encodedPath = String(path).split("/").map(encodeURIComponent).join("/")
  const response = await fetch((env.SUPABASE_URL || env.VITE_SUPABASE_URL).replace(/\/$/, "") + "/storage/v1/object/sign/kubang-kata-assets/" + encodedPath, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ expiresIn: 3600 })
  })
  const data = await response.json()
  if (!response.ok || !data.signedURL) throw new Error("Gagal membuat link aset privat: " + (data.message || data.error || response.status))
  const base = (env.SUPABASE_URL || env.VITE_SUPABASE_URL).replace(/\/$/, "")
  return data.signedURL.startsWith("http") ? data.signedURL : base + (data.signedURL.startsWith("/storage/v1") ? data.signedURL : "/storage/v1" + data.signedURL)
}
async function googleAccessToken(env) {
  const response = await supabaseAdminFetch(env, "google_drive_connections?select=google_email,encrypted_refresh_token,token_iv&id=eq.primary")
  if (!response.ok) throw new Error("Tidak dapat membaca koneksi Google Drive.")
  const rows = await response.json()
  if (!rows.length) throw new Error("Google Drive belum terhubung.")
  const refreshToken = await decryptToken(rows[0].encrypted_refresh_token, rows[0].token_iv, env.GOOGLE_TOKEN_ENCRYPTION_KEY)
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" })
  })
  const token = await tokenResponse.json()
  if (!tokenResponse.ok || !token.access_token) throw new Error("Gagal memperbarui token Google Drive.")
  return { accessToken: token.access_token, email: rows[0].google_email }
}
export async function onRequestGet({ request, env }) {
  try {
    if (!authorized(request, env)) return json({ error: "Unauthorized runner." }, 401)
    const projectId = new URL(request.url).searchParams.get("project_id") || ""
    if (!projectId) return json({ error: "ID proyek wajib ada." }, 400)
    const result = await supabaseAdminFetch(env, "short_projects?select=id,user_id,title,quote,category,duration_seconds,scenes,production_assets&id=eq." + encodeURIComponent(projectId))
    if (!result.ok) throw new Error("Gagal membaca proyek.")
    const rows = await result.json()
    if (!rows.length) return json({ error: "Proyek tidak ditemukan." }, 404)
    const project = rows[0]
    const assets = project.production_assets || {}
    const scenes = project.scenes || []
    const manifestScenes = []
    for (const scene of scenes) {
      const asset = assets.scenes?.[scene.id]
      if (asset?.drive_file_id) manifestScenes.push({ id: scene.id, text: scene.screenText || "", drive_file_id: asset.drive_file_id })
      else if (asset?.path) manifestScenes.push({ id: scene.id, text: scene.screenText || "", url: await signedAsset(env, asset.path) })
      else throw new Error("Video adegan " + scene.id + " belum tersedia.")
    }
    if (!assets.music?.path) throw new Error("Musik latar belum tersedia.")
    const musicUrl = await signedAsset(env, assets.music.path)
    const drive = await googleAccessToken(env)
    await supabaseAdminFetch(env, "short_projects?id=eq." + encodeURIComponent(projectId), {
      method: "PATCH",
      body: JSON.stringify({ render_job: { status: "running", progress: 10, message: "Runner mengunduh aset dan menyiapkan FFmpeg…", started_at: new Date().toISOString() } })
    })
    return json({ project: { id: project.id, user_id: project.user_id, title: project.title, quote: project.quote, duration_seconds: project.duration_seconds, scenes: manifestScenes }, music_url: musicUrl, drive_access_token: drive.accessToken, google_email: drive.email })
  } catch (error) {
    return json({ error: error.message || "Gagal menyiapkan manifest render." }, 500)
  }
}
