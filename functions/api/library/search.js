import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestGet({ request, env }) {
  try {
    const { error } = await requireAdmin(request, env)
    if (error) return error
    if (!env.PEXELS_API_KEY) return json({ error: "PEXELS_API_KEY belum diatur di Cloudflare Pages Secrets." }, 503)
    const url = new URL(request.url)
    const query = (url.searchParams.get("q") || "").trim().slice(0, 120)
    if (!query) return json({ error: "Masukkan tema video yang ingin dicari." }, 400)
    const search = new URL("https://api.pexels.com/v1/videos/search")
    search.search = new URLSearchParams({ query, orientation: "portrait", size: "medium", locale: "id-ID", per_page: "18" }).toString()
    const response = await fetch(search, { headers: { authorization: env.PEXELS_API_KEY } })
    const data = await response.json()
    if (!response.ok) return json({ error: "Pencarian Pexels gagal: " + (data.error || response.status) }, response.status)
    const sourceIds = (data.videos || []).map(video => String(video.id))
    const existingResponse = sourceIds.length ? await supabaseAdminFetch(env, "video_library?select=source_video_id&source_video_id=in.(" + sourceIds.join(",") + ")") : null
    const existing = new Set(existingResponse?.ok ? (await existingResponse.json()).map(row => row.source_video_id) : [])
    const videos = (data.videos || []).filter(video => !existing.has(String(video.id))).map(video => {
      const files = (video.video_files || []).filter(file => file.file_type === "video/mp4")
      const selected = files.sort((a,b) => {
        const ap = a.height >= a.width ? 0 : 1, bp = b.height >= b.width ? 0 : 1
        return ap - bp || Math.abs((a.height || 0) - 1920) - Math.abs((b.height || 0) - 1920)
      })[0]
      return {
        source_video_id: String(video.id), source_url: video.url, source_author: video.user?.name || "",
        source_author_url: video.user?.url || "", thumbnail_url: video.image || "",
        duration_seconds: video.duration || null, width: selected?.width || video.width || null,
        height: selected?.height || video.height || null, video_file_url: selected?.link || null,
        title: "Video Pexels " + video.id
      }
    }).filter(video => video.video_file_url)
    return json({ videos, total_results: data.total_results || videos.length, attribution: "Video disediakan oleh Pexels" })
  } catch (error) { return json({ error: error.message || "Pencarian video gagal." }, 500) }
}
