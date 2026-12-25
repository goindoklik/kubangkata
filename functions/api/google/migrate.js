import { json, requireAdmin, supabaseAdminFetch, decryptToken } from "../../_lib/google.js"

const BUCKET = "kubang-kata-assets"
const getSupabaseUrl = env => { const value = env.SUPABASE_URL || env.VITE_SUPABASE_URL || ""; return value.endsWith("/") ? value.slice(0, -1) : value }
const FOLDER_MIME = "application/vnd.google-apps.folder"

async function driveRequest(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { authorization: "Bearer " + token, ...(options.headers || {}) } })
  if (!response.ok) {
    const detail = await response.text()
    throw new Error("Google Drive API: " + detail.slice(0, 500))
  }
  return response
}
async function findOrCreateFolder(name, parentId, token) {
  const q = ["name='" + name.replace(/'/g, "\\'") + "'", "mimeType='" + FOLDER_MIME + "'", "trashed=false"]
  if (parentId) q.push("'" + parentId + "' in parents")
  const search = new URL("https://www.googleapis.com/drive/v3/files")
  search.search = new URLSearchParams({ q: q.join(" and "), fields: "files(id,name)", pageSize: "100" }).toString()
  const found = await (await driveRequest(search, token)).json()
  if (found.files?.length) return found.files[0].id
  const created = await (await driveRequest("https://www.googleapis.com/drive/v3/files?fields=id,name", token, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) })
  })).json()
  return created.id
}
async function refreshGoogleToken(env, row) {
  const refreshToken = await decryptToken(row.encrypted_refresh_token, row.token_iv, env.GOOGLE_TOKEN_ENCRYPTION_KEY)
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" })
  })
  const data = await response.json()
  if (!response.ok || !data.access_token) throw new Error("Gagal memperbarui akses Google: " + (data.error_description || data.error || "unknown_error"))
  return data.access_token
}
async function listStorage(env, prefix) {
  const response = await fetch(getSupabaseUrl(env) + "/storage/v1/object/list/" + BUCKET, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ prefix, limit: 100, offset: 0, sortBy: { column: "name", order: "asc" } })
  })
  if (!response.ok) throw new Error("Gagal membaca daftar aset Supabase Storage: " + (await response.text()).slice(0, 400))
  return response.json()
}
async function uploadDriveFile(name, mimeType, bytes, parentId, token) {
  const boundary = "kkstudio_" + crypto.randomUUID().replace(/-/g, "")
  const metadata = { name, mimeType, parents: [parentId] }
  const body = new Blob([
    "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify(metadata) + "\r\n",
    "--" + boundary + "\r\nContent-Type: " + mimeType + "\r\n\r\n",
    bytes,
    "\r\n--" + boundary + "--"
  ])
  const response = await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink", token, {
    method: "POST", headers: { "content-type": "multipart/related; boundary=" + boundary }, body
  })
  return response.json()
}

export async function onRequestPost({ request, env }) {
  try {
    const { user, error } = await requireAdmin(request, env)
    if (error) return error
    if (!env.SUPABASE_SERVICE_ROLE_KEY || !env.GOOGLE_TOKEN_ENCRYPTION_KEY) return json({ error: "Konfigurasi backend Supabase atau enkripsi belum lengkap." }, 500)

    const connectionResponse = await supabaseAdminFetch(env, "google_drive_connections?select=google_email,encrypted_refresh_token,token_iv&id=eq.primary")
    if (!connectionResponse.ok) throw new Error("Tidak dapat membaca koneksi Google Drive.")
    const connections = await connectionResponse.json()
    if (!connections.length) return json({ error: "Google Drive belum terhubung." }, 400)
    const accessToken = await refreshGoogleToken(env, connections[0])

    const rootId = await findOrCreateFolder("Kubang Kata Studio", null, accessToken)
    const videoFolderId = await findOrCreateFolder("Video Latar", rootId, accessToken)
    const musicFolderId = await findOrCreateFolder("Musik", rootId, accessToken)
    await findOrCreateFolder("Hasil MP4", rootId, accessToken)
    await findOrCreateFolder("Arsip", rootId, accessToken)

    const top = await listStorage(env, user.id)
    const projectFolders = top.filter(item => !item.id && item.name && !item.name.includes("."))
    const migrated = []
    const skipped = []
    for (const project of projectFolders) {
      const prefix = user.id + "/" + project.name
      const projectRootId = await findOrCreateFolder("Proyek " + project.name, rootId, accessToken)
      const projectVideoFolderId = await findOrCreateFolder("Video Latar", projectRootId, accessToken)
      const projectMusicFolderId = await findOrCreateFolder("Musik", projectRootId, accessToken)
      const files = await listStorage(env, prefix)
      for (const file of files.filter(item => item.id || item.metadata)) {
        const sourcePath = prefix + "/" + file.name
        const existing = await supabaseAdminFetch(env, "google_drive_assets?select=drive_file_id,drive_name&source_path=eq." + encodeURIComponent(sourcePath))
        const existingRows = existing.ok ? await existing.json() : []
        if (existingRows.length) { skipped.push(file.name); continue }

        const isAudio = (file.metadata?.mimetype || "").startsWith("audio/") || /^music-/i.test(file.name)
        const parentId = isAudio ? projectMusicFolderId : projectVideoFolderId
        const download = await fetch(getSupabaseUrl(env) + "/storage/v1/object/" + BUCKET + "/" + sourcePath.split("/").map(encodeURIComponent).join("/"), {
          headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY }
        })
        if (!download.ok) throw new Error("Gagal mengunduh aset Supabase: " + file.name)
        const bytes = await download.arrayBuffer()
        const mimeType = file.metadata?.mimetype || (isAudio ? "audio/mpeg" : "video/mp4")
        const uploaded = await uploadDriveFile(file.name, mimeType, bytes, parentId, accessToken)
        const save = await supabaseAdminFetch(env, "google_drive_assets?on_conflict=source_path", {
          method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ source_path: sourcePath, drive_file_id: uploaded.id, drive_name: uploaded.name, mime_type: uploaded.mimeType, size_bytes: Number(uploaded.size || bytes.byteLength), project_folder: project.name })
        })
        if (!save.ok) throw new Error("File sudah terunggah ke Drive tetapi metadata migrasi gagal disimpan: " + file.name)
        migrated.push({ name: uploaded.name, mimeType: uploaded.mimeType, size: Number(uploaded.size || bytes.byteLength), webViewLink: uploaded.webViewLink })
      }
    }
    return json({ success: true, google_email: connections[0].google_email, migrated, skipped, message: migrated.length ? "Aset berhasil disalin ke Google Drive. Salinan lama di Supabase tetap dipertahankan." : "Tidak ada aset baru yang perlu dipindahkan." })
  } catch (error) {
    return json({ error: error.message || "Migrasi aset gagal." }, 500)
  }
}
