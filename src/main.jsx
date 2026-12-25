import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import {
  Aperture, ArrowDownToLine, ArrowLeft, ArrowRight, AudioLines, Check, CheckCircle2,
  Clapperboard, Clock3, Copy, Film, FolderOpen, Layers3, LoaderCircle, LogOut,
  Menu, MessageSquareQuote, Plus, Save, Settings2, Sparkles, WandSparkles, X, Search,
  Upload, Video, Music2, Trash2, FileAudio, FileVideo
} from 'lucide-react'
import './style.css'
import { matchLibraryVideos } from './libraryMatch.js'

const FLOW_MODEL_SUFFIX = 'Model: Omni 1.2 Flash. Resolusi: 360p. Durasi: 10 detik.'
const ensureFlowModel = prompt => {
  const clean = String(prompt || '').replace(/\s*Model:\s*Omni\s*1\.2\s*Flash\.?\s*Resolusi:\s*360p\.?(?:\s*Durasi:\s*10\s*detik\.?)?/ig, '').trim()
  return clean ? clean + ' ' + FLOW_MODEL_SUFFIX : FLOW_MODEL_SUFFIX
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null

const sceneSeeds = [
  { id: 's1', time: '00–03 dtk', label: 'HOOK', purpose: 'Hentikan scroll', shot: 'Extreme close-up dengan detail emosional yang langsung memancing rasa ingin tahu.', movement: 'Slow push-in, gerakan kamera halus, kontras sinematik.', },
  { id: 's2', time: '03–09 dtk', label: 'AWAL CERITA', purpose: 'Bangun situasi', shot: 'Adegan kehidupan sehari-hari yang memperlihatkan konflik atau keadaan dalam kutipan.', movement: 'Tracking shot perlahan, depth of field dangkal.', },
  { id: 's3', time: '09–17 dtk', label: 'TITIK BALIK', purpose: 'Sampaikan makna', shot: 'Perubahan suasana atau tindakan simbolis yang menggambarkan inti pesan.', movement: 'Pergerakan kamera meningkat perlahan, cahaya mulai berubah.', },
  { id: 's4', time: '17–25 dtk', label: 'PUNCHLINE', purpose: 'Tinggalkan kesan', shot: 'Visual penutup yang kuat, sederhana, dan mudah diingat; sisakan ruang untuk teks.', movement: 'Wide cinematic reveal lalu berhenti pada komposisi yang bisa di-loop.', },
]

function buildStoryboard(quote, category = 'Renungan', duration = 25) {
  // Google Flow clips are 10 seconds each: use the minimum whole clips needed.
  const sceneCount = Math.max(1, Math.ceil(Number(duration) / 10))
  const shotIndexes = Array.from({ length: sceneCount }, (_, i) => Math.round(i * 3 / Math.max(1, sceneCount - 1)))
  const activeSeeds = shotIndexes.map(index => sceneSeeds[index])
  const clean = quote.trim().replace(/\s+/g, ' ')
  const words = clean.split(' ')
  const cut = Math.max(3, Math.ceil(words.length * 0.36))
  const hook = words.slice(0, cut).join(' ')
  const payoff = words.slice(cut).join(' ') || clean
  const themes = [
    { test: /mimpi|impian|cita.?cita|harapan|masa depan|sukses|berhasil/i, name: 'perjuangan mengejar impian', moods: ['penuh harapan dan tekad','berat namun realistis','mulai optimistis','hangat dan membekas'], shots: [
      'Close-up buku catatan berisi target hidup di samping alarm pagi; tangan membuka halaman dan berhenti pada satu tujuan.',
      'Seseorang bersiap berangkat saat suasana masih gelap, melewati jalan panjang menuju tempat kerja atau belajar; tunjukkan usaha nyata.',
      'Perlihatkan kemajuan kecil setelah perjuangan: langkah menaiki tangga, checklist target yang mulai terisi, atau pintu tempat belajar yang terbuka.',
      'Sosok berdiri di tempat tinggi memandang matahari terbit setelah perjalanan panjang; kemenangan sederhana, bukan kemewahan.'
    ]},
    { test: /kerja|pekerjaan|usaha|uang|kaya|miskin|dompet|rezeki|gaji|bisnis|belanja/i, name: 'kerja keras dan realitas ekonomi', moods: ['jujur dan membumi','melelahkan tetapi nyata','cerah dan penuh akal','hangat dengan sentuhan humor'], shots: [
      'Close-up dompet, uang receh, dan daftar kebutuhan di atas meja; suasana rumah sederhana yang terasa nyata.',
      'Seseorang bekerja tekun di tempat kerja atau usaha kecil, tangan sibuk menyelesaikan tugas; hindari kantor mewah yang tidak relevan.',
      'Perlihatkan keputusan cerdas mengatur uang: mencatat pengeluaran, menyisihkan tabungan kecil, atau memperbaiki barang.',
      'Tokoh menutup buku catatan keuangan dengan senyum lega; akhir realistis dan sedikit jenaka, bukan mendadak kaya.'
    ]},
    { test: /cinta|sayang|rindu|hubungan|pasangan|hati|percaya|setia|patah hati/i, name: 'hubungan dan perasaan', moods: ['intim dan lembut','sendu dan manusiawi','jujur dan reflektif','tenang dan emosional'], shots: [
      'Dua gelas di meja dengan satu kursi kosong atau pesan belum terkirim di ponsel; gambarkan perasaan tanpa teks terbaca.',
      'Dua orang berada dalam satu ruang tetapi saling diam, dipisahkan jarak dan suasana; ekspresi natural.',
      'Satu tokoh memilih meletakkan ponsel dan melangkah keluar menuju cahaya pagi; simbol batas diri dan keputusan sehat.',
      'Siluet seseorang berjalan tenang di tepi jalan saat senja; akhir memberi rasa lega dan penerimaan.'
    ]},
    { test: /jatuh|gagal|menyerah|bangkit|terpuruk|kalah|rintangan|masalah|sulit|berjuang/i, name: 'menghadapi kegagalan dan bangkit', moods: ['suram dan reflektif','berat dan realistis','mulai kuat dan penuh harapan','tegar dan melegakan'], shots: [
      'Sebuah benda jatuh di lantai atau sepatu berhenti di tengah jalan basah; gambarkan kegagalan melalui simbol yang kuat.',
      'Tokoh duduk sendiri setelah mengalami kemunduran, menarik napas dan menatap kembali hal yang harus diselesaikan.',
      'Tangan kembali merapikan barang yang berantakan atau kaki mulai melangkah menaiki jalan menanjak; perubahan terlihat melalui tindakan.',
      'Tokoh melanjutkan perjalanan melewati jalan yang mulai terang; tunjukkan keteguhan, bukan kemenangan instan.'
    ]},
    { test: /waktu|umur|usia|tua|muda|kesempatan|terlambat|hari|detik|masa lalu/i, name: 'waktu dan kesempatan', moods: ['hening dan kontemplatif','reflektif','mendesak namun optimistis','damai dan bijaksana'], shots: [
      'Jam dinding bergerak di ruangan sunyi, cahaya pagi perlahan masuk melalui jendela.',
      'Kalender meja, rutinitas harian, dan seseorang yang menunda pekerjaan; suasana memperlihatkan waktu yang terus berjalan.',
      'Tokoh akhirnya mulai mengerjakan hal penting: membuka buku, memakai sepatu, atau menyalakan lampu ruang kerja.',
      'Cahaya sore jatuh pada jalan yang terus memanjang; penutup mengingatkan bahwa kesempatan perlu digunakan.'
    ]},
    { test: /sabar|ikhlas|syukur|bersyukur|tenang|ikhtiar|doa|takdir|rezeki/i, name: 'kesabaran dan rasa syukur', moods: ['hening dan teduh','penuh ujian tetapi lembut','hangat dan menerima','damai dan menenangkan'], shots: [
      'Tetes hujan di daun atau jendela rumah sederhana; suasana hening untuk merenung.',
      'Tokoh menunggu dalam keseharian dengan tenang, misalnya di halte saat hujan reda; tanpa ekspresi berlebihan.',
      'Cahaya matahari menembus awan dan menyinari benda sederhana yang selama ini terabaikan.',
      'Secangkir teh hangat di dekat jendela saat pagi; penutup sederhana yang terasa cukup dan damai.'
    ]},
    { test: /belajar|ilmu|pengalaman|bijak|nasihat|pilihan|keputusan|hidup|kehidupan/i, name: 'pelajaran kehidupan', moods: ['reflektif dan misterius','realistis dan penuh pertimbangan','jernih dan membuka wawasan','kuat dan membekas'], shots: [
      'Close-up sebuah persimpangan jalan dengan dua arah berbeda; visual mengundang rasa ingin tahu tentang pilihan hidup.',
      'Tokoh menghadapi dilema sederhana dalam keseharian, berhenti sejenak sebelum mengambil keputusan.',
      'Tokoh memilih satu jalan dan mulai bergerak; cahaya serta komposisi memperjelas perubahan keputusan.',
      'Wide shot perjalanan yang terus berlanjut dengan suasana tenang; akhir menyisakan makna.'
    ]}
  ]
  const matched = themes.find(theme => theme.test.test(clean))
  const theme = matched || {
    name: 'makna utama kutipan',
    moods: ['penasaran dan reflektif','realistis dan dekat dengan keseharian','dramatis namun masuk akal','tenang dan membekas'],
    shots: [
      'Buka dengan objek atau situasi keseharian yang paling dekat dengan gagasan kutipan: "' + clean + '". Gunakan simbol visual yang relevan, bukan pemandangan acak.',
      'Tampilkan situasi nyata yang menggambarkan persoalan dalam kutipan "' + clean + '"; pilih satu tindakan yang mudah dikenali penonton.',
      'Perlihatkan perubahan atau konsekuensi dari persoalan tersebut melalui tindakan visual yang logis dan spesifik.',
      'Tutup dengan satu gambar simbolis yang merangkum pesan "' + clean + '" dan meninggalkan kesan emosional.'
    ]
  }
  const middle = words.slice(cut, Math.ceil(words.length * .68)).join(' ')
  const late = words.slice(Math.ceil(words.length * .68)).join(' ')
  const textBeats = sceneCount === 2
    ? [hook, payoff]
    : sceneCount === 3
      ? [hook, middle, late || payoff]
      : [hook, middle, late, payoff]
  return {
    hook: hook.endsWith('…') ? hook : hook + '…',
    closing: payoff,
    scenes: activeSeeds.map((seed, i) => {
      const shotIndex = shotIndexes[i]
      const beatSeconds = Number(duration) / sceneCount
      return {
      ...seed,
      time: String(Math.round(i * beatSeconds)).padStart(2,'0') + '–' + String(Math.round((i + 1) * beatSeconds)).padStart(2,'0') + ' dtk',
      screenText: (textBeats[i] || (i === 3 ? clean : '')).trim(),
      visual: theme.shots[shotIndex],
      prompt: 'Create a vertical 9:16 cinematic live-action background video for an Indonesian wisdom quote about ' + theme.name + '. Scene ' + (i + 1) + ' of ' + sceneCount + '. Visual action: ' + theme.shots[shotIndex] + ' Mood: ' + theme.moods[shotIndex] + '. The image must directly illustrate this part of the quote: "' + (textBeats[i] || clean) + '". Indonesian everyday-life atmosphere, believable details, natural behavior, premium film lighting, realistic textures, subtle film grain, shallow depth of field. ' + seed.movement + ' No text, no subtitles, no letters, no logos, no watermark. Keep visual continuity with the other scenes. ' + FLOW_MODEL_SUFFIX,
      }
    }),
    musicPrompt: 'Original instrumental background for an Indonesian wisdom quote about: ' + clean + '. Mood: ' + theme.moods[1] + '. Build a subtle emotional rise from restrained piano or warm ambient texture into a memorable but understated climax near the final line. No vocals, no lyrics, no recognizable melody, clean mix, 25 seconds, seamless gentle ending.',
    category,
  }
}
function downloadJSON(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kubang-kata-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function AuthGate({ recovery = false }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState(recovery ? 'recovery' : 'login')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    let result
    if (mode === 'login') {
      result = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    } else if (mode === 'signup') {
      result = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
    } else if (mode === 'recovery') {
      result = await supabase.auth.updateUser({ password })
    } else {
      result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
    }
    setBusy(false)
    if (result.error) setError(result.error.message)
    else if (mode === 'signup') setNotice('Pendaftaran berhasil. Periksa email untuk konfirmasi akun sebelum masuk.')
    else if (mode === 'forgot') setNotice('Link untuk mengatur ulang password sudah dikirim ke email Anda.')
    else if (mode === 'recovery') {
      await supabase.auth.signOut()
      window.history.replaceState({}, document.title, window.location.pathname)
      setMode('login'); setPassword(''); setNotice('Password berhasil diperbarui. Silakan masuk dengan password baru.')
    }
  }

  if (!supabase) return <div className="setup-screen"><div className="brand-mark"><Aperture size={25}/></div><p className="eyebrow">KUBANG KATA / STUDIO</p><h1>Studio sedang disiapkan.</h1><p className="muted">Tambahkan <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> pada environment Cloudflare Pages atau file <code>.env.local</code>.</p><p className="muted small">Gunakan publishable/anon key. Jangan gunakan service_role key di browser.</p></div>

  const heading = mode === 'signup' ? 'Buat akun studio.' : mode === 'forgot' ? 'Atur ulang password.' : mode === 'recovery' ? 'Buat password baru.' : 'Selamat datang kembali.'
  const description = mode === 'signup' ? 'Daftarkan email dan password untuk mulai menggunakan studio.' : mode === 'forgot' ? 'Kami akan mengirim tautan untuk membuat password baru.' : mode === 'recovery' ? 'Masukkan password baru untuk akun Kubang Kata.' : 'Masuk menggunakan email dan password akun Anda.'
  return <div className="auth-screen"><div className="auth-card"><div className="brand-mark"><Aperture size={25}/></div><p className="eyebrow">KUBANG KATA / STUDIO</p><h1>{heading}<br/><em>Kata yang membekas.</em></h1><p className="muted">{description}</p>
    <form onSubmit={submit}>
      {mode !== 'recovery' && <><label>Email / Username</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" autoComplete="username" required disabled={mode==='forgot' && busy}/></>}
      {mode !== 'forgot' && <><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='recovery' ? 'Password baru (minimal 6 karakter)' : 'Masukkan password'} autoComplete={mode==='signup' || mode==='recovery' ? 'new-password' : 'current-password'} minLength={6} required/></>}
      <button className="primary full" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17}/> : <ArrowRight size={17}/>} {mode==='login'?'Masuk':mode==='signup'?'Buat akun':mode==='forgot'?'Kirim link reset':'Simpan password baru'}</button>
    </form>
    {notice && <div className="notice success"><CheckCircle2 size={18}/>{notice}</div>}
    {error && <p className="error">{error}</p>}
    {!recovery && <div className="auth-links">
      {mode==='login' && <><button type="button" className="text-btn" onClick={()=>{setMode('forgot');setError('');setNotice('')}}>Lupa password?</button><button type="button" className="text-btn" onClick={()=>{setMode('signup');setError('');setNotice('')}}>Buat akun baru</button></>}
      {(mode==='signup' || mode==='forgot') && <button type="button" className="text-btn" onClick={()=>{setMode('login');setError('');setNotice('')}}>Kembali ke halaman masuk</button>}
    </div>}
    <p className="small muted">Login aman menggunakan Supabase Auth.</p>
  </div></div>
}

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState([])
  const completedProjects = projects.filter(project => project.completed_asset?.drive_file_id)
  const [active, setActive] = useState(null)
  const [quote, setQuote] = useState('')
  const [category, setCategory] = useState('Renungan')
  const [duration, setDuration] = useState(25)
  const [story, setStory] = useState(null)
  const [title, setTitle] = useState('Proyek Shorts Baru')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const [page, setPage] = useState('studio')
  const [productionAssets, setProductionAssets] = useState({ scenes: {}, music: null })
  const [uploadingAsset, setUploadingAsset] = useState('')
  const [rendering, setRendering] = useState(false)
  const [renderProgress, setRenderProgress] = useState('')
  const [renderError, setRenderError] = useState('')
  const [previewScene, setPreviewScene] = useState(0)
  const [driveStatus, setDriveStatus] = useState({ loading: true, connected: false, email: null })
  const [driveBusy, setDriveBusy] = useState(false)
  const [driveMigrating, setDriveMigrating] = useState(false)
  const [libraryVideos, setLibraryVideos] = useState([])
  const [libraryQuery, setLibraryQuery] = useState('')
  const [libraryResults, setLibraryResults] = useState([])
  const [libraryBusy, setLibraryBusy] = useState(false)
  const [libraryTitle, setLibraryTitle] = useState('')
  const [libraryCategory, setLibraryCategory] = useState('Kehidupan')
  const [libraryTags, setLibraryTags] = useState('')

  useEffect(() => {
    if (!story?.scenes?.length) { setPreviewScene(0); return }
    setPreviewScene(0)
    const beatMs = Math.max(1000, (Number(duration) / story.scenes.length) * 1000)
    const timer = window.setInterval(() => setPreviewScene(current => (current + 1) % story.scenes.length), beatMs)
    return () => window.clearInterval(timer)
  }, [story, duration])

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(({data}) => { setSession(data.session); setLoading(false) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => listener.subscription.unsubscribe()
  }, [])

  async function loadProjects() {
    if (!session?.user) return
    const { data, error } = await supabase.from('short_projects').select('*').order('updated_at', { ascending: false })
    if (!error) setProjects(data || [])
  }
  useEffect(() => { if (session) loadProjects() }, [session])

  useEffect(() => {
    if (!session || session.user.app_metadata?.role !== 'admin') { setDriveStatus({ loading: false, connected: false, email: null }); return }
    fetch('/api/google/status', { headers: { authorization: 'Bearer ' + session.access_token } })
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Status Drive tidak tersedia')
        setDriveStatus({ loading: false, connected: !!data.connected, email: data.email || null })
      })
      .catch(() => setDriveStatus({ loading: false, connected: false, email: null }))
  }, [session])

  async function connectGoogleDrive() {
    setDriveBusy(true)
    try {
      const response = await fetch('/api/google/connect', { headers: { authorization: 'Bearer ' + session.access_token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Tidak dapat memulai koneksi Google Drive.')
      window.location.href = data.authorization_url
    } catch (error) {
      notify(error.message)
      setDriveBusy(false)
    }
  }

  async function migrateGoogleDriveAssets() {
    if (!window.confirm('Salin semua video dan musik lama dari Supabase Storage ke Google Drive? File lama di Supabase tidak akan dihapus.')) return
    setDriveMigrating(true)
    try {
      const response = await fetch('/api/google/migrate', { method: 'POST', headers: { authorization: 'Bearer ' + session.access_token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Migrasi aset gagal.')
      notify(data.message + ' Berhasil: ' + (data.migrated?.length || 0) + ', dilewati: ' + (data.skipped?.length || 0) + '.')
    } catch (error) {
      notify(error.message)
    } finally {
      setDriveMigrating(false)
    }
  }

  function notify(message) { setToast(message); window.setTimeout(() => setToast(''), 2600) }
  function startNew() {
    setActive(null); setQuote(''); setCategory('Renungan'); setDuration(25)
    setStory(null); setTitle('Proyek Shorts Baru'); setProductionAssets({ scenes: {}, music: null }); setPage('studio')
  }
  async function generate() {
    if (!quote.trim()) return
    const generated = buildStoryboard(quote, category, duration)
    setStory(generated)
    setTitle(quote.trim().split(/[.!?]/)[0].slice(0, 58) || 'Proyek Shorts Baru')
    try {
      const response = await fetch('/api/library', { headers: { authorization: 'Bearer ' + session.access_token } })
      if (!response.ok) return
      const data = await response.json()
      const matches = matchLibraryVideos(generated.scenes, data.videos || [])
      setLibraryVideos(data.videos || [])
      setProductionAssets(current => ({ ...current, scenes: matches }))
      const usedIds = Object.values(matches).map(asset => asset.library_id).filter(Boolean)
      if (usedIds.length) await fetch('/api/library/use', { method: 'POST', headers: { authorization: 'Bearer ' + session.access_token, 'content-type': 'application/json' }, body: JSON.stringify({ ids: usedIds }) })
      const count = Object.keys(matches).length
      if (count) notify(count + ' video latar dipilih otomatis dari Koleksi Video.')
      else if ((data.videos || []).length) notify('Belum ada video yang cocok. Lengkapi tag dan deskripsi koleksi.')
    } catch {}
  }
  function updateScene(index, key, value) {
    setStory(current => ({ ...current, scenes: current.scenes.map((scene, i) => i === index ? { ...scene, [key]: value } : scene) }))
  }
  async function saveProject() {
    if (!session?.user || !story) return
    setSaving(true)
    const payload = { user_id: session.user.id, title, quote, category, duration_seconds: duration, hook: story.hook, closing: story.closing, scenes: story.scenes.map(scene => ({ ...scene, prompt: ensureFlowModel(scene.prompt) })), music_prompt: story.musicPrompt, production_assets: { scenes: Object.fromEntries(Object.entries(productionAssets.scenes || {}).map(([k,v])=>[k,{path:v.path || null,name:v.name,drive_file_id:v.drive_file_id || null,thumbnail_url:v.thumbnail_url || null,source:v.source || null}])), music: productionAssets.music ? {path:productionAssets.music.path,name:productionAssets.music.name} : null }, status: 'draft', updated_at: new Date().toISOString() }
    const result = active
      ? await supabase.from('short_projects').update(payload).eq('id', active).select().single()
      : await supabase.from('short_projects').insert(payload).select().single()
    setSaving(false)
    if (result.error) return notify('Gagal menyimpan: ' + result.error.message)
    setActive(result.data.id); await loadProjects(); notify('Storyboard tersimpan.')
  }
  async function openProject(p) {
    setActive(p.id); setQuote(p.quote); setCategory(p.category); setDuration(p.duration_seconds); setTitle(p.title)
    setStory({ hook: p.hook, closing: p.closing, scenes: (p.scenes || []).map(scene => ({ ...scene, prompt: ensureFlowModel(scene.prompt) })), musicPrompt: p.music_prompt, category: p.category })
    const saved = p.production_assets || { scenes: {}, music: null }
    const hydrated = { scenes: {}, music: null }
    for (const [key, asset] of Object.entries(saved.scenes || {})) {
      if (asset.path) {
        const { data } = await supabase.storage.from('kubang-kata-assets').createSignedUrl(asset.path, 3600)
        hydrated.scenes[key] = { ...asset, url: data?.signedUrl || '' }
      } else if (asset.drive_file_id) hydrated.scenes[key] = { ...asset, url: 'drive:' + asset.drive_file_id }
    }
    if (saved.music?.path) {
      const { data } = await supabase.storage.from('kubang-kata-assets').createSignedUrl(saved.music.path, 3600)
      hydrated.music = { ...saved.music, url: data?.signedUrl || '' }
    }
    setProductionAssets(hydrated)
    setPage('studio')
  }

  async function uploadProductionAsset(file, kind, sceneId = '') {
    if (!active) return notify('Simpan proyek terlebih dahulu sebelum upload aset.')
    if (!file) return
    const isVideo = kind === 'scene'
    const allowed = isVideo ? ['video/mp4','video/webm','video/quicktime'] : ['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/aac','audio/ogg']
    if (!allowed.includes(file.type)) return notify(isVideo ? 'Format video harus MP4, WebM, atau MOV.' : 'Format musik harus MP3, M4A, WAV, AAC, atau OGG.')
    if (file.size > 100 * 1024 * 1024) return notify('Ukuran file maksimal 100 MB.')
    const key = isVideo ? sceneId : 'music'
    setUploadingAsset(key)
    const ext = file.name.split('.').pop()?.toLowerCase() || (isVideo ? 'mp4' : 'mp3')
    const path = `${session.user.id}/${active}/${isVideo ? sceneId : 'music'}-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('kubang-kata-assets').upload(path, file, { upsert: true, contentType: file.type })
    if (error) {
      setUploadingAsset('')
      return notify('Upload gagal: ' + error.message)
    }
    const { data: signed } = await supabase.storage.from('kubang-kata-assets').createSignedUrl(path, 3600)
    const asset = { path, name: file.name, url: signed?.signedUrl || '' }
    const next = isVideo
      ? { ...productionAssets, scenes: { ...productionAssets.scenes, [sceneId]: asset } }
      : { ...productionAssets, music: asset }
    setProductionAssets(next)
    const dbAssets = { scenes: Object.fromEntries(Object.entries(next.scenes).map(([k,v])=>[k,{path:v.path || null,name:v.name,drive_file_id:v.drive_file_id || null,thumbnail_url:v.thumbnail_url || null,source:v.source || null}])), music: next.music ? {path:next.music.path,name:next.music.name} : null }
    const { error: saveError } = await supabase.from('short_projects').update({ production_assets: dbAssets, updated_at: new Date().toISOString() }).eq('id', active)
    setUploadingAsset('')
    if (saveError) notify('Aset terunggah, tetapi metadata gagal disimpan: ' + saveError.message)
    else { await loadProjects(); notify(isVideo ? 'Video adegan berhasil diunggah.' : 'Musik latar berhasil diunggah.') }
  }

  async function removeProductionAsset(kind, sceneId = '') {
    const asset = kind === 'scene' ? productionAssets.scenes[sceneId] : productionAssets.music
    if (!asset) return
    if (asset.path) {
      const { error } = await supabase.storage.from('kubang-kata-assets').remove([asset.path])
      if (error) return notify('Gagal menghapus aset: ' + error.message)
    }
    const next = kind === 'scene'
      ? { ...productionAssets, scenes: Object.fromEntries(Object.entries(productionAssets.scenes).filter(([k])=>k !== sceneId)) }
      : { ...productionAssets, music: null }
    setProductionAssets(next)
    const dbAssets = { scenes: Object.fromEntries(Object.entries(next.scenes).map(([k,v])=>[k,{path:v.path || null,name:v.name,drive_file_id:v.drive_file_id || null,thumbnail_url:v.thumbnail_url || null,source:v.source || null}])), music: next.music ? {path:next.music.path,name:next.music.name} : null }
    const { error: saveError } = await supabase.from('short_projects').update({ production_assets: dbAssets }).eq('id', active)
    if (saveError) notify(saveError.message); else notify('Aset dihapus.')
  }
  async function renderShort() {
    setRenderError('')
    setRenderProgress('Menyimpan storyboard terbaru dari LIVE OVERVIEW…')
    if (!active || !story?.scenes?.length) return
    setRendering(true)
    try {
      // LIVE OVERVIEW is the source of truth: persist the exact scene text and order
      // currently shown in the editor before the server runner reads its manifest.
      const { error: syncError } = await supabase.from('short_projects').update({
        title, quote, category, duration_seconds: duration,
        hook: story.hook, closing: story.closing,
        scenes: story.scenes.map(scene => ({ ...scene, prompt: ensureFlowModel(scene.prompt) })),
        music_prompt: story.musicPrompt,
        production_assets: { scenes: Object.fromEntries(Object.entries(productionAssets.scenes || {}).map(([k,v])=>[k,{path:v.path || null,name:v.name,drive_file_id:v.drive_file_id || null,thumbnail_url:v.thumbnail_url || null,source:v.source || null}])), music: productionAssets.music ? {path:productionAssets.music.path,name:productionAssets.music.name} : null },
        updated_at: new Date().toISOString()
      }).eq('id', active)
      if (syncError) throw new Error('Gagal menyamakan LIVE OVERVIEW dengan data render: ' + syncError.message)
      const response = await fetch('/api/render/start', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + session.access_token, 'content-type': 'application/json' },
        body: JSON.stringify({ project_id: active })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Tidak dapat memulai render server.')
      setRenderProgress('Render masuk antrean GitHub Actions. Browser boleh ditutup; proses tetap berjalan di server.')
      notify('Render server dimulai. Hasil akan masuk ke menu Short Jadi.')
      for (let attempt = 0; attempt < 900; attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 3000))
        const { data: project, error } = await supabase.from('short_projects').select('render_job,completed_asset').eq('id', active).single()
        if (error) throw new Error('Tidak dapat membaca status render: ' + error.message)
        const job = project?.render_job || {}
        setRenderProgress(job.message || 'GitHub Actions sedang memproses video…')
        if (job.status === 'completed' || project?.completed_asset?.drive_file_id) {
          await loadProjects()
          setRenderProgress('')
          notify('Short berhasil dirender di server dan tersimpan di Google Drive.')
          return
        }
        if (job.status === 'failed') throw new Error(job.message || 'Render server gagal.')
      }
      throw new Error('Render masih berjalan lebih dari 45 menit. Periksa status GitHub Actions; proses server tidak dibatalkan.')
    } catch (error) {
      setRenderError(error.message || 'Render server gagal.')
      setRenderProgress('')
    } finally {
      setRendering(false)
    }
  }

  async function loadLibrary() {
    if (!session?.access_token) return
    setLibraryBusy(true)
    try {
      const response = await fetch('/api/library', { headers: { authorization: 'Bearer ' + session.access_token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Koleksi Video tidak dapat dimuat.')
      setLibraryVideos(data.videos || [])
    } catch (error) { notify(error.message) }
    finally { setLibraryBusy(false) }
  }
  async function searchLibrarySource() {
    if (!libraryQuery.trim()) return
    setLibraryBusy(true); setLibraryResults([])
    try {
      const response = await fetch('/api/library/search?q=' + encodeURIComponent(libraryQuery.trim()), { headers: { authorization: 'Bearer ' + session.access_token } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Pencarian video gagal.')
      setLibraryResults(data.videos || [])
      if (!data.videos?.length) { notify('Tidak ditemukan video vertikal yang cocok.'); return }
      // Automatically add three suitable vertical clips per search, enough for a typical three-scene Short.
      let imported = 0
      for (const video of data.videos.slice(0, 3)) {
        const importedResponse = await fetch('/api/library/import', {
          method: 'POST', headers: { authorization: 'Bearer ' + session.access_token, 'content-type': 'application/json' },
          body: JSON.stringify({ ...video, category: libraryCategory, tags: [...new Set([...libraryTags.split(',').map(x=>x.trim()).filter(Boolean), ...libraryQuery.toLowerCase().split(/\s+/)])] })
        })
        const importedData = await importedResponse.json()
        if (importedResponse.ok) imported++
        else if (importedData.error) notify(importedData.error)
      }
      await loadLibrary()
      if (imported) notify(imported + ' video baru otomatis masuk Koleksi Video.')
    } catch (error) { notify(error.message) }
    finally { setLibraryBusy(false) }
  }
  async function importLibraryVideo(video) {
    setLibraryBusy(true)
    try {
      const response = await fetch('/api/library/import', {
        method: 'POST', headers: { authorization: 'Bearer ' + session.access_token, 'content-type': 'application/json' },
        body: JSON.stringify({ ...video, category: libraryCategory, tags: libraryTags.split(',').map(x=>x.trim()).filter(Boolean) })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Video gagal dimasukkan ke koleksi.')
      setLibraryResults(items => items.filter(item => item.source_video_id !== video.source_video_id))
      await loadLibrary()
      notify('Video berhasil diunduh ke Google Drive dan masuk Koleksi Video.')
    } catch (error) { notify(error.message) }
    finally { setLibraryBusy(false) }
  }
  async function uploadLibraryVideo(file) {
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    form.append('title', libraryTitle.trim() || file.name)
    form.append('category', libraryCategory)
    form.append('tags', libraryTags)
    setLibraryBusy(true)
    try {
      const response = await fetch('/api/library', { method: 'POST', headers: { authorization: 'Bearer ' + session.access_token }, body: form })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Upload video gagal.')
      setLibraryTitle(''); await loadLibrary()
      notify('Video berhasil disimpan ke Google Drive dan Koleksi Video.')
    } catch (error) { notify(error.message) }
    finally { setLibraryBusy(false) }
  }
  async function deleteProject(id) {
    if (!window.confirm('Hapus proyek ini?')) return
    const { error } = await supabase.from('short_projects').delete().eq('id', id)
    if (error) notify(error.message); else { await loadProjects(); if (active === id) startNew(); notify('Proyek dihapus.') }
  }
  async function signOut() { await supabase.auth.signOut(); setSession(null) }

  if (loading) return <div className="loading"><LoaderCircle className="spin" size={22}/> Menyiapkan studio…</div>
  if (!session || window.location.hash.includes('type=recovery')) return <AuthGate recovery={window.location.hash.includes('type=recovery')}/>

  const exportData = story ? { title, quote, category, duration_seconds: duration, ...story } : null
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Aperture size={21}/></div><div><b>KUBANG KATA</b><span>STUDIO / 2.0</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className={page==='studio'?'nav active':'nav'} onClick={()=>setPage('studio')}><Clapperboard size={17}/> Studio Produksi</button>
      <button className={page==='projects'?'nav active':'nav'} onClick={()=>setPage('projects')}><FolderOpen size={17}/> Proyek Saya <span className="count">{projects.length}</span></button>
      <button className={page==='completed'?'nav active':'nav'} onClick={()=>setPage('completed')}><CheckCircle2 size={17}/> Short Jadi <span className="count">{completedProjects.length}</span></button>
      {session.user.app_metadata?.role === 'admin' && <button className={page==='library'?'nav active':'nav'} onClick={()=>{setPage('library');loadLibrary()}}><Video size={17}/> Koleksi Video <span className="count">{libraryVideos.length}</span></button>}
      <div className="side-bottom"><div className="profile"><div className="avatar">{session.user.email?.[0]?.toUpperCase()}</div><div className="profile-text"><b>{session.user.email}</b><span>{session.user.app_metadata?.role === 'admin' ? 'Administrator' : 'Creator'}</span></div></div><button className="nav muted-nav" onClick={signOut}><LogOut size={16}/> Keluar</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="eyebrow">KUBANG KATA / WORKSPACE</span><h2>{page==='projects'?'Proyek Saya':page==='completed'?'Short Jadi':page==='library'?'Koleksi Video':'Studio Produksi'}</h2>{session.user.app_metadata?.role === 'admin' && <span className="small muted">{driveStatus.loading ? 'Memeriksa Google Drive…' : driveStatus.connected ? 'Google Drive: ' + driveStatus.email : 'Google Drive belum terhubung'}</span>}</div><div style={{display:'flex',gap:10,alignItems:'center'}}>{session.user.app_metadata?.role === 'admin' && <>{driveStatus.connected && <button className="secondary" onClick={migrateGoogleDriveAssets} disabled={driveMigrating}>{driveMigrating?<LoaderCircle className="spin" size={15}/>:<Upload size={15}/>} {driveMigrating?'Memindahkan aset…':'Pindahkan aset lama'}</button>}<button className="secondary" onClick={connectGoogleDrive} disabled={driveBusy}>{driveBusy?<LoaderCircle className="spin" size={15}/>:<FolderOpen size={15}/>} {driveStatus.connected?'Hubungkan ulang Drive':'Hubungkan Google Drive'}</button></>}<button className="primary" onClick={startNew}><Plus size={17}/> Proyek baru</button></div></header>

      {page==='library' ? <section className="projects-page library-page">
        <div className="section-head"><div><h3>Perpustakaan video latar</h3><p className="muted">Video tersimpan di Google Drive · pencarian otomatis dari Pexels.</p></div><span className="pill">{libraryVideos.length} VIDEO</span></div>
        <div className="panel library-tools"><h3>Tambah video sendiri</h3><div className="library-form">
          <input value={libraryTitle} onChange={e=>setLibraryTitle(e.target.value)} placeholder="Judul video (opsional)"/>
          <select value={libraryCategory} onChange={e=>setLibraryCategory(e.target.value)}><option>Kehidupan</option><option>Perjuangan</option><option>Renungan</option><option>Motivasi</option><option>Alam</option><option>Cinta</option><option>Persahabatan</option><option>Lainnya</option></select>
          <input value={libraryTags} onChange={e=>setLibraryTags(e.target.value)} placeholder="Tag, pisahkan dengan koma"/>
          <label className="upload-button"><Upload size={14}/> Upload video ke koleksi<input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={libraryBusy} onChange={e=>{uploadLibraryVideo(e.target.files?.[0]);e.target.value=''}}/></label>
        </div><p className="small muted">Format MP4, WebM, MOV · maksimal 100 MB per video.</p></div>
        <div className="panel library-tools"><h3>Cari video tambahan otomatis</h3><div className="library-search">
          <input value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)} onKeyDown={e=>e.key==='Enter'&&searchLibrarySource()} placeholder="Contoh: jalan sepi saat matahari terbit"/>
          <button className="primary" onClick={searchLibrarySource} disabled={libraryBusy || !libraryQuery.trim()}>{libraryBusy?<LoaderCircle className="spin" size={16}/>:<Search size={16}/>} Cari & masukkan otomatis</button>
        </div><p className="small muted">Setiap pencarian otomatis memasukkan hingga 3 video vertikal terbaik ke Google Drive dan koleksi. <a href="https://www.pexels.com" target="_blank" rel="noreferrer">Video disediakan oleh Pexels</a>.</p>
        {libraryResults.length>0 && <div className="library-grid">{libraryResults.map(video=><article className="library-card" key={video.source_video_id}><img src={video.thumbnail_url} alt="Pratinjau video"/><div><b>{video.title}</b><small>{video.duration_seconds || 0} detik · {video.width}×{video.height}</small><small>Oleh {video.source_author}</small><button className="secondary" disabled={libraryBusy} onClick={()=>importLibraryVideo(video)}>Masukkan ke koleksi</button></div></article>)}</div>}
        </div>
        <div className="section-head"><div><h3>Video tersimpan</h3><p className="muted">Koleksi pribadi dan video yang diimpor dari Pexels.</p></div><button className="secondary" onClick={loadLibrary} disabled={libraryBusy}><ArrowRight size={14}/> Muat ulang</button></div>
        {libraryVideos.length===0 ? <div className="empty"><Video size={28}/><h3>Koleksi masih kosong</h3><p>Upload video sendiri atau cari video tambahan dari Pexels.</p></div> : <div className="library-grid">{libraryVideos.map(video=><article className="library-card saved" key={video.id}>{video.thumbnail_url ? <img src={video.thumbnail_url} alt="Thumbnail video"/> : <div className="library-placeholder"><Video size={25}/></div>}<div><b>{video.title}</b><small>{video.category} · {video.duration_seconds || '—'} detik</small><small>{video.source==='pexels'?'Pexels · '+(video.source_author||''): 'Upload sendiri'} · dipakai {video.used_count}×</small><small>{(video.tags||[]).join(' · ')}</small>{video.drive_web_view_link && <a href={video.drive_web_view_link} target="_blank" rel="noreferrer">Buka di Google Drive</a>}</div></article>)}</div>}
      </section> : page==='projects' ? <section className="projects-page"><div className="section-head"><div><h3>Semua storyboard</h3><p className="muted">Draft yang tersimpan di ruang kerja Anda.</p></div><span className="pill">{projects.length} PROYEK</span></div>{projects.length===0 ? <div className="empty"><Layers3 size={28}/><h3>Belum ada proyek</h3><p>Storyboard yang disimpan akan muncul di sini.</p><button className="primary" onClick={startNew}>Mulai proyek pertama</button></div> : <div className="project-grid">{projects.map(p=><article className="project-card" key={p.id}><div className="project-cover"><Film size={25}/><span>{p.duration_seconds} DETIK</span></div><div className="project-info"><span className="eyebrow">{p.category} · {new Date(p.updated_at).toLocaleDateString('id-ID')}</span><h3>{p.title}</h3><p>{p.quote}</p><div className="card-actions"><button className="text-btn" onClick={()=>openProject(p)}>Buka proyek <ArrowRight size={14}/></button><button className="icon-btn danger" title="Hapus" onClick={()=>deleteProject(p.id)}><X size={16}/></button></div></div></article>)}</div>}</section> : page==='completed' ? <section className="projects-page"><div className="section-head"><div><h3>Short yang berhasil dibuat</h3><p className="muted">Hasil video yang sudah tersimpan di Google Drive.</p></div><span className="pill">{completedProjects.length} SHORT</span></div>{completedProjects.length===0 ? <div className="empty"><CheckCircle2 size={28}/><h3>Belum ada Short jadi</h3><p>Short akan muncul setelah berhasil dirender dan disimpan ke Google Drive.</p><button className="primary" onClick={()=>setPage('studio')}>Buat Short pertama</button></div> : <div className="project-grid">{completedProjects.map(p=>{const asset=p.completed_asset || {};const url=asset.web_view_link || 'https://drive.google.com/file/d/'+asset.drive_file_id+'/view';return <article className="project-card" key={p.id}><div className="project-cover"><CheckCircle2 size={25}/><span>{p.duration_seconds} DETIK</span></div><div className="project-info"><span className="eyebrow">{p.category} · {new Date(asset.completed_at || p.updated_at).toLocaleDateString('id-ID')}</span><h3>{p.title}</h3><p>{p.quote}</p><div className="card-actions"><a className="text-btn" href={url} target="_blank" rel="noreferrer">Buka video di Drive <ArrowRight size={14}/></a><button className="text-btn" onClick={()=>openProject(p)}>Edit proyek</button></div><small className="muted">{asset.name || 'Video selesai'} · {asset.size_bytes ? (asset.size_bytes/1048576).toFixed(1)+' MB' : ''}</small></div></article>})}</div>}</section> :
      <div className="workspace">
        <section className="editor-column">
          <div className="panel input-panel"><div className="panel-head"><div className="step">01</div><div><h3>Masukkan kata bijak</h3><p>Mulai dari satu kalimat yang ingin disampaikan.</p></div><MessageSquareQuote className="panel-icon"/></div>
            <textarea className="quote-input" value={quote} onChange={e=>setQuote(e.target.value)} placeholder="Tulis kutipan Kubang Kata di sini…"/>
            <div className="input-row"><div><label>Kategori</label><select value={category} onChange={e=>setCategory(e.target.value)}><option>Kehidupan</option><option>Kata Bijak</option><option>Renungan</option><option>Motivasi</option></select></div><div><label>Durasi target</label><select value={duration} onChange={e=>setDuration(Number(e.target.value))}><option value={20}>20 detik</option><option value={25}>25 detik</option><option value={30}>30 detik</option></select></div><button className="primary generate" onClick={generate} disabled={!quote.trim()}><WandSparkles size={17}/> Buat storyboard</button></div>
          </div>
          {story && <><div className="panel hook-panel"><div className="panel-head"><div className="step">02</div><div><h3>Hook & penutup</h3><p>Kalimat kunci untuk membuka dan mengunci cerita.</p></div></div><label>HOOK PEMBUKA</label><input value={story.hook} onChange={e=>setStory({...story,hook:e.target.value})}/><label>PUNCHLINE / PENUTUP</label><input value={story.closing} onChange={e=>setStory({...story,closing:e.target.value})}/></div>
          <div className="panel scenes-panel"><div className="panel-head"><div className="step">03</div><div><h3>Storyboard sinematik</h3><p>{story.scenes.length} adegan untuk durasi {duration} detik.</p></div><span className="pill">9:16 VERTICAL</span></div>
            <div className="scene-list">{story.scenes.map((s,i)=><div className="scene" key={s.id}><div className="scene-top"><div className="scene-num">0{i+1}</div><div className="scene-meta"><b>{s.label}</b><span><Clock3 size={12}/> {s.time}</span></div><span className="scene-purpose">{s.purpose}</span></div><label>TEKS DI LAYAR</label><textarea className="scene-text" value={s.screenText} onChange={e=>updateScene(i,'screenText',e.target.value)}/><label>ARAHAN VISUAL / CERITA</label><textarea className="scene-text" value={s.visual} onChange={e=>updateScene(i,'visual',e.target.value)}/><label>PROMPT GOOGLE FLOW</label><textarea className="prompt-text" value={s.prompt} onChange={e=>updateScene(i,'prompt',e.target.value)}/><button className="copy-btn" onClick={()=>{navigator.clipboard.writeText(s.prompt);notify('Prompt adegan disalin.')}}><Copy size={13}/> Salin prompt adegan</button></div>)}</div>
          </div>
          <div className="panel assets-panel"><div className="panel-head"><div className="step">04</div><div><h3>Aset produksi</h3><p>Upload video latar per adegan dan musik untuk proyek ini.</p></div><Upload className="panel-icon"/></div>
            {!active && <div className="asset-hint">Simpan storyboard terlebih dahulu. Setelah proyek tersimpan, tombol upload akan aktif.</div>}
            <div className="asset-grid">{story.scenes.map((scene,i)=>{const asset=productionAssets.scenes?.[scene.id];return <div className="asset-card" key={scene.id}><div className="asset-card-head"><span className="asset-icon"><Video size={17}/></span><div><b>Video Adegan 0{i+1}</b><small>{scene.label} · MP4 / WebM / MOV</small></div><span className={asset?'asset-status ready':'asset-status'}>{asset?'TERPASANG':'BELUM ADA'}</span></div>
              {asset?.url && <video className="asset-video" src={asset.url} controls playsInline />}
              {asset && <div className="asset-file"><FileVideo size={14}/><span>{asset.name}</span><button className="asset-remove" onClick={()=>removeProductionAsset('scene',scene.id)} title="Hapus video"><Trash2 size={14}/></button></div>}
              <label className="upload-button"><Upload size={14}/>{uploadingAsset===scene.id?'Mengunggah…':asset?'Ganti video':'Pilih video'}<input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={!active || !!uploadingAsset} onChange={e=>{uploadProductionAsset(e.target.files?.[0],'scene',scene.id);e.target.value=''}} /></label>
            </div>})}</div>
            <div className="asset-card music-asset"><div className="asset-card-head"><span className="asset-icon"><Music2 size={17}/></span><div><b>Musik latar utama</b><small>MP3 / M4A / WAV / AAC / OGG</small></div><span className={productionAssets.music?'asset-status ready':'asset-status'}>{productionAssets.music?'TERPASANG':'BELUM ADA'}</span></div>
              {productionAssets.music?.url && <audio className="asset-audio" src={productionAssets.music.url} controls />}
              {productionAssets.music && <div className="asset-file"><FileAudio size={14}/><span>{productionAssets.music.name}</span><button className="asset-remove" onClick={()=>removeProductionAsset('music')} title="Hapus musik"><Trash2 size={14}/></button></div>}
              <label className="upload-button"><Upload size={14}/>{uploadingAsset==='music'?'Mengunggah…':productionAssets.music?'Ganti musik':'Pilih musik'}<input type="file" accept="audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/aac,audio/ogg,.mp3,.m4a,.wav" disabled={!active || !!uploadingAsset} onChange={e=>{uploadProductionAsset(e.target.files?.[0],'music');e.target.value=''}} /></label>
            </div>
            <p className="asset-footnote">Video dari Koleksi Video dibaca langsung dari Google Drive; upload manual proyek tetap berada di Supabase Storage. GitHub Actions mengunduh aset, menjalankan FFmpeg di runner server, menambahkan teks per adegan, lalu mengirim MP4 ke Google Drive. Proses tidak membebani komputer Mas.</p>
            <div className="render-box"><button className="primary render-button" onClick={renderShort} disabled={rendering || !active || story.scenes.some(scene=>!productionAssets.scenes?.[scene.id]?.url) || !productionAssets.music?.url}>{rendering?<LoaderCircle className="spin" size={17}/>:<Film size={17}/>} {rendering?'Sedang membuat MP4…':'Buat & Unduh MP4'}</button><small>Render server GitHub Actions · FFmpeg · MP4 1080 × 1920 · 30 FPS · durasi {duration} detik</small>{renderProgress && <div className="render-progress">{renderProgress}</div>}{renderError && <div className="render-error">{renderError}</div>}</div>
          </div>
          <div className="panel music-panel"><div className="panel-head"><div className="step">05</div><div><h3>Arah musik</h3><p>Instruksi musik yang mengikuti emosi cerita.</p></div><AudioLines className="panel-icon"/></div><textarea className="prompt-text" value={story.musicPrompt} onChange={e=>setStory({...story,musicPrompt:e.target.value})}/><button className="copy-btn" onClick={()=>{navigator.clipboard.writeText(story.musicPrompt);notify('Arahan musik disalin.')}}><Copy size={13}/> Salin prompt musik</button></div>
          <div className="save-row"><button className="secondary" onClick={()=>downloadJSON(exportData)}><ArrowDownToLine size={16}/> Unduh storyboard JSON</button><button className="primary" onClick={saveProject} disabled={saving}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={16}/>} {active?'Simpan perubahan':'Simpan proyek'}</button></div>
          </>}
        </section>
        <aside className="preview-column"><div className="preview-sticky"><div className="preview-title"><div><span className="eyebrow">LIVE OVERVIEW</span><h3>Alur video</h3></div><span className="pill">9:16</span></div><div className="phone-frame"><div className="phone-inner">{story ? <><div className="preview-tag">KUBANG KATA</div><div className="preview-copy" key={previewScene}><span className="preview-scene-label">ADEGAN 0{previewScene + 1} / 0{story.scenes.length}</span><b>{story.scenes[previewScene]?.screenText || " "}</b></div><div className="preview-footer"><span>{story.scenes[previewScene]?.label} · {duration}S</span><Aperture size={15}/></div></> : <div className="preview-empty"><Aperture size={30}/><span>PREVIEW STORY</span><small>Storyboard akan tampil di sini</small></div>}</div></div><div className="preview-stats"><div><span>FORMAT</span><b>9:16</b></div><div><span>DURASI</span><b>{duration} detik</b></div><div><span>ADEGAN</span><b>{story?.scenes.length || 3} beat</b></div></div><div className="workflow-note"><Sparkles size={16}/><p><b>Alur produksi</b><br/>Storyboard → Google Flow → ACE Music → Gabungkan klip → Shorts siap unggah.</p></div><p className="small muted">Tahap ini menghasilkan naskah dan prompt. Render video otomatis akan ditambahkan setelah koneksi layanan aset dan mesin render dikonfigurasi.</p></div></aside>
      </div>}
      {toast && <div className="toast"><Check size={16}/>{toast}</div>}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
