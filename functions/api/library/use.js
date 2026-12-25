import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestPost({ request, env }) {
  try {
    const { error } = await requireAdmin(request, env)
    if (error) return error
    const body = await request.json()
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(String))].slice(0, 20)
    for (const id of ids) {
      const read = await supabaseAdminFetch(env, "video_library?select=id,used_count&id=eq." + encodeURIComponent(id))
      if (!read.ok) continue
      const rows = await read.json()
      if (!rows.length) continue
      await supabaseAdminFetch(env, "video_library?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        body: JSON.stringify({ used_count: (Number(rows[0].used_count) || 0) + 1, last_used_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      })
    }
    return json({ updated: ids.length })
  } catch (error) { return json({ error: error.message || "Gagal memperbarui riwayat penggunaan." }, 500) }
}
