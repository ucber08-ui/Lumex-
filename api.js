// Thin client for the lumex-api Edge Function. The browser never decides balances or rewards:
// it only sends Telegram initData (verified on the server) and the requested action.
export const BOT_USERNAME = 'Lumex_universe_bot'
export const API_URL = 'https://abjcmkrgmllvcypifajs.supabase.co/functions/v1/lumex-api'
// Publishable (public) key. The Service Role key is only used inside the Edge Function.
export const API_KEY = 'sb_publishable_Vp2F0UcMKnFwNvW7rEN-ww_K7SPayQa'

export const tg = () => window.Telegram?.WebApp
export const initData = () => tg()?.initData || ''

let queue = Promise.resolve()

// Calls are serialized so responses always arrive in order and state never goes backwards.
export function callApi(action, params = {}) {
  const run = async () => {
    const data = initData()
    if (!data) return { ok: false, error: 'no_telegram' }
    try {
      const r = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: API_KEY },
        body: JSON.stringify({ initData: data, action, ...params }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) return { ok: false, error: j.error || `http_${r.status}`, status: r.status }
      return j
    } catch (e) {
      return { ok: false, error: 'network' }
    }
  }
  const p = queue.then(run, run)
  queue = p.catch(() => {})
  return p
}

export const inviteLink = (code) => `https://t.me/${BOT_USERNAME}?start=ref_${code}`
