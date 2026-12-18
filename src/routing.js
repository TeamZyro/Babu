// Routing that works both at the domain root (/) and under a hosting
// path prefix (e.g. AoiNetwork: /harshmanjjhi/babu, /harshmanjjhi/babu/s/abc123).
// We only look at the suffix of the pathname, never assume a fixed base.
//
// Entry flow:
//   /            -> signed in: Dashboard, signed out: Login page
//   /login       -> separate login page
//   /dashboard   -> type cards (Love Museum Link, coming-soon types) + drafts
//   /create      -> Love Museum creator (login, or ?guest=1 guest mode)
//   /create-birthday -> Birthday Surprise creator (same rules)
//   /create-friendship -> Friendship Link creator (same rules)
//   /create-anniversary -> Anniversary Link creator (same rules)
//   /create-christmas, /create-new-year -> seasonal creators (same rules)
//   /create-<type> -> Valentine Week creators (rose-day, propose-day,
//        chocolate-day, teddy-day, promise-day, hug-day, kiss-day,
//        valentine-day; same rules, mode '<type>-creator')
//   /admin       -> admin panel (signed-in admins only)
//   /s/<id>      -> recipient surprise, public, no login

export function parseRoute(loc = window.location) {
  const path = loc.pathname.replace(/\/+$/, '') || '/'
  const search = new URLSearchParams(loc.search)

  const share = path.match(/\/s\/([A-Za-z0-9_-]{4,32})$/)
  if (share) {
    return { mode: 'recipient', id: share[1], basePath: path.slice(0, share.index) }
  }
  // Valentine Week creator routes (kept as plain strings here so routing
  // never pulls in the heavier valentine.jsx bundle).
  const valentineRoutes = ['christmas', 'new-year',
    'rose-day', 'propose-day', 'chocolate-day', 'teddy-day',
    'promise-day', 'hug-day', 'kiss-day', 'valentine-day']
    .map((type) => [`/create-${type}`, `${type}-creator`])
  for (const [suffix, mode] of [...valentineRoutes, ['/create-birthday', 'birthday-creator'], ['/create-friendship', 'friendship-creator'], ['/create-anniversary', 'anniversary-creator'], ['/create', 'creator'], ['/login', 'login'], ['/dashboard', 'dashboard'], ['/admin', 'admin']]) {
    if (path.endsWith(suffix)) {
      return { mode, guest: search.get('guest') === '1', basePath: path.slice(0, -suffix.length) }
    }
  }
  if (search.has('create')) {
    return { mode: 'creator', guest: search.get('guest') === '1', basePath: path === '/' ? '' : path }
  }
  return { mode: 'home', basePath: path === '/' ? '' : path }
}

// Path for an app page under the hosting prefix, e.g.
// appPath('/harshmanjjhi/babu', '/dashboard') -> '/harshmanjjhi/babu/dashboard'
export function appPath(basePath, suffix = '') {
  return `${basePath || ''}${suffix}` || '/'
}

// Relative-to-base API URL, e.g. '' + '/api/pages' or
// '/harshmanjjhi/babu' + '/api/pages/abc123'.
export function apiUrl(basePath, suffix = '') {
  return `${basePath}/api/pages${suffix}`
}

export function shareLink(basePath, id) {
  return `${window.location.origin}${basePath}/s/${id}`
}

export function createLink(basePath) {
  return appPath(basePath, '/create')
}
