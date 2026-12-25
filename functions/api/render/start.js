import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestPost({ request, env }) {
  try {
    const { user, error } = await requireAdmin(request, env)
    if (error) return error
    if (!env.GITHUB_ACTIONS_TOKEN) throw new Error("Secret GITHUB_ACTIONS_TOKEN belum dipasang di Cloudflare Pages.")
    if (!env.RENDER_SHARED_SECRET) throw new Error("Secret RENDER_SHARED_SECRET belum dipasang di Cloudflare Pages.")
    const body = await request.json()
    const projectId = String(body.project_id || "")
    if (!projectId) return json({ error: "ID proyek wajib ada." }, 400)

    const projectResponse = await supabaseAdminFetch(env, "short_projects?select=id,title,production_assets&id=eq." + encodeURIComponent(projectId) + "&user_id=eq." + encodeURIComponent(user.id))
    if (!projectResponse.ok) throw new Error("Tidak dapat membaca proyek.")
    const rows = await projectResponse.json()
    if (!rows.length) return json({ error: "Proyek tidak ditemukan atau bukan milik akun ini." }, 404)
    const assets = rows[0].production_assets || {}
    const sceneAssets = Object.values(assets.scenes || {})
    if (!sceneAssets.length || sceneAssets.some(asset => !asset?.path) || !assets.music?.path) {
      return json({ error: "Lengkapi semua video adegan dan musik sebelum render." }, 400)
    }

    await supabaseAdminFetch(env, "short_projects?id=eq." + encodeURIComponent(projectId), {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ render_job: { status: "queued", progress: 0, message: "Menunggu runner GitHub Actions…", requested_at: new Date().toISOString() }, updated_at: new Date().toISOString() })
    })

    const dispatch = await fetch("https://api.github.com/repos/goindoklik/kubangkata/actions/workflows/render-short.yml/dispatches", {
      method: "POST",
      headers: { authorization: "Bearer " + env.GITHUB_ACTIONS_TOKEN, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "content-type": "application/json", "user-agent": "Kubang-Kata-Studio" },
      body: JSON.stringify({ ref: "main", inputs: { project_id: projectId } })
    })
    if (!dispatch.ok) {
      const detail = (await dispatch.text()).slice(0, 500)
      await supabaseAdminFetch(env, "short_projects?id=eq." + encodeURIComponent(projectId), { method: "PATCH", body: JSON.stringify({ render_job: { status: "failed", message: "GitHub menolak permintaan render: " + detail, finished_at: new Date().toISOString() } }) })
      throw new Error("Gagal memulai GitHub Actions (" + dispatch.status + "): " + detail)
    }
    return json({ success: true, message: "Render server berhasil dimasukkan ke antrean GitHub Actions." }, 202)
  } catch (error) {
    return json({ error: error.message || "Tidak dapat memulai render server." }, 500)
  }
}
