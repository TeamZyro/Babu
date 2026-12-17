// Optional Supabase account layer for the Creator (feature branch ka
// login/dashboard, live site ke tareeke se joda hua).
//
// - Guest creator bilkul pehle jaisa chalta hai; login sirf drafts ke liye hai.
// - Runtime config server se aata hai: GET <base>/api/config ->
//   { supabaseUrl, supabaseAnonKey } (env SUPABASE_URL / SUPABASE_ANON_KEY,
//   publishable key public-safe hai, service-role kabhi nahi).
// - Config na ho to login button friendly setup message dikhata hai,
//   guest flow par koi asar nahi.
// - Drafts Supabase `romantic_sites` table me rehte hain (RLS: sirf owner).
//   content = { design, publishedId, publishedLink } — design wahi JSON hai
//   jo Creator banata hai aur jo /api/pages publish karta hai.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiUrl, shareLink } from './routing'

const SETUP_MSG = 'Login abhi setup ho raha hai — bina login ke bhi link bana sakte ho 💖'

function redirectUrl(basePath) {
  // OAuth ke baad wapas Creator par (hosting prefix ke saath bhi sahi)
  return `${window.location.origin}${basePath || ''}/`
}

export function useAccount(basePath) {
  const [ready, setReady] = useState(false) // config fetch ho gaya
  const [configured, setConfigured] = useState(false)
  const [user, setUser] = useState(null)
  const clientRef = useRef(null)

  useEffect(() => {
    let alive = true
    let unsub = null
    ;(async () => {
      try {
        const res = await fetch(`${basePath}/api/config`)
        const cfg = await res.json().catch(() => ({}))
        if (!alive) return
        if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { setReady(true); return }
        // supabase-js sirf tab load ho jab login setup ho — guest bundle halka
        const { createClient } = await import('@supabase/supabase-js')
        if (!alive) return
        const client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        })
        clientRef.current = client
        setConfigured(true)
        const { data } = await client.auth.getSession()
        if (!alive) return
        setUser(data.session?.user || null)
        const sub = client.auth.onAuthStateChange((_e, session) => {
          if (alive) setUser(session?.user || null)
        })
        unsub = () => sub.data.subscription.unsubscribe()
      } catch {
        /* config na mile to guest mode hi sahi hai */
      } finally {
        if (alive) setReady(true)
      }
    })()
    return () => { alive = false; if (unsub) unsub() }
  }, [basePath])

  const signOut = useCallback(async () => {
    try { await clientRef.current?.auth.signOut() } catch { /* ignore */ }
    setUser(null)
  }, [])

  return { ready, configured, user, client: clientRef, signOut, setupMsg: SETUP_MSG }
}

const displayName = (user) =>
  user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'Account'

export function AccountBar({ account, onLogin, onDrafts }) {
  const { ready, user, signOut } = account
  return (
    <div className="account-bar" data-testid="account-bar">
      {user ? (
        <>
          <span className="account-who" title={user.email || ''}>👋 {displayName(user)}</span>
          <span className="account-actions">
            <button type="button" className="btn btn-ghost account-btn" onClick={onDrafts}>
              📁 Mere drafts
            </button>
            <button type="button" className="btn btn-ghost account-btn" onClick={signOut}>
              Sign out
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="account-who">Guest mode — bina login ke bhi chalega</span>
          <button type="button" className="btn btn-ghost account-btn" onClick={onLogin} disabled={!ready}>
            🔐 Login karo
          </button>
        </>
      )}
    </div>
  )
}

export function LoginModal({ account, basePath, onClose }) {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const client = () => account.client.current

  const google = async () => {
    if (!account.configured || !client()) { setMessage(account.setupMsg); return }
    setBusy(true); setError(''); setMessage('')
    const { error: err } = await client().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl(basePath) },
    })
    if (err) { setError('Google login nahi khula. Email se try karo.'); setBusy(false) }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!account.configured || !client()) { setMessage(account.setupMsg); return }
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error: err } = await client().auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: redirectUrl(basePath) },
        })
        if (err) throw err
        if (!data.session) {
          setMessage('Account ban gaya! Email par confirmation link gaya hoga — use khol kar phir login karo. 💌')
        } else onClose()
      } else {
        const { error: err } = await client().auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
        onClose()
      }
    } catch (err) {
      setError(err?.message || 'Kuch gadbad ho gayi, phir try karo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="account-overlay" role="dialog" aria-modal="true" aria-label="Login"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="account-modal glass">
        <button type="button" className="account-close" aria-label="Band karo" onClick={onClose}>✕</button>
        <div className="account-heart">💖</div>
        <h2 style={{ fontSize: '1.7rem' }}>{mode === 'signup' ? 'Account banao' : 'Wapas swagat hai'}</h2>
        <p className="account-copy">
          Login karne se tumhare drafts save rahenge — aadha banaya design baad me
          khol kar pura kar sakte ho. Bina login ke bhi link banta hai.
        </p>
        {!account.configured && account.ready && (
          <p className="account-note" role="status">{account.setupMsg}</p>
        )}
        <button type="button" className="btn btn-ghost account-google" onClick={google} disabled={busy}>
          <span className="account-gmark">G</span> Google se login karo
        </button>
        <div className="account-divider"><span>ya email se</span></div>
        <form onSubmit={submit} className="account-form">
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} required autoComplete="email"
              placeholder="tum@example.com" onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} required minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="Kam se kam 6 characters" onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn account-submit" type="submit" disabled={busy}>
            {busy ? 'Ek second…' : mode === 'signup' ? 'Account banao 💌' : 'Login karo 💖'}
          </button>
        </form>
        {error && <p className="creator-error" role="alert">{error}</p>}
        {message && <p className="account-note" role="status">{message}</p>}
        <p className="account-switch">
          {mode === 'signup' ? 'Pehle se account hai?' : 'Account nahi hai?'}{' '}
          <button type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); setMessage('') }}>
            {mode === 'signup' ? 'Login karo' : 'Account banao'}
          </button>
        </p>
      </div>
    </div>
  )
}

// ---------- drafts (romantic_sites) ----------
const draftTitle = (design) =>
  design?.name?.trim() ? `${design.name.trim()} ke liye surprise` : 'Bina naam wala draft'

const designBytes = (design) => new Blob([JSON.stringify(design || {})]).size

export async function saveDraft(account, { id, design, published }) {
  const client = account.client.current
  if (!client || !account.user) throw new Error('Pehle login karo, phir draft save hoga.')
  const bytes = designBytes(design)
  if (bytes > 9 * 1024 * 1024) {
    throw new Error('Draft bahut bada hai (photos/music zyada bade hain) — music file chhoti karo ya photos kam rakho, phir save karo.')
  }
  const content = { design, ...(published || {}) }
  const row = { title: draftTitle(design), content, updated_at: new Date().toISOString() }
  if (published?.publishedId) row.is_published = true
  if (id) {
    const { data, error } = await client.from('romantic_sites')
      .update(row).eq('id', id).select('id,title,content,is_published,updated_at').single()
    if (error) throw new Error('Draft save nahi hua: ' + error.message)
    return { draft: data, big: bytes > 2.5 * 1024 * 1024 }
  }
  const slug = 'draft-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
  const { data, error } = await client.from('romantic_sites')
    .insert({ ...row, owner_id: account.user.id, slug })
    .select('id,title,content,is_published,updated_at').single()
  if (error) throw new Error('Draft save nahi hua: ' + error.message)
  return { draft: data, big: bytes > 2.5 * 1024 * 1024 }
}

export function DraftsDashboard({ account, basePath, currentDesign, onOpen, onClose, onEditing }) {
  const [drafts, setDrafts] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [copiedId, setCopiedId] = useState('')

  const load = useCallback(async () => {
    const client = account.client.current
    if (!client) return
    const { data, error: err } = await client.from('romantic_sites')
      .select('id,title,content,is_published,updated_at')
      .order('updated_at', { ascending: false })
    if (err) setError('Drafts load nahi hue: ' + err.message)
    else setDrafts(data || [])
  }, [account.client])

  useEffect(() => { load() }, [load])

  const createNew = async () => {
    setBusyId('new'); setError('')
    try {
      const { draft } = await saveDraft(account, { design: currentDesign() })
      onEditing(draft.id)
      onOpen(draft)
    } catch (err) { setError(err.message) } finally { setBusyId('') }
  }

  const remove = async (draft) => {
    if (!window.confirm(`"${draft.title}" draft delete kar dein? Ye wapas nahi aayega.`)) return
    setBusyId(draft.id); setError('')
    const { error: err } = await account.client.current
      .from('romantic_sites').delete().eq('id', draft.id)
    if (err) setError('Delete nahi hua: ' + err.message)
    else setDrafts((d) => (d || []).filter((x) => x.id !== draft.id))
    setBusyId('')
  }

  const publish = async (draft) => {
    const design = draft.content?.design
    if (!design?.name?.trim() || !design?.password?.trim()) {
      setError('Publish se pehle draft khol kar naam aur special key bhar do.')
      return
    }
    setBusyId(draft.id); setError('')
    try {
      const res = await fetch(apiUrl(basePath), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ design }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.id) throw new Error(data.error || 'Link nahi ban paya.')
      const published = { publishedId: data.id, publishedLink: shareLink(basePath, data.id) }
      const { draft: updated } = await saveDraft(account, { id: draft.id, design, published })
      setDrafts((d) => (d || []).map((x) => (x.id === draft.id ? updated : x)))
    } catch (err) { setError(err.message) } finally { setBusyId('') }
  }

  const copy = async (draft) => {
    const link = draft.content?.publishedLink
    if (!link) return
    try { await navigator.clipboard.writeText(link) } catch { /* clipboard na mile to link dikh raha hai */ }
    setCopiedId(draft.id)
    setTimeout(() => setCopiedId(''), 2500)
  }

  return (
    <div className="account-overlay" role="dialog" aria-modal="true" aria-label="Mere drafts"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="account-modal account-drafts glass">
        <button type="button" className="account-close" aria-label="Band karo" onClick={onClose}>✕</button>
        <h2 style={{ fontSize: '1.7rem' }}>📁 Mere drafts</h2>
        <p className="account-copy">Tumhare save kiye hue design — kholo, badlo, jab taiyaar ho publish karke link bhej do.</p>
        <button type="button" className="btn account-submit" onClick={createNew} disabled={busyId === 'new'}>
          {busyId === 'new' ? 'Ban raha hai…' : '➕ Abhi wala design draft me save karo'}
        </button>
        {error && <p className="creator-error" role="alert">{error}</p>}
        {drafts === null && !error && <p className="account-copy">Drafts load ho rahe hain…</p>}
        {drafts !== null && drafts.length === 0 && (
          <p className="account-copy">Abhi koi draft nahi hai. Upar wale button se pehla draft save karo 💖</p>
        )}
        <div className="draft-list">
          {(drafts || []).map((draft) => {
            const link = draft.content?.publishedLink
            const when = draft.updated_at
              ? new Date(draft.updated_at).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
              : ''
            return (
              <div className="draft-item" key={draft.id}>
                <div className="draft-head">
                  <b>{draft.title}</b>
                  {draft.is_published && link
                    ? <span className="draft-badge">Live 💖</span>
                    : <span className="draft-badge draft-badge-dim">Draft</span>}
                </div>
                {when && <small className="draft-when">Aakhri badlaav: {when}</small>}
                {link && <div className="result-link draft-link">{link}</div>}
                <div className="draft-actions">
                  <button type="button" className="btn btn-ghost account-btn"
                    onClick={() => { onEditing(draft.id); onOpen(draft) }}>✏️ Kholo</button>
                  <button type="button" className="btn btn-ghost account-btn"
                    disabled={busyId === draft.id} onClick={() => publish(draft)}>
                    {busyId === draft.id ? 'Publish ho raha…' : link ? '🔁 Naya link banao' : '🚀 Publish karo'}
                  </button>
                  {link && (
                    <>
                      <button type="button" className="btn btn-ghost account-btn" onClick={() => copy(draft)}>
                        {copiedId === draft.id ? '✅ Copy ho gaya' : '📋 Copy'}
                      </button>
                      <a className="btn btn-ghost account-btn" style={{ textDecoration: 'none' }}
                        target="_blank" rel="noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(`Tumhare liye ek chhota sa surprise hai 💖\n${link}\nHint gate par milega… 😉`)}`}>
                        WhatsApp
                      </a>
                    </>
                  )}
                  <button type="button" className="btn btn-ghost account-btn draft-delete"
                    disabled={busyId === draft.id} onClick={() => remove(draft)}>🗑️ Delete</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
