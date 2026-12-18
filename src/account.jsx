// Supabase account layer: separate Login page first, then Dashboard
// (type cards + drafts), then the Creator. Recipient links stay public.
//
// - Guest creator still works via the small "Continue as guest" link.
// - Runtime config server se aata hai: GET <base>/api/config ->
//   { supabaseUrl, supabaseAnonKey } (env SUPABASE_URL / SUPABASE_ANON_KEY,
//   publishable key public-safe hai, service-role kabhi nahi).
// - Config na ho to login button friendly setup message dikhata hai,
//   guest flow par koi asar nahi.
// - Drafts Supabase `romantic_sites` table me rehte hain (RLS: sirf owner).
//   content = { design, publishedId, publishedLink } — design wahi JSON hai
//   jo Creator banata hai aur jo /api/pages publish karta hai.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiUrl, shareLink, appPath } from './routing'
import { hasSpecialKey } from './config'
import { Fliers, Starfield } from './decor'
import { Floaters } from './components'
import { BirthdayCardArt } from './birthday'
import { FriendshipCardArt } from './friendship'
import { AnniversaryCardArt } from './anniversary'
import { ValentineCardArt, VALENTINE_TYPES } from './valentine'
import { SeasonalCardArt, SEASONAL_TYPES } from './seasonal'

const SETUP_MSG = 'Login is still being set up — you can still create a link without logging in 💖'

// Bootstrap admin: always an admin (also hardcoded in supabase/admin.sql
// is_admin()). Other admins are granted from the /admin page.
export const BOOTSTRAP_ADMIN_EMAIL = 'saqibbhai1201@gmail.com'
export const isBootstrapAdmin = (user) =>
  !!user?.email && user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL

// Best-effort activity logging for the admin panel. Never throws and
// never blocks the UX; silently does nothing when signed out or when
// supabase/admin.sql has not been run yet. Detail must never contain
// secrets (no special keys / passwords).
export function logActivity(client, user, action, detail = {}) {
  try {
    if (!client || !user?.email) return
    client.from('activity_log')
      .insert({ user_id: user.id, email: user.email.toLowerCase(), action, detail })
      .then(() => {}, () => {})
  } catch { /* logging must never break the site */ }
}

// Admin check: bootstrap email, else look up public.admins.
// Returns true/false, or null when the admin tables are not set up yet.
export async function checkIsAdmin(client, user) {
  if (!user?.email) return false
  if (isBootstrapAdmin(user)) return true
  if (!client) return false
  const { data, error } = await client.from('admins')
    .select('email').ilike('email', user.email).limit(1)
  if (error) return null
  return Array.isArray(data) && data.length > 0
}

export function useIsAdmin(account) {
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => {
    let alive = true
    if (!account.user) { setIsAdmin(false); return }
    checkIsAdmin(account.client.current, account.user)
      .then((v) => { if (alive) setIsAdmin(v === true) })
      .catch(() => {})
    return () => { alive = false }
  }, [account.user, account.client])
  return isAdmin
}

function redirectUrl(basePath) {
  // After OAuth / email confirmation, land on the Dashboard
  // (hosting prefix ke saath bhi sahi). Supabase redirect allowlist
  // me <site>/** hona chahiye.
  return `${window.location.origin}${appPath(basePath, '/dashboard')}`
}

export function useAccount(basePath, enabled = true) {
  const [ready, setReady] = useState(false) // config fetch ho gaya
  const [configured, setConfigured] = useState(false)
  const [user, setUser] = useState(null)
  const clientRef = useRef(null)

  useEffect(() => {
    if (!enabled) { setReady(true); return }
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
        const sub = client.auth.onAuthStateChange((event, session) => {
          if (!alive) return
          setUser(session?.user || null)
          // Log each fresh login once (not session restores / refreshes)
          if (event === 'SIGNED_IN' && session?.user?.email) {
            const u = session.user
            const stamp = `${u.id}:${u.last_sign_in_at || ''}`
            try {
              if (sessionStorage.getItem('babu-login-logged') !== stamp) {
                sessionStorage.setItem('babu-login-logged', stamp)
                logActivity(client, u, 'login', {
                  provider: u.app_metadata?.provider || 'email',
                  name: u.user_metadata?.full_name || u.user_metadata?.name || '',
                })
              }
            } catch { logActivity(client, u, 'login', { provider: u.app_metadata?.provider || 'email' }) }
          }
        })
        unsub = () => sub.data.subscription.unsubscribe()
      } catch {
        /* config na mile to guest mode hi sahi hai */
      } finally {
        if (alive) setReady(true)
      }
    })()
    return () => { alive = false; if (unsub) unsub() }
  }, [basePath, enabled])

  const signOut = useCallback(async () => {
    try { await clientRef.current?.auth.signOut() } catch { /* ignore */ }
    setUser(null)
  }, [])

  return { ready, configured, user, client: clientRef, signOut, setupMsg: SETUP_MSG }
}

const displayName = (user) =>
  user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'Account'

export function AccountBar({ account, navigate }) {
  const { user, signOut } = account
  const out = async () => { await signOut(); navigate('/login') }
  return (
    <div className="account-bar" data-testid="account-bar">
      {user ? (
        <>
          <span className="account-who" title={user.email || ''}>👋 {displayName(user)}</span>
          <span className="account-actions">
            <button type="button" className="btn btn-ghost account-btn" onClick={() => navigate('/dashboard')}>
              📁 My drafts
            </button>
            <button type="button" className="btn btn-ghost account-btn" onClick={out}>
              Sign out
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="account-who">Guest mode — drafts cannot be saved</span>
          <button type="button" className="btn btn-ghost account-btn" onClick={() => navigate('/login')}>
            🔐 Log in
          </button>
        </>
      )}
    </div>
  )
}

export function PageShell({ children }) {
  return (
    <div className="creator flow-page">
      <Starfield />
      <Floaters n={16} />
      <Fliers n={3} />
      {children}
    </div>
  )
}

// Separate full login page — the first thing a signed-out visitor sees.
export function LoginPage({ account, basePath, navigate }) {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const client = () => account.client.current

  // Already signed in (or just signed in) -> straight to the dashboard
  useEffect(() => {
    if (account.ready && account.user) navigate('/dashboard', { replace: true })
  }, [account.ready, account.user, navigate])

  const google = async () => {
    if (!account.configured || !client()) { setMessage(account.setupMsg); return }
    setBusy(true); setError(''); setMessage('')
    const { error: err } = await client().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl(basePath) },
    })
    if (err) { setError('Google login did not open. Please try with email.'); setBusy(false) }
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
          setMessage('Your account is ready! A confirmation link should have been sent to your email — open it, then log in. 💌')
        } else navigate('/dashboard', { replace: true })
      } else {
        const { error: err } = await client().auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell>
      <div className="creator-card glass flow-card">
        <div className="account-heart">💖</div>
        <h1 style={{ fontSize: '2rem' }}>Make Your Love Link 💌</h1>
        <p className="account-copy">
          Log in to reach your dashboard — create surprise links, keep your
          drafts saved, and publish them whenever you are ready.
        </p>
        <h2 style={{ fontSize: '1.4rem' }}>{mode === 'signup' ? 'Create account' : 'Welcome back'}</h2>
        {!account.configured && account.ready && (
          <p className="account-note" role="status">{account.setupMsg}</p>
        )}
        <button type="button" className="btn btn-ghost account-google" onClick={google} disabled={busy}>
          <span className="account-gmark">G</span> Log in with Google
        </button>
        <div className="account-divider"><span>or with email</span></div>
        <form onSubmit={submit} className="account-form">
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} required autoComplete="email"
              placeholder="you@example.com" onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} required minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="At least 6 characters" onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn account-submit" type="submit" disabled={busy}>
            {busy ? 'One second…' : mode === 'signup' ? 'Create account 💌' : 'Log in 💖'}
          </button>
        </form>
        {error && <p className="creator-error" role="alert">{error}</p>}
        {message && <p className="account-note" role="status">{message}</p>}
        <p className="account-switch">
          {mode === 'signup' ? 'Already have an account?' : 'Do not have an account?'}{' '}
          <button type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); setMessage('') }}>
            {mode === 'signup' ? 'Log in' : 'Create account'}
          </button>
        </p>
        <p className="flow-guest">
          <a href={appPath(basePath, '/create?guest=1')}
            onClick={(e) => { e.preventDefault(); navigate('/create?guest=1') }}>
            Continue as guest →
          </a>
        </p>
      </div>
    </PageShell>
  )
}


// Card-top picture for the Love Museum type: inline SVG museum scene
// (gallery frames, spotlights, couple holding hands, heart) — no
// external/binary asset, snapshot-push safe.
function MuseumCardArt() {
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label="A couple holding hands in a photo museum" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="museumWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b2b3f" />
          <stop offset="1" stopColor="#6d3a5c" />
        </linearGradient>
        <linearGradient id="museumFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7d9e6" />
          <stop offset="1" stopColor="#e58bb4" />
        </linearGradient>
        <radialGradient id="spotGlow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff3c4" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="112" fill="url(#museumWall)" />
      <rect y="112" width="320" height="38" fill="url(#museumFloor)" />
      {/* spotlights */}
      {[52, 160, 268].map((x) => (
        <g key={x}>
          <polygon points={`${x - 5},4 ${x + 5},4 ${x + 34},112 ${x - 34},112`} fill="#ffe9a8" opacity=".16" />
          <ellipse cx={x} cy="112" rx="34" ry="7" fill="url(#spotGlow)" />
          <rect x={x - 7} y="0" width="14" height="7" rx="3" fill="#241a28" />
          <circle cx={x} cy="8" r="3.5" fill="#ffe9a8" />
        </g>
      ))}
      {/* framed photos on the wall */}
      {[
        { x: 22, y: 30, w: 58, h: 46, c: '#f9a8cb' },
        { x: 240, y: 30, w: 58, h: 46, c: '#a8c8f9' },
        { x: 128, y: 22, w: 64, h: 50, c: '#ffd166' },
      ].map((f, i) => (
        <g key={i}>
          <rect x={f.x - 4} y={f.y - 4} width={f.w + 8} height={f.h + 8} rx="3" fill="#17121c" />
          <rect x={f.x} y={f.y} width={f.w} height={f.h} fill="#fff7fa" />
          <circle cx={f.x + f.w * .36} cy={f.y + f.h * .42} r={f.h * .17} fill={f.c} />
          <circle cx={f.x + f.w * .62} cy={f.y + f.h * .42} r={f.h * .17} fill="#7a4a63" />
          <path d={`M${f.x + f.w / 2} ${f.y + f.h * .86} c-${f.w * .22} -${f.h * .3} ${f.w * .22} -${f.h * .3} 0 0`}
            fill="#e63976" opacity=".9" />
        </g>
      ))}
      {/* couple holding hands, seen from behind */}
      <g>
        {/* him: navy shirt + black vest */}
        <circle cx="138" cy="86" r="10" fill="#2b2118" />
        <path d="M126 112 v-14 a12 10 0 0 1 24 0 v14 z" fill="#1d3557" />
        <path d="M126 112 v-14 a12 10 0 0 1 7 -9 v23 z M150 112 v-14 a12 10 0 0 0 -7 -9 v23 z" fill="#14141c" />
        <rect x="129" y="112" width="7" height="26" rx="3" fill="#33333d" />
        <rect x="140" y="112" width="7" height="26" rx="3" fill="#33333d" />
        <path d="M148 100 q10 6 15 10" stroke="#1d3557" strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* her: maroon top, long brown hair */}
        <path d="M176 78 a10 11 0 0 1 20 0 v26 a10 6 0 0 1 -20 0 z" fill="#6b3f22" />
        <circle cx="186" cy="86" r="9" fill="#f2c9a4" />
        <path d="M175 112 v-13 a11 10 0 0 1 22 0 v13 z" fill="#8e1f3c" />
        <rect x="178" y="112" width="7" height="26" rx="3" fill="#1d2a52" />
        <rect x="188" y="112" width="7" height="26" rx="3" fill="#1d2a52" />
        <path d="M177 100 q-8 6 -13 10" stroke="#8e1f3c" strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* joined hands + heart */}
        <circle cx="164" cy="111" r="4" fill="#f2c9a4" />
        <path d="M164 96 c-3 -6 -13 -4 -13 3 c0 6 7 9 13 14 c6 -5 13 -8 13 -14 c0 -7 -10 -9 -13 -3z" fill="#ff4d84" />
      </g>
    </svg>
  )
}

function SoonCardArt({ emoji, from, to }) {
  return (
    <div className="type-art type-art-soon" aria-hidden="true"
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <span>{emoji}</span>
    </div>
  )
}

const LINK_TYPES = [
  {
    id: 'love', emoji: '💌', title: 'Love Museum Link', active: true,
    desc: 'Scratch photos, love letters, a 3D museum to walk through together, and a propose moment at the end.',
  },
  {
    id: 'birthday', emoji: '🎂', title: 'Birthday Surprise', active: true,
    desc: 'A birthday party in a link — blow out the cake candles, scratch photos, open wishes and a gift, and pop balloons full of lovely words.',
  },
  {
    id: 'friendship', emoji: '🤝', title: 'Friendship Link', active: true,
    desc: 'A fun surprise for your best friend — memory lane, inside jokes, a friendship meter game, an official certificate and a high-five.',
  },
  {
    id: 'anniversary', emoji: '💍', title: 'Anniversary Link', active: true,
    desc: 'Celebrate your years together — a days-together counter, love notes, your story timeline and a vow hidden inside a heart.',
  },
]

const valentineTypeOf = (type) => VALENTINE_TYPES.find((t) => t.type === type) || null
const seasonalTypeOf = (type) => SEASONAL_TYPES.find((t) => t.type === type) || null
const ALL_SPECIAL_TYPES = [...SEASONAL_TYPES, ...VALENTINE_TYPES]

// Date badge text for a Valentine Week card ("Feb 7" … "Feb 14"). Accepts a
// ready-made label or an ISO date, whichever VALENTINE_TYPES provides.
const valentineDateLabel = (date) => {
  if (typeof date !== 'string' || !date.trim()) return ''
  const iso = date.trim().match(/^\d{4}-(\d{2})-(\d{2})/)
  if (iso) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${months[Number(iso[1]) - 1] || ''} ${Number(iso[2])}`.trim()
  }
  return date.trim()
}

// Dashboard comes first after login: choose a link type, see your drafts.
export function DashboardPage({ account, basePath, navigate, onCreate, onOpenDraft }) {
  const { user, signOut } = account
  const isAdmin = useIsAdmin(account)
  const out = async () => { await signOut(); navigate('/login', { replace: true }) }
  return (
    <PageShell>
      <div className="creator-card glass flow-card flow-dashboard">
        <div className="flow-head">
          <div>
            <h1 style={{ fontSize: '1.9rem', margin: 0 }}>Your Dashboard 💖</h1>
            <p className="account-copy" style={{ margin: '.35rem 0 0' }}>
              👋 {displayName(user)}{user?.email ? ` · ${user.email}` : ''}
            </p>
          </div>
          <span className="account-actions">
            {isAdmin && (
              <button type="button" className="btn btn-ghost account-btn"
                onClick={() => navigate('/admin')}>🛡️ Admin</button>
            )}
            <button type="button" className="btn btn-ghost account-btn" onClick={out}>Sign out</button>
          </span>
        </div>

        <h2 className="flow-section">Create a link</h2>
        <p className="account-copy">Choose what kind of surprise you want to make.</p>
        <div className="type-grid">
          {LINK_TYPES.map((t) => (
            <button key={t.id} type="button" disabled={!t.active}
              className={'type-card' + (t.active ? '' : ' type-soon')}
              onClick={() => t.active && onCreate(t.id)}>
              {t.id === 'love'
                ? <MuseumCardArt />
                : t.id === 'birthday'
                  ? <BirthdayCardArt />
                  : t.id === 'friendship'
                    ? <FriendshipCardArt />
                    : t.id === 'anniversary'
                      ? <AnniversaryCardArt />
                      : <SoonCardArt emoji={t.emoji} from={t.from} to={t.to} />}
              <b>{t.emoji} {t.title}</b>
              <small>{t.desc}</small>
              {t.active
                ? <span className="type-cta">Create →</span>
                : <span className="type-badge">Coming soon</span>}
            </button>
          ))}
        </div>

        <h2 className="flow-section">Christmas &amp; New Year 🎄</h2>
        <p className="account-copy">The festive season is here — a snowy Christmas tree and a sky full of New Year fireworks, ready to send.</p>
        <div className="type-grid">
          {SEASONAL_TYPES.map((t) => (
            <button key={t.type} type="button" className="type-card"
              onClick={() => onCreate(t.type)}>
              <SeasonalCardArt type={t.type} />
              <span className="type-badge" style={{ marginTop: 0, alignSelf: 'flex-start' }}>
                📅 {t.date}
              </span>
              <b>{t.emoji} {t.name}</b>
              <small>{t.desc}</small>
              <span className="type-cta">Create →</span>
            </button>
          ))}
        </div>

        <h2 className="flow-section">Valentine Week 💘</h2>
        <p className="account-copy">Eight days of love, February 7 to 14 — pick a day and make a surprise for your special someone.</p>
        <div className="type-grid">
          {VALENTINE_TYPES.map((t) => (
            <button key={t.type} type="button" className="type-card"
              onClick={() => onCreate(t.type)}>
              <ValentineCardArt type={t.type} />
              {valentineDateLabel(t.date) && (
                <span className="type-badge" style={{ marginTop: 0, alignSelf: 'flex-start' }}>
                  📅 {valentineDateLabel(t.date)}
                </span>
              )}
              <b>{t.emoji} {t.name}</b>
              <small>{t.desc}</small>
              <span className="type-cta">Create →</span>
            </button>
          ))}
        </div>

        <h2 className="flow-section" id="drafts">📁 My drafts</h2>
        <p className="account-copy">Your saved designs — open one, edit it, and when it is ready, publish it and send the link.</p>
        <DraftList account={account} basePath={basePath} onOpen={onOpenDraft} />
      </div>
    </PageShell>
  )
}

// ---------- drafts (romantic_sites) ----------
const draftTitle = (design) => {
  const name = design?.name?.trim()
  if (design?.type === 'birthday') return name ? `🎂 Birthday for ${name}` : '🎂 Birthday draft'
  if (design?.type === 'friendship') return name ? `🤝 Friendship for ${name}` : '🤝 Friendship draft'
  if (design?.type === 'anniversary') return name ? `💍 Anniversary for ${name}` : '💍 Anniversary draft'
  const seasonal = seasonalTypeOf(design?.type)
  if (seasonal) return name ? `${seasonal.emoji} ${seasonal.name} for ${name}` : `${seasonal.emoji} ${seasonal.name} draft`
  const valentine = valentineTypeOf(design?.type)
  if (valentine) return name ? `${valentine.emoji} ${valentine.name} for ${name}` : `${valentine.emoji} ${valentine.name} draft`
  return name ? `Surprise for ${name}` : 'Untitled draft'
}
export const TYPE_BADGES = {
  love: '💌 Love Museum', birthday: '🎂 Birthday',
  friendship: '🤝 Friendship', anniversary: '💍 Anniversary',
  ...Object.fromEntries(ALL_SPECIAL_TYPES.map((t) => [t.type, `${t.emoji} ${t.name}`])),
}
export const draftType = (draft) =>
  ['birthday', 'friendship', 'anniversary',
    ...ALL_SPECIAL_TYPES.map((t) => t.type)].includes(draft?.content?.design?.type)
    ? draft.content.design.type : 'love'

const designBytes = (design) => new Blob([JSON.stringify(design || {})]).size

export async function saveDraft(account, { id, design, published }) {
  const client = account.client.current
  if (!client || !account.user) throw new Error('Please log in first, then your draft can be saved.')
  const bytes = designBytes(design)
  if (bytes > 9 * 1024 * 1024) {
    throw new Error('This draft is too large (the photos/music are too big) — please use a smaller music file or fewer photos, then save again.')
  }
  const content = { design, ...(published || {}) }
  const row = { title: draftTitle(design), content, updated_at: new Date().toISOString() }
  if (published?.publishedId) row.is_published = true
  let data
  if (id) {
    const res = await client.from('romantic_sites')
      .update(row).eq('id', id).select('id,title,content,is_published,updated_at').single()
    if (res.error) throw new Error('Could not save the draft: ' + res.error.message)
    data = res.data
  } else {
    const slug = 'draft-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
    const res = await client.from('romantic_sites')
      .insert({ ...row, owner_id: account.user.id, slug })
      .select('id,title,content,is_published,updated_at').single()
    if (res.error) throw new Error('Could not save the draft: ' + res.error.message)
    data = res.data
  }
  logActivity(client, account.user, published?.publishedId ? 'publish_link' : 'save_draft', {
    type: ['birthday', 'friendship', 'anniversary',
      ...ALL_SPECIAL_TYPES.map((t) => t.type)].includes(design?.type) ? design.type : 'love',
    draftId: data.id,
    title: data.title,
    recipient: design?.name || '',
    ...(published?.publishedId
      ? { publishedId: published.publishedId, publishedLink: published.publishedLink || '' }
      : {}),
  })
  return { draft: data, big: bytes > 2.5 * 1024 * 1024 }
}

export function DraftList({ account, basePath, onOpen }) {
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
    if (err) setError('Could not load drafts: ' + err.message)
    else setDrafts(data || [])
  }, [account.client])

  useEffect(() => { load() }, [load])

  const remove = async (draft) => {
    if (!window.confirm(`Delete the draft "${draft.title}"? This cannot be undone.`)) return
    setBusyId(draft.id); setError('')
    const { error: err } = await account.client.current
      .from('romantic_sites').delete().eq('id', draft.id)
    if (err) setError('Could not delete: ' + err.message)
    else {
      setDrafts((d) => (d || []).filter((x) => x.id !== draft.id))
      logActivity(account.client.current, account.user, 'delete_draft',
        { draftId: draft.id, title: draft.title })
    }
    setBusyId('')
  }

  const publish = async (draft) => {
    const design = draft.content?.design
    if (!design?.name?.trim() || (hasSpecialKey(design?.type) && !design?.password?.trim())) {
      setError(hasSpecialKey(design?.type)
        ? 'Before publishing, open the draft and add a name and special key.'
        : 'Before publishing, open the draft and add a name.')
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
      if (!res.ok || !data.id) throw new Error(data.error || 'Could not create the link.')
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
    <div className="draft-wrap">
        {error && <p className="creator-error" role="alert">{error}</p>}
        {drafts === null && !error && <p className="account-copy">Loading drafts…</p>}
        {drafts !== null && drafts.length === 0 && (
          <p className="account-copy">No drafts yet. Create a link from the cards above and tap “Save draft” inside it 💖</p>
        )}
        <div className="draft-list">
          {(drafts || []).map((draft) => {
            const link = draft.content?.publishedLink
            const when = draft.updated_at
              ? new Date(draft.updated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
              : ''
            return (
              <div className="draft-item" key={draft.id}>
                <div className="draft-head">
                  <b>{draft.title}</b>
                  <span className="draft-badge draft-type-badge">
                    {TYPE_BADGES[draftType(draft)]}
                  </span>
                  {draft.is_published && link
                    ? <span className="draft-badge">Live 💖</span>
                    : <span className="draft-badge draft-badge-dim">Draft</span>}
                </div>
                {when && <small className="draft-when">Last edited: {when}</small>}
                {link && <div className="result-link draft-link">{link}</div>}
                <div className="draft-actions">
                  <button type="button" className="btn btn-ghost account-btn"
                    onClick={() => onOpen(draft)}>✏️ Open</button>
                  <button type="button" className="btn btn-ghost account-btn"
                    disabled={busyId === draft.id} onClick={() => publish(draft)}>
                    {busyId === draft.id ? 'Publishing…' : link ? '🔁 Create new link' : '🚀 Publish'}
                  </button>
                  {link && (
                    <>
                      <button type="button" className="btn btn-ghost account-btn" onClick={() => copy(draft)}>
                        {copiedId === draft.id ? '✅ Copied' : '📋 Copy'}
                      </button>
                      <a className="btn btn-ghost account-btn" style={{ textDecoration: 'none' }}
                        target="_blank" rel="noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(
                          draftType(draft) === 'birthday'
                            ? `Happy Birthday! 🎂 I made a little surprise for you 🎉\n${link}\nYou will find the hint at the gate… 😉`
                            : draftType(draft) === 'friendship'
                              ? `Hey! 🤝 I made a little surprise for my favourite human ⭐\n${link}`
                              : draftType(draft) === 'anniversary'
                                ? `Happy Anniversary! 💖 I made a little surprise for you 🌹\n${link}\nYou will find the hint at the gate… 😉`
                                : draftType(draft) === 'christmas'
                                  ? `Merry Christmas! 🎄 I made a little surprise for you 🎁\n${link}`
                                  : draftType(draft) === 'new-year'
                                    ? `Happy New Year! 🎆 I made a little surprise for you ✨\n${link}`
                                    : valentineTypeOf(draftType(draft))
                                  ? `Happy ${valentineTypeOf(draftType(draft)).name}! ${valentineTypeOf(draftType(draft)).emoji} I made a little surprise for you 💘\n${link}`
                                  : `I have a little surprise for you 💖\n${link}\nYou will find the hint at the gate… 😉`)}`}>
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
  )
}
