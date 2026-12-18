// Admin panel (/admin): who logged in, who is doing what, all drafts,
// and granting admin to other emails from the web.
//
// Security is enforced in Supabase (supabase/admin.sql): is_admin()
// RLS policies guard admins/activity_log reads and the all-drafts view.
// This page only renders what RLS lets the signed-in user read.
// Bootstrap admin: saqibbhai1201@gmail.com (see account.jsx).
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  PageShell, BOOTSTRAP_ADMIN_EMAIL, isBootstrapAdmin, checkIsAdmin, logActivity,
} from './account'
import { hasSpecialKey } from './config'

const ACTION_LABELS = {
  login: '🔐 Logged in',
  save_draft: '💾 Saved a draft',
  delete_draft: '🗑️ Deleted a draft',
  publish_link: '🚀 Published a link',
  generate_link: '💌 Generated a link',
  admin_grant: '🛡️ Granted admin',
  admin_revoke: '🛡️ Removed admin',
}
const actionLabel = (a) => ACTION_LABELS[a] || a

const fmtWhen = (iso) => (iso
  ? new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })
  : '')

function detailText(detail) {
  if (!detail || typeof detail !== 'object') return ''
  const bits = []
  if (detail.title) bits.push(detail.title)
  if (detail.recipient) bits.push(`for ${detail.recipient}`)
  if (detail.provider) bits.push(`via ${detail.provider}`)
  if (detail.targetEmail) bits.push(detail.targetEmail)
  if (detail.publishedLink) bits.push(detail.publishedLink)
  return bits.join(' · ')
}

export function AdminPage({ account, navigate }) {
  const [status, setStatus] = useState('checking') // checking|denied|setup|ready
  const [tab, setTab] = useState('activity')
  const [search, setSearch] = useState('')
  const [activity, setActivity] = useState([])
  const [drafts, setDrafts] = useState([])
  const [admins, setAdmins] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newAdmin, setNewAdmin] = useState('')
  const [busy, setBusy] = useState(false)
  const [copiedKeyId, setCopiedKeyId] = useState('')

  const load = useCallback(async () => {
    const client = account.client.current
    if (!client || !account.user) { setStatus('denied'); return }
    setError('')
    const admin = await checkIsAdmin(client, account.user)
    if (admin === false) { setStatus('denied'); return }
    if (admin === null && !isBootstrapAdmin(account.user)) { setStatus('setup'); return }

    const [act, dr, ad] = await Promise.all([
      client.from('activity_log')
        .select('id,user_id,email,action,detail,created_at')
        .order('created_at', { ascending: false }).limit(500),
      // Only small fields from content — never pull photo/music data URLs
      client.from('romantic_sites')
        .select('id,title,is_published,updated_at,owner_id,'
          + 'publishedLink:content->>publishedLink,'
          + 'recipient:content->design->>name,'
          + 'creator:content->design->>creatorName,'
          + 'designType:content->design->>type,'
          + 'specialKey:content->design->>password')
        .order('updated_at', { ascending: false }).limit(500),
      client.from('admins').select('email,added_by,created_at')
        .order('created_at', { ascending: true }),
    ])
    // Tables missing (admin.sql not run yet) -> friendly setup notice
    if (act.error || ad.error) { setStatus('setup'); return }
    setActivity(act.data || [])
    setDrafts(dr.error ? [] : (dr.data || []))
    if (dr.error) setError('Could not load drafts: ' + dr.error.message)
    setAdmins(ad.data || [])
    setStatus('ready')
  }, [account.client, account.user])

  useEffect(() => { load() }, [load])

  const q = search.trim().toLowerCase()
  const match = (...vals) => !q || vals.some((v) => String(v || '').toLowerCase().includes(q))

  // owner_id -> email, learned from the activity log
  const emailByUserId = useMemo(() => {
    const map = {}
    for (const a of activity) if (a.user_id && a.email) map[a.user_id] = a.email
    return map
  }, [activity])

  const users = useMemo(() => {
    const by = {}
    for (const a of activity) {
      if (!a.email) continue
      const u = by[a.email] ||= {
        email: a.email, first: a.created_at, last: a.created_at,
        logins: 0, actions: 0, name: '',
      }
      u.actions += 1
      if (a.action === 'login') {
        u.logins += 1
        if (a.detail?.name) u.name = a.detail.name
      }
      if (a.created_at < u.first) u.first = a.created_at
      if (a.created_at > u.last) u.last = a.created_at
    }
    const draftCount = {}
    for (const d of drafts) {
      const email = emailByUserId[d.owner_id]
      if (email) draftCount[email] = (draftCount[email] || 0) + 1
    }
    return Object.values(by)
      .map((u) => ({ ...u, drafts: draftCount[u.email] || 0 }))
      .sort((a, b) => (a.last < b.last ? 1 : -1))
  }, [activity, drafts, emailByUserId])

  const stats = useMemo(() => ({
    users: users.length,
    logins: activity.filter((a) => a.action === 'login').length,
    drafts: drafts.length,
    published: drafts.filter((d) => d.is_published || d.publishedLink).length,
  }), [users, activity, drafts])

  const addAdmin = async (e) => {
    e.preventDefault()
    const email = newAdmin.trim().toLowerCase()
    setError(''); setNotice('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (admins.some((a) => a.email.toLowerCase() === email)) {
      setError(`${email} is already an admin.`)
      return
    }
    setBusy(true)
    const { error: err } = await account.client.current.from('admins')
      .insert({ email, added_by: account.user.email })
    setBusy(false)
    if (err) { setError('Could not add admin: ' + err.message); return }
    logActivity(account.client.current, account.user, 'admin_grant', { targetEmail: email })
    setNewAdmin('')
    setNotice(`${email} is now an admin 🛡️ They will see the Admin button on their dashboard after logging in.`)
    load()
  }

  const removeAdmin = async (email) => {
    if (email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) return
    if (!window.confirm(`Remove admin access for ${email}?`)) return
    setError(''); setNotice(''); setBusy(true)
    const { error: err } = await account.client.current.from('admins')
      .delete().eq('email', email)
    setBusy(false)
    if (err) { setError('Could not remove admin: ' + err.message); return }
    logActivity(account.client.current, account.user, 'admin_revoke', { targetEmail: email })
    setNotice(`Admin access removed for ${email}.`)
    load()
  }

  const head = (
    <div className="flow-head">
      <div>
        <h1 style={{ fontSize: '1.9rem', margin: 0 }}>🛡️ Admin Panel</h1>
        <p className="account-copy" style={{ margin: '.35rem 0 0' }}>
          Signed in as {account.user?.email}
        </p>
      </div>
      <span className="account-actions">
        <button type="button" className="btn btn-ghost account-btn"
          onClick={() => navigate('/dashboard')}>← Dashboard</button>
        {status === 'ready' && (
          <button type="button" className="btn btn-ghost account-btn" onClick={load}>↻ Refresh</button>
        )}
      </span>
    </div>
  )

  if (status === 'checking') {
    return (
      <PageShell>
        <div className="creator-card glass flow-card flow-dashboard">
          {head}
          <p className="account-copy">Checking your admin access…</p>
        </div>
      </PageShell>
    )
  }

  if (status === 'denied') {
    return (
      <PageShell>
        <div className="creator-card glass flow-card" data-testid="admin-denied">
          <div className="account-heart">🛡️</div>
          <h1 style={{ fontSize: '1.7rem' }}>Admins only</h1>
          <p className="account-copy">
            This page is only for admins. You are signed in as{' '}
            <b>{account.user?.email || 'a guest'}</b>, and this email does not
            have admin access yet. Please ask an admin to grant it.
          </p>
          <button type="button" className="btn account-submit"
            onClick={() => navigate('/dashboard')}>← Back to dashboard</button>
        </div>
      </PageShell>
    )
  }

  if (status === 'setup') {
    return (
      <PageShell>
        <div className="creator-card glass flow-card flow-dashboard" data-testid="admin-setup">
          {head}
          <h2 className="flow-section">One-time setup needed</h2>
          <p className="account-copy">
            The admin tables are not created in Supabase yet. To switch the
            admin panel on:
          </p>
          <ol className="admin-steps">
            <li>Open your Supabase project → <b>SQL Editor</b></li>
            <li>Copy everything from <b>supabase/admin.sql</b> in the Babu repo</li>
            <li>Paste it in a new query and tap <b>Run</b></li>
            <li>Come back here and tap Refresh</li>
          </ol>
          <p className="account-copy">
            Until then the rest of the site works normally — only this panel
            and activity logging stay off.
          </p>
          <button type="button" className="btn account-submit" onClick={load}>↻ Refresh</button>
        </div>
      </PageShell>
    )
  }

  const shownActivity = activity.filter((a) => match(a.email, a.action, detailText(a.detail)))
  const shownUsers = users.filter((u) => match(u.email, u.name))
  const shownDrafts = drafts.filter((d) =>
    match(d.title, d.recipient, d.creator, d.designType, emailByUserId[d.owner_id], d.publishedLink))

  return (
    <PageShell>
      <div className="creator-card glass flow-card flow-dashboard admin-card" data-testid="admin-panel">
        {head}

        <div className="admin-stats">
          <div className="admin-stat"><b>{stats.users}</b><small>Users seen</small></div>
          <div className="admin-stat"><b>{stats.logins}</b><small>Logins</small></div>
          <div className="admin-stat"><b>{stats.drafts}</b><small>Drafts</small></div>
          <div className="admin-stat"><b>{stats.published}</b><small>Published links</small></div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          {[['activity', '🕘 Activity'], ['users', '👥 Users'],
            ['drafts', '📁 All drafts'], ['admins', '🛡️ Admins']].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id}
              className={'admin-tab' + (tab === id ? ' active' : '')}
              onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {tab !== 'admins' && (
          <label className="field admin-search">
            <span>Search by email</span>
            <input type="search" value={search} placeholder="Type an email to filter…"
              onChange={(e) => setSearch(e.target.value)} />
          </label>
        )}

        {error && <p className="creator-error" role="alert">{error}</p>}
        {notice && <p className="account-note" role="status">{notice}</p>}

        {tab === 'activity' && (
          <div className="admin-list">
            {shownActivity.length === 0 && (
              <p className="account-copy">No activity yet. Logins, draft saves and published links will appear here.</p>
            )}
            {shownActivity.map((a) => (
              <div className="admin-row" key={a.id}>
                <div className="admin-row-main">
                  <b>{actionLabel(a.action)}</b>
                  <small>{a.email || 'unknown'}</small>
                  {detailText(a.detail) && <small className="admin-detail">{detailText(a.detail)}</small>}
                </div>
                <small className="admin-when">{fmtWhen(a.created_at)}</small>
              </div>
            ))}
          </div>
        )}

        {tab === 'users' && (
          <div className="admin-list">
            {shownUsers.length === 0 && (
              <p className="account-copy">No users seen yet. When someone logs in, they will appear here.</p>
            )}
            {shownUsers.map((u) => (
              <div className="admin-row" key={u.email}>
                <div className="admin-row-main">
                  <b>{u.email}</b>
                  {u.name && <small>{u.name}</small>}
                  <small className="admin-detail">
                    {u.logins} login{u.logins === 1 ? '' : 's'} · {u.drafts} draft{u.drafts === 1 ? '' : 's'} · {u.actions} actions
                  </small>
                  <small className="admin-detail">First seen {fmtWhen(u.first)} · Last seen {fmtWhen(u.last)}</small>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'drafts' && (
          <div className="admin-list">
            {shownDrafts.length === 0 && (
              <p className="account-copy">No drafts yet.</p>
            )}
            {shownDrafts.map((d) => (
              <div className="admin-row" key={d.id}>
                <div className="admin-row-main">
                  <b>{d.title}</b>
                  <small>
                    Owner: {emailByUserId[d.owner_id] || 'unknown (no activity logged yet)'}
                    {d.creator ? ` · Made by ${d.creator}` : ''}
                    {d.recipient ? ` · For ${d.recipient}` : ''}
                  </small>
                  {d.publishedLink && (
                    <small className="admin-detail">
                      <a href={d.publishedLink} target="_blank" rel="noreferrer">{d.publishedLink}</a>
                    </small>
                  )}
                  {hasSpecialKey(d.designType || 'love') ? (
                    <small className="admin-detail admin-key">
                      🔑 Special key: <b>{d.specialKey || '—'}</b>
                      {d.specialKey && (
                        <button type="button" className="btn btn-ghost account-btn admin-key-copy"
                          onClick={async () => {
                            try { await navigator.clipboard.writeText(d.specialKey) } catch { /* key dikh raha hai */ }
                            setCopiedKeyId(d.id)
                            setTimeout(() => setCopiedKeyId(''), 2500)
                          }}>
                          {copiedKeyId === d.id ? '✅ Copied' : '📋 Copy key'}
                        </button>
                      )}
                    </small>
                  ) : (
                    <small className="admin-detail">🔓 No key (opens directly)</small>
                  )}
                </div>
                <span className="admin-row-side">
                  {d.is_published || d.publishedLink
                    ? <span className="draft-badge">Live 💖</span>
                    : <span className="draft-badge draft-badge-dim">Draft</span>}
                  <small className="admin-when">{fmtWhen(d.updated_at)}</small>
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'admins' && (
          <div>
            <p className="account-copy">
              Admins can open this panel, see activity and all drafts, and
              grant admin to others. The main admin ({BOOTSTRAP_ADMIN_EMAIL})
              can never be removed.
            </p>
            <form className="admin-add" onSubmit={addAdmin}>
              <label className="field">
                <span>Make this email an admin</span>
                <input type="email" value={newAdmin} required
                  placeholder="friend@example.com"
                  onChange={(e) => setNewAdmin(e.target.value)} />
              </label>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? 'Adding…' : '🛡️ Make admin'}
              </button>
            </form>
            <div className="admin-list">
              {admins.map((a) => {
                const main = a.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL
                return (
                  <div className="admin-row" key={a.email}>
                    <div className="admin-row-main">
                      <b>{a.email}</b>
                      <small className="admin-detail">
                        {main ? 'Main admin' : `Added by ${a.added_by || 'unknown'}`}
                        {a.created_at ? ` · ${fmtWhen(a.created_at)}` : ''}
                      </small>
                    </div>
                    {main
                      ? <span className="draft-badge">Main</span>
                      : (
                        <button type="button" className="btn btn-ghost account-btn draft-delete"
                          disabled={busy} onClick={() => removeAdmin(a.email)}>
                          Remove
                        </button>
                      )}
                  </div>
                )
              })}
              {!admins.some((a) => a.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) && (
                <div className="admin-row">
                  <div className="admin-row-main">
                    <b>{BOOTSTRAP_ADMIN_EMAIL}</b>
                    <small className="admin-detail">Main admin</small>
                  </div>
                  <span className="draft-badge">Main</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PageShell>
  )
}
