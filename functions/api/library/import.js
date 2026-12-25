import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"
import { getGoogleDriveAccess, findOrCreateDriveFolder, uploadDriveFile } from "../../_lib/google-drive.js"

const MAX_BYTES = 100 * 1024 * 1024
export async function onRequestPost({ request, env }) {
  try {
    const { user, error } = await requireAdmin(request, env)
    if (error) return error
    if (!env.PEXELS_API_KEY) return json({ error: "PEXELS_API_KEY belum diatur di Cloudflare Pages Secrets." }, 503)
    const item = await request.json()
    const sourceVideoId = String(item.source_video_id || "").slice(0, 40)
    const sourceUrl = String(item.source_url || "")
    const fileUrl = String(item.video_file_url || "")
    if (!sourceVideoId || !/^https:\/\/www\.pexels\.com\/video\//.test(sourceUrl)) return json({ error: "Sumber video Pexels tidak valid." }, 400)
    const existingResponse = await supabaseAdminFetch(env, "video_library?select=id,drive_file_id&id=not.is.null&source_video_id=eq." + encodeURIComponent(sourceVideoId))
    if (existingResponse.ok) {
      const existingRows = await existingResponse.json()
      if (existingRows.length) return json({ video_id: existingRows[0].id, already_saved: true })
    }
    let parsed
    try { parsed = new URL(fileUrl) } catch { return json({ error: "URL file video tidak valid." }, 400) }
    if (parsed.protocol !== "https:" || !["videos.pexels.com", "images.pexels.com"].includes(parsed.hostname)) return json({ error: "Host video bukan CDN Pexels." }, 400)
    const download = await fetch(parsed.toString(), { headers: { authorization: env.PEXELS_API_KEY } })
    if (!download.ok) throw new Error("Tidak dapat mengunduh video dari Pexels.")
    const declared = Number(download.headers.get("content-length") || 0)
    if (declared > MAX_BYTES) return json({ error: "Video sumber melebihi batas 100 MB." }, 413)
    const bytes = await download.arrayBuffer()
    if (bytes.byteLength > MAX_BYTES) return json({ error: "Video sumber melebihi batas 100 MB." }, 413)
    const file = new File([bytes], "pexels-" + sourceVideoId + ".mp4", { type: "video/mp4" })
    const { accessToken } = await getGoogleDriveAccess(env)
    const root = await findOrCreateDriveFolder("Kubang Kata Studio", null, accessToken)
    const folder = await findOrCreateDriveFolder("Video Latar", root, accessToken)
    const uploaded = await uploadDriveFile(file, "pexels-" + sourceVideoId + ".mp4", "video/mp4", folder, accessToken)
    const row = {
      title: String(item.title || ("Video Pexels " + sourceVideoId)).slice(0,180),
      description: "Video latar dari Pexels. Kreator: " + String(item.source_author || "Tidak diketahui"),
      category: String(item.category || "Lainnya").slice(0,60), tags: Array.isArray(item.tags) ? item.tags.slice(0,30) : [],
      duration_seconds: Number(item.duration_seconds) || null, width: Number(item.width) || null, height: Number(item.height) || null,
      orientation: Number(item.height) >= Number(item.width) ? "portrait" : "landscape",
      source: "pexels", source_video_id: sourceVideoId, source_url: sourceUrl,
      source_author: String(item.source_author || "").slice(0,120), source_author_url: String(item.source_author_url || ""),
      license_name: "Pexels License", drive_file_id: uploaded.id, drive_web_view_link: uploaded.webViewLink || "",
      thumbnail_url: String(item.thumbnail_url || ""), created_by: user.id
    }
    const saved = await supabaseAdminFetch(env, "video_library", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify(row) })
    if (!saved.ok) throw new Error("Video sudah tersimpan di Drive, tetapi metadata gagal disimpan: " + (await saved.text()).slice(0,300))
    return json({ video: (await saved.json())[0] }, 201)
  } catch (error) { return json({ error: error.message || "Impor video Pexels gagal." }, 500) }
}
