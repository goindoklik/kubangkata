const STOP = new Set(["yang","dan","atau","dengan","untuk","dari","dalam","pada","karena","tidak","bukan","satu","ini","itu","the","and","with","from","this","that","scene","video","visual","tampilkan","perlihatkan"])
function words(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(word => word.length > 3 && !STOP.has(word))
}
export function matchLibraryVideos(scenes, videos) {
  const used = new Set()
  const matches = {}
  for (const scene of scenes || []) {
    const wanted = new Set(words((scene.screenText || "") + " " + (scene.visual || "")))
    const ranked = (videos || []).filter(video => !used.has(video.id)).map(video => {
      const corpus = new Set(words([video.title, video.description, video.category, ...(video.tags || [])].join(" ")))
      const overlap = [...wanted].filter(word => corpus.has(word)).length
      const reusePenalty = Math.min(Number(video.used_count) || 0, 20) * 0.03
      return { video, score: overlap - reusePenalty }
    }).sort((a, b) => b.score - a.score)
    const best = ranked[0]
    if (best && best.score > 0) {
      used.add(best.video.id)
      matches[scene.id] = {
        library_id: best.video.id,
        drive_file_id: best.video.drive_file_id,
        name: best.video.title,
        thumbnail_url: best.video.thumbnail_url || "",
        source: "library",
        url: "drive:" + best.video.drive_file_id
      }
    }
  }
  return matches
}
