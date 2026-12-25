import { supabaseAdminFetch, decryptToken } from "./google.js"

const FOLDER_MIME = "application/vnd.google-apps.folder"

export async function getGoogleDriveAccess(env) {
  const response = await supabaseAdminFetch(env, "google_drive_connections?select=google_email,encrypted_refresh_token,token_iv&id=eq.primary")
  if (!response.ok) throw new Error("Tidak dapat membaca koneksi Google Drive.")
  const rows = await response.json()
  if (!rows.length) throw new Error("Google Drive belum terhubung.")
  const refreshToken = await decryptToken(rows[0].encrypted_refresh_token, rows[0].token_iv, env.GOOGLE_TOKEN_ENCRYPTION_KEY)
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" })
  })
  const token = await tokenResponse.json()
  if (!tokenResponse.ok || !token.access_token) throw new Error("Gagal memperbarui token Google Drive.")
  return { accessToken: token.access_token, email: rows[0].google_email }
}

export async function driveRequest(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { authorization: "Bearer " + token, ...(options.headers || {}) } })
  if (!response.ok) throw new Error("Google Drive API: " + (await response.text()).slice(0, 500))
  return response
}

export async function findOrCreateDriveFolder(name, parentId, token) {
  const q = ["name='" + name.replace(/'/g, "\\'") + "'", "mimeType='" + FOLDER_MIME + "'", "trashed=false"]
  if (parentId) q.push("'" + parentId + "' in parents")
  const url = new URL("https://www.googleapis.com/drive/v3/files")
  url.search = new URLSearchParams({ q: q.join(" and "), fields: "files(id,name)", pageSize: "100" }).toString()
  const found = await (await driveRequest(url, token)).json()
  if (found.files?.length) return found.files[0].id
  const created = await (await driveRequest("https://www.googleapis.com/drive/v3/files?fields=id,name", token, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) })
  })).json()
  return created.id
}

export async function uploadDriveFile(file, fileName, mimeType, parentId, token) {
  const metadata = { name: fileName, mimeType, parents: [parentId] }
  const session = await driveRequest("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink,thumbnailLink", token, {
    method: "POST",
    headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-type": mimeType, "x-upload-content-length": String(file.size) },
    body: JSON.stringify(metadata)
  })
  const location = session.headers.get("location")
  if (!location) throw new Error("Google Drive tidak memberikan alamat upload.")
  return (await driveRequest(location, token, { method: "PUT", headers: { "content-type": mimeType }, body: file })).json()
}
