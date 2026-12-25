import { json, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestPost({ request, env }) {
  try {
    if (!env.RENDER_SHARED_SECRET || request.headers.get("x-render-secret") !== env.RENDER_SHARED_SECRET) return json({ error: "Unauthorized runner." }, 401)
    const body = await request.json()
    if (!body.project_id) return json({ error: "ID proyek wajib ada." }, 400)
    const allowed = ["queued", "running", "uploading", "failed"]
    if (!allowed.includes(body.status)) return json({ error: "Status tidak valid." }, 400)
    const job = { status: body.status, progress: Math.max(0, Math.min(99, Number(body.progress || 0))), message: String(body.message || "").slice(0, 300), updated_at: new Date().toISOString() }
    const response = await supabaseAdminFetch(env, "short_projects?id=eq." + encodeURIComponent(body.project_id), { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify({ render_job: job, updated_at: new Date().toISOString() }) })
    if (!response.ok) throw new Error("Gagal memperbarui status render.")
    return json({ success: true })
  } catch (error) {
    return json({ error: error.message || "Gagal memperbarui status." }, 500)
  }
}
