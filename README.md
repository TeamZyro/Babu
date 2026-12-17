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
  final message — then "Link Generate Karo" creates a short `/s/<id>` link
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
`feature/supabase-auth-foundation` ka login/dashboard live Creator ke saath
joda gaya hai, apne tareeke se:
- Recipient `/s/<id>` public hai, login nahi mangta — bilkul pehle jaisa.
- Creator guest mode me pehle jaisa chalta hai. Upar account bar se login
  (Google OAuth ya email/password) karne par "Mere drafts" milta hai:
  design draft me save karo, baad me khol kar badlo, publish karke wahi
  `/s/<id>` short link banao (Copy + WhatsApp).
- Drafts Supabase `romantic_sites` table me owner-private (RLS) rehte hain;
  `content = { design, publishedId, publishedLink }`.
- Runtime config: `GET /api/config` server env `SUPABASE_URL` +
  `SUPABASE_ANON_KEY` (publishable key, public-safe) deta hai. Env na ho to
  login button "Login abhi setup ho raha hai" dikhata hai, guest unaffected.
- Activation: (1) Supabase SQL Editor me `supabase/schema.sql` chalao
  (`publishing.sql` / `builder-storage.sql` feature branch ke hain, abhi
  zaroori nahi), (2) hosting env me `SUPABASE_ANON_KEY` rakho (`SUPABASE_URL` branch wale
  project par default hai, env se override ho sakta hai), (3) Supabase Auth me Email + Google provider on karo aur URL
  Configuration me site URL (hosting prefix ke saath) allow karo.
