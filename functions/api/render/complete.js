import { json, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestPost({ request, env }) {
  try {
    if (!env.RENDER_SHARED_SECRET || request.headers.get("x-render-secret") !== env.RENDER_SHARED_SECRET) return json({ error: "Unauthorized runner." }, 401)
    const body = await request.json()
    if (!body.project_id || !body.file?.id || !body.file?.name) return json({ error: "Metadata hasil render tidak lengkap." }, 400)
    const completed = { drive_file_id: body.file.id, name: body.file.name, mime_type: body.file.mimeType || "video/mp4", size_bytes: Number(body.file.size || 0), web_view_link: body.file.webViewLink || "https://drive.google.com/file/d/" + body.file.id + "/view", completed_at: new Date().toISOString(), google_email: body.google_email || null }
    const response = await supabaseAdminFetch(env, "short_projects?id=eq." + encodeURIComponent(body.project_id), {
      method: "PATCH", headers: { prefer: "return=minimal" },
      body: JSON.stringify({ completed_asset: completed, status: "completed", render_job: { status: "completed", progress: 100, message: "Short berhasil dirender dan disimpan ke Google Drive.", finished_at: new Date().toISOString() }, updated_at: new Date().toISOString() })
    })
    if (!response.ok) throw new Error("Video terunggah ke Drive, tetapi status proyek gagal diperbarui.")
    return json({ success: true })
  } catch (error) {
    return json({ error: error.message || "Gagal menyimpan status hasil render." }, 500)
  }
}
