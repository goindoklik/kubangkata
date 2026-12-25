import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"
import { getGoogleDriveAccess, findOrCreateDriveFolder, uploadDriveFile } from "../../_lib/google-drive.js"

const MAX_BYTES = 100 * 1024 * 1024
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"])

export async function onRequestGet({ request, env }) {
  try {
    const { error } = await requireAdmin(request, env)
    if (error) return error
    const url = new URL(request.url)
    const q = (url.searchParams.get("q") || "").trim().slice(0, 120)
    const category = (url.searchParams.get("category") || "").trim()
    const params = new URLSearchParams({ select: "*", order: "created_at.desc", limit: "1000" })
    if (category) params.set("category", "eq." + category)
    if (q) params.set("or", "(title.ilike.*" + q.replace(/[,*()]/g, " ") + "*,description.ilike.*" + q.replace(/[,*()]/g, " ") + "*)")
    const response = await supabaseAdminFetch(env, "video_library?" + params.toString())
    if (!response.ok) throw new Error("Gagal membaca Koleksi Video.")
    return json({ videos: await response.json() })
  } catch (error) { return json({ error: error.message || "Gagal memuat koleksi." }, 500) }
}

export async function onRequestPost({ request, env }) {
  try {
    const { user, error } = await requireAdmin(request, env)
    if (error) return error
    const form = await request.formData()
    const file = form.get("file")
    if (!(file instanceof File) || !file.size) return json({ error: "Pilih file video terlebih dahulu." }, 400)
    if (!VIDEO_TYPES.has(file.type)) return json({ error: "Format video harus MP4, WebM, atau MOV." }, 400)
    if (file.size > MAX_BYTES) return json({ error: "Ukuran video maksimal 100 MB." }, 413)
    const title = String(form.get("title") || file.name).slice(0, 180)
    const description = String(form.get("description") || "").slice(0, 1000)
    const category = String(form.get("category") || "Lainnya").slice(0, 60)
    const tags = String(form.get("tags") || "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 30)
    const { accessToken } = await getGoogleDriveAccess(env)
    const root = await findOrCreateDriveFolder("Kubang Kata Studio", null, accessToken)
    const folder = await findOrCreateDriveFolder("Video Latar", root, accessToken)
    const safeName = file.name.replace(/[^a-z0-9._ -]/gi, "").slice(0, 100) || "video-latar"
    const uploaded = await uploadDriveFile(file, Date.now() + "-" + safeName, file.type, folder, accessToken)
    const row = {
      title, description, category, tags, duration_seconds: Number(form.get("duration_seconds")) || null,
      width: Number(form.get("width")) || null, height: Number(form.get("height")) || null,
      orientation: Number(form.get("height")) >= Number(form.get("width")) ? "portrait" : "landscape",
      source: "upload", license_name: "Diupload sendiri", drive_file_id: uploaded.id,
      drive_web_view_link: uploaded.webViewLink || "", thumbnail_url: uploaded.thumbnailLink || "",
      created_by: user.id
    }
    const saved = await supabaseAdminFetch(env, "video_library", {
      method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify(row)
    })
    if (!saved.ok) throw new Error("Video sudah tersimpan di Drive, tetapi metadata gagal disimpan: " + (await saved.text()).slice(0, 300))
    return json({ video: (await saved.json())[0] }, 201)
  } catch (error) { return json({ error: error.message || "Upload video gagal." }, 500) }
}
