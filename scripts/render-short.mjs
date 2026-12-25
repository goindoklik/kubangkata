import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import { spawn } from "node:child_process"

const base = process.env.RENDER_BASE_URL
const secret = process.env.RENDER_SHARED_SECRET
const projectId = process.env.PROJECT_ID
if (!base || !secret || !projectId) throw new Error("RENDER_BASE_URL, RENDER_SHARED_SECRET, dan PROJECT_ID wajib diisi.")
const headers = { "x-render-secret": secret, "content-type": "application/json" }

async function callback(status, progress, message) {
  await fetch(base + "/api/render/update", { method: "POST", headers, body: JSON.stringify({ project_id: projectId, status, progress, message }) })
}
async function fail(message) {
  try { await callback("failed", 0, message) } catch {}
}
async function driveFetch(url, token, options = {}) {
  const response = await fetch(url, { ...options, headers: { authorization: "Bearer " + token, ...(options.headers || {}) } })
  if (!response.ok) throw new Error("Google Drive API " + response.status + ": " + (await response.text()).slice(0, 400))
  return response
}
async function findOrCreateFolder(name, parentId, token) {
  const query = ["name='" + name.replace(/'/g, "\\'") + "'", "mimeType='application/vnd.google-apps.folder'", "trashed=false"]
  if (parentId) query.push("'" + parentId + "' in parents")
  const url = new URL("https://www.googleapis.com/drive/v3/files")
  url.search = new URLSearchParams({ q: query.join(" and "), fields: "files(id,name)", pageSize: "100" }).toString()
  const found = await (await driveFetch(url, token)).json()
  if (found.files?.length) return found.files[0].id
  return (await (await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id", token, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", ...(parentId ? { parents: [parentId] } : {}) })
  })).json()).id
}
function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" })
    child.on("error", reject)
    child.on("close", code => code === 0 ? resolve() : reject(new Error(command + " berhenti dengan kode " + code)))
  })
}
function wrapText(value, max = 24) {
  const words = String(value || "").trim().split(/\s+/)
  const lines = []
  let line = ""
  for (const word of words) {
    if (line && (line + " " + word).length > max) { lines.push(line); line = word }
    else line = line ? line + " " + word : word
  }
  if (line) lines.push(line)
  return lines.join("\n")
}

try {
  const manifestResponse = await fetch(base + "/api/render/manifest?project_id=" + encodeURIComponent(projectId), { headers: { "x-render-secret": secret } })
  const manifest = await manifestResponse.json()
  if (!manifestResponse.ok) throw new Error(manifest.error || "Manifest render tidak tersedia.")
  const { project, music_url: musicUrl, drive_access_token: driveToken, google_email: googleEmail } = manifest
  const duration = Number(project.duration_seconds)
  const scenes = project.scenes || []
  if (!scenes.length || !Number.isFinite(duration) || duration <= 0) throw new Error("Storyboard atau durasi proyek tidak valid.")
  const temp = await mkdir(path.join(os.tmpdir(), "kubang-render-" + projectId), { recursive: true }).then(() => path.join(os.tmpdir(), "kubang-render-" + projectId))
  const inputFiles = []
  for (let i = 0; i < scenes.length; i++) {
    await callback("running", 12 + Math.round((i / scenes.length) * 18), "Mengunduh video adegan " + (i + 1) + " dari " + scenes.length + "…")
    const response = scenes[i].drive_file_id
      ? await driveFetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(scenes[i].drive_file_id) + "?alt=media", driveToken)
      : await fetch(scenes[i].url)
    if (!response.ok) throw new Error("Gagal mengunduh video adegan " + (i + 1) + ".")
    const file = path.join(temp, "scene-" + (i + 1) + ".mp4")
    await writeFile(file, new Uint8Array(await response.arrayBuffer()))
    inputFiles.push(file)
  }
  await callback("running", 32, "Mengunduh musik latar…")
  const musicResponse = await fetch(musicUrl)
  if (!musicResponse.ok) throw new Error("Gagal mengunduh musik latar.")
  const musicFile = path.join(temp, "music-audio")
  await writeFile(musicFile, new Uint8Array(await musicResponse.arrayBuffer()))

  const segment = duration / scenes.length
  const args = ["-y"]
  for (const file of inputFiles) args.push("-stream_loop", "-1", "-i", file)
  const musicIndex = inputFiles.length
  args.push("-stream_loop", "-1", "-i", musicFile)
  const graph = []
  for (let i = 0; i < scenes.length; i++) {
    const textFile = path.join(temp, "text-" + (i + 1) + ".txt")
    await writeFile(textFile, wrapText(scenes[i].text), "utf8")
    const escapedTextPath = textFile.replace(/\\/g, "/").replace(/:/g, "\\:")
    graph.push("[" + i + ":v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,trim=duration=" + segment.toFixed(3) + ",setpts=PTS-STARTPTS,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:textfile='" + escapedTextPath + "':fontcolor=white:fontsize=66:line_spacing=18:borderw=3:bordercolor=black@0.85:box=1:boxcolor=black@0.28:boxborderw=28:x=(w-text_w)/2:y=(h-text_h)/2[v" + i + "]")
  }
  graph.push(scenes.map((_, i) => "[v" + i + "]").join("") + "concat=n=" + scenes.length + ":v=1:a=0[vout]")
  graph.push("[" + musicIndex + ":a]atrim=duration=" + duration + ",asetpts=PTS-STARTPTS,volume=0.82[aout]")
  const output = path.join(temp, "kubang-kata-short.mp4")
  args.push("-filter_complex", graph.join(";"), "-map", "[vout]", "-map", "[aout]", "-t", String(duration), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output)
  await callback("running", 45, "FFmpeg sedang menyusun video, teks per adegan, dan musik…")
  await run("ffmpeg", args)
  await callback("uploading", 88, "Render selesai. Mengunggah MP4 ke Google Drive…")

  const rootId = await findOrCreateFolder("Kubang Kata Studio", null, driveToken)
  const outputFolderId = await findOrCreateFolder("Hasil MP4", rootId, driveToken)
  const safeTitle = String(project.title || "Kubang Kata Short").replace(/[^a-z0-9_-]+/gi, "").trim().replace(/\s+/g, "-").slice(0, 80) || "kubang-kata-short"
  const fileName = safeTitle + "-" + new Date().toISOString().replace(/[:.]/g, "-") + ".mp4"
  const bytes = await readFile(output)
  const session = await driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink", driveToken, {
    method: "POST", headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(bytes.length) },
    body: JSON.stringify({ name: fileName, mimeType: "video/mp4", parents: [outputFolderId] })
  })
  const uploadUrl = session.headers.get("location")
  if (!uploadUrl) throw new Error("Google Drive tidak memberikan alamat upload.")
  const uploaded = await (await driveFetch(uploadUrl, driveToken, { method: "PUT", headers: { "content-type": "video/mp4" }, body: bytes })).json()
  const completeResponse = await fetch(base + "/api/render/complete", {
    method: "POST", headers, body: JSON.stringify({ project_id: projectId, file: uploaded, google_email: googleEmail })
  })
  const completeData = await completeResponse.json()
  if (!completeResponse.ok) throw new Error(completeData.error || "Gagal menandai Short sebagai selesai.")
  console.log("Render completed:", uploaded.name, uploaded.id)
} catch (error) {
  const message = error?.message || String(error)
  console.error(message)
  await fail(message)
  process.exitCode = 1
}
