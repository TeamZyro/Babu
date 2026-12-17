 Barnali's Little Love Universe

React + Vite + Tailwind + Framer Motion + Lucide. No analytics, no tracking, no third-party uploads
(the only external request is Google Fonts; remove the `<link>` in `index.html` to avoid it).

## Setup
```
npm install
npm run dev        # open the local URL on your phone or laptop
npm run build      # outputs /dist
```

## Customize (everything is in `src/config.js`)
- **Name / password / sign-off**: `name`, `password`, `signOff`
- **Photos**: put files in `public/photos/` and set `src: '/photos/1.jpg'`. Add or remove entries freely.
- **Music**: put files in `public/music/`, add `{ title, artist, src, art }` to `music.tracks`. Music never autoplays.
- **Letters / reasons / surprise / final message**: edit the text in the config.
- **Countdown**: set `meetingDate: '2027-01-20T18:30:00'`. Empty means the placeholder message shows.

## Deploying
Upload `dist/` to Netlify, Vercel or GitHub Pages.

## Privacy and security (important)
The password is checked in the browser, so it is **not real security**. Anyone who opens the
browser dev tools can find it in the JavaScript, and your photos in `public/` can be opened by
direct URL. It is fine as a cute surprise gate. If you need real privacy, use server-side
authentication (for example Netlify/Vercel password protection, Cloudflare Access, or your own backend)
and serve photos only after login.

## Journey update
- After unlocking, the site is a step-by-step journey (one surprise per screen,
  Next/Back buttons + progress dots): Welcome → Memories → Letters → Reasons →
  Gift → Countdown → 3D Museum → Forever.
- Memories are scratch cards: scratch with finger/mouse to reveal each photo
  (auto-reveals at ~45%). Empty `src` shows pretty gradient art instead.
- The 3D Love Museum (Three.js, lazy-loaded) lets the visitor pick Male/Female;
  the companion is the opposite and follows them around a museum hall with
  framed photos on the walls (real photos when `src` is set, art otherwise).
  Move with on-screen game buttons or WASD/arrow keys. At the heart arch,
  the Propose button plays a kneel → ring → kiss → final message sequence.

## Creator + short links
- `/create` (or `?create`): design a surprise in the browser — recipient
  name, special key, sign-off, up to 6 uploaded photos with captions
  (compressed client-side to ~900px JPEG), letters, reasons, meeting date,
  final message — then "Generate Link" creates a short `/s/<id>` link
  with Copy + WhatsApp share buttons.
- `/s/<id>`: recipient view. The design is fetched from the API and merged
  into the site config before the journey renders (gate, scratch photos,
  letters, museum frames all use the creator's design).
- Root `/` keeps the default site from `src/config.js` and links to `/create`.
- API (in `server.js`, suffix-matched so it also works under a hosting path
  prefix like `/harshmanjjhi/babu`):
  - `POST /api/pages` `{ design }` → `{ id, storage }` (7-char id)
  - `GET /api/pages/:id` → `{ id, design, storage }` or 404
  - `GET /api/health` → `{ ok, storage }`
- Storage: set env `MONGO_URI` and designs are saved in MongoDB (db from the
  URI, else `babu`; collection `pages`). Without `MONGO_URI`, an in-memory
  fallback is used for local testing and links die on restart
  (`storage: "memory"` in responses). Request bodies are capped at 8 MB and
  designs are validated server-side.
- Note: the special key is part of the design returned by the API and checked
  in the browser, so — like the default site — it is a cute gate, not real
  security. Anyone with the link can fetch the design.

## Account + drafts (Supabase, optional)
The login/dashboard from `feature/supabase-auth-foundation` is connected
to the live Creator, in its own way:
- The recipient `/s/<id>` page is public and does not ask for login — just like before.
- The Creator works in guest mode just like before. Logging in from the
  account bar at the top (Google OAuth or email/password) gives you
  "My drafts": save a design as a draft, open and edit it later, and
  publish it to make the same `/s/<id>` short link (Copy + WhatsApp).
- Drafts stay owner-private (RLS) in the Supabase `romantic_sites` table;
  `content = { design, publishedId, publishedLink }`.
- Runtime config: `GET /api/config` returns the server env `SUPABASE_URL` +
  `SUPABASE_ANON_KEY` (publishable key, public-safe). If the env is not set,
  the login button shows "Login is being set up", and guests are unaffected.
- Activation: (1) run `supabase/schema.sql` in the Supabase SQL Editor
  (`publishing.sql` / `builder-storage.sql` are from the feature branch and
  are not needed yet), (2) put `SUPABASE_ANON_KEY` in the hosting env
  (`SUPABASE_URL` defaults to the branch project and can be overridden via
  env), (3) turn on the Email + Google providers in Supabase Auth and allow
  the site URL (with the hosting prefix) in URL Configuration.

## Admin panel (/admin)
- Bootstrap admin: `saqibbhai1201@gmail.com` — always an admin.
- One-time setup: run `supabase/admin.sql` in the Supabase SQL Editor
  (after `supabase/schema.sql`). It creates `public.admins` and
  `public.activity_log`, the `public.is_admin()` helper, RLS policies,
  and an admin read-only view of all `romantic_sites` drafts.
- Signed-in admins see a "🛡️ Admin" button on the dashboard. The panel
  shows stats, activity (who logged in with which email, draft saves,
  published/generated links), users grouped by email, all drafts, and
  an Admins tab to grant/remove admin for other emails from the web.
  The bootstrap admin can never be removed.
- Security is enforced by RLS, not the UI: only admins can read
  `admins` / `activity_log` / all drafts; users can only insert their
  own activity rows (own user id + own JWT email). Activity logging is
  best-effort and never blocks the site; guests are not logged.
