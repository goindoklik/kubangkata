import { cp, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'node_modules/@ffmpeg/core/dist/umd')
const target = path.join(root, 'public/ffmpeg')

await mkdir(target, { recursive: true })
for (const file of ['ffmpeg-core.js', 'ffmpeg-core.wasm', 'ffmpeg-core.worker.js']) {
  await cp(path.join(source, file), path.join(target, file))
}
console.log('FFmpeg core copied to public/ffmpeg')
