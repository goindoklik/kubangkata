import { json, requireAdmin, supabaseAdminFetch, decryptToken } from "../../_lib/google.js"

const FOLDER_MIME = "application/vnd.google-apps.folder"
async function driveRequest(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { authorization: "Bearer " + token, ...(options.headers || {}) } })
  if (!response.ok) throw new Error("Google Drive API: " + (await response.text()).slice(0, 500))
  return response
}
async function findOrCreateFolder(name, parentId, token) {
  const q = ["name='" + name.replace(/'/g, "\\'") + "'", "mimeType='" + FOLDER_MIME + "'", "trashed=false"]
  if (parentId) q.push("'" + parentId + "' in parents")
  const url = new URL("https://www.googleapis.com/drive/v3/files")
  url.search = new URLSearchParams({ q: q.join(" and "), fields: "files(id,name)", pageSize: "100" }).toString()
  const found = await (await driveRequest(url, token)).json()
  if (found.files?.length) return found.files[0].id
  const created = await (await driveRequest("https://www.googleapis.com/drive/v3/files?fields=id,name", token, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) })
  })).json()
  return created.id
}
export async function onRequestPost({ request, env }) {
  try {
    const { user, error } = await requireAdmin(request, env)
    if (error) return error
    const form = await request.formData()
    const file = form.get("file")
    const projectId = String(form.get("project_id") || "")
    const title = String(form.get("title") || "Kubang Kata Short").slice(0, 160)
    if (!(file instanceof File) || !file.size) return json({ error: "File video tidak ditemukan." }, 400)
    if (!projectId) return json({ error: "ID proyek wajib ada." }, 400)
    if (file.size > 100 * 1024 * 1024) return json({ error: "Ukuran video maksimal 100 MB." }, 413)
    const mimeType = file.type.startsWith("video/mp4") ? "video/mp4" : file.type.startsWith("video/webm") ? "video/webm" : ""
    if (!mimeType) return json({ error: "Hasil render harus MP4 atau WebM." }, 400)
    const check = await supabaseAdminFetch(env, "short_projects?select=id&id=eq." + encodeURIComponent(projectId) + "&user_id=eq." + encodeURIComponent(user.id))
    if (!check.ok || !(await check.json()).length) return json({ error: "Proyek tidak ditemukan atau bukan milik akun ini." }, 404)
    const connectionResponse = await supabaseAdminFetch(env, "google_drive_connections?select=google_email,encrypted_refresh_token,token_iv&id=eq.primary")
    if (!connectionResponse.ok) throw new Error("Tidak dapat membaca koneksi Google Drive.")
    const connections = await connectionResponse.json()
    if (!connections.length) return json({ error: "Google Drive belum terhubung." }, 400)
    const refreshToken = await decryptToken(connections[0].encrypted_refresh_token, connections[0].token_iv, env.GOOGLE_TOKEN_ENCRYPTION_KEY)
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" })
    })
    const tokenData = await tokenResponse.json()
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error("Gagal memperbarui akses Google: " + (tokenData.error_description || tokenData.error || "unknown_error"))
    const accessToken = tokenData.access_token
    const rootId = await findOrCreateFolder("Kubang Kata Studio", null, accessToken)
    const outputId = await findOrCreateFolder("Hasil MP4", rootId, accessToken)
    const safeTitle = title.replace(/[^a-z0-9\-_ ]/gi, "").trim().replace(/\s+/g, "-").slice(0, 90) || "kubang-kata-short"
    const ext = mimeType === "video/webm" ? "webm" : "mp4"
    const fileName = safeTitle + "-" + new Date().toISOString().replace(/[:.]/g, "-") + "." + ext
    const metadata = { name: fileName, mimeType, parents: [outputId] }
    const sessionResponse = await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink", accessToken, {
      method: "POST",
      headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-type": mimeType, "x-upload-content-length": String(file.size) },
      body: JSON.stringify(metadata)
    })
    const uploadLocation = sessionResponse.headers.get("location")
    if (!uploadLocation) throw new Error("Google Drive tidak memberikan alamat upload resumable.")
    const uploaded = await (await driveRequest(uploadLocation, accessToken, {
      method: "PUT", headers: { "content-type": mimeType }, body: file
    })).json()
    return json({ success: true, file: { id: uploaded.id, name: uploaded.name, mimeType: uploaded.mimeType, size: Number(uploaded.size || file.size), webViewLink: uploaded.webViewLink || "" }, google_email: connections[0].google_email })
  } catch (error) {
    return json({ error: error.message || "Gagal menyimpan Short ke Google Drive." }, 500)
  }
}
