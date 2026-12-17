// Routing that works both at the domain root (/) and under a hosting
// path prefix (e.g. AoiNetwork: /harshmanjjhi/babu, /harshmanjjhi/babu/s/abc123).
// We only look at the suffix of the pathname, never assume a fixed base.

export function parseRoute(loc = window.location) {
  const path = loc.pathname.replace(/\/+$/, '') || '/'
  const search = new URLSearchParams(loc.search)

  const share = path.match(/\/s\/([A-Za-z0-9_-]{4,32})$/)
  if (share) {
    return { mode: 'recipient', id: share[1], basePath: path.slice(0, share.index) }
  }
  const create = path.match(/\/create$/)
  if (create) {
    return { mode: 'creator', basePath: path.slice(0, create.index) }
  }
  if (search.has('create')) {
    return { mode: 'creator', basePath: path === '/' ? '' : path }
  }
  return { mode: 'home', basePath: path === '/' ? '' : path }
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
  return `${basePath}/create`
}
