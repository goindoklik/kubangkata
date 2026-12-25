import { json, requireAdmin, supabaseAdminFetch } from "../../_lib/google.js"

export async function onRequestGet({ request, env }) {
  const { error } = await requireAdmin(request, env)
  if (error) return error
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "SUPABASE_SERVICE_ROLE_KEY belum diatur di Cloudflare." }, 500)
  const response = await supabaseAdminFetch(env, "google_drive_connections?select=google_email,updated_at&id=eq.primary")
  if (!response.ok) return json({ error: "Status Google Drive tidak dapat dibaca." }, 500)
  const rows = await response.json()
  return json({ connected: rows.length > 0, email: rows[0]?.google_email || null, updated_at: rows[0]?.updated_at || null })
}
