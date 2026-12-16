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

 
## Supabase authentication setup

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` to your Supabase project URL.
3. Set `VITE_SUPABASE_ANON_KEY` to the Supabase publishable key. Never use a service-role/secret key in frontend variables.
4. Install dependencies with `npm install`, then run `npm run dev`.
5. In Supabase Auth, enable Email and Google providers. For Google OAuth, add the Supabase callback URL shown in the Google provider settings to the Google Cloud OAuth client's authorized redirect URIs.
6. In Supabase Authentication > URL Configuration, allow your local development URL and the deployed website URL.
7. Run `supabase/schema.sql` in the Supabase SQL Editor to create owner-private website draft storage with Row Level Security.

The current branch adds Google OAuth, email/password sign-in and sign-up, session persistence, sign-out, and a starter authenticated workspace. The original Barnali romantic template remains available from the workspace. Website editing, media upload, public publishing, and visitor-password verification are not implemented yet.


## Website maker (builder phase)

After signing in, the dashboard lets an account create, edit, and delete private romantic website drafts. The editor currently supports names, relationship type, title, opening message, special date, five visual themes, photo uploads, audio uploads, and a style preview. Draft content is saved to the signed-in owner's `romantic_sites` row.

### One-time media storage setup

After running `supabase/schema.sql`, run `supabase/builder-storage.sql` in Supabase Dashboard > SQL Editor. This creates a private `romantic-media` bucket and owner-scoped Storage policies. The editor uploads files under the authenticated user's UID and uses short-lived signed URLs for previews.

### Current limitations

- Drafts and media are private; public share links are not active yet.
- Visitor password protection is intentionally not stored in browser code. Before publishing, add server-side password hashing/verification and a controlled public read endpoint (for example, a Supabase Edge Function).
- The original Barnali template remains available as a separate preview and has not been replaced by the builder.
- Configure `.env.local` locally from `.env.example`; never commit it.

Current Supabase project: `Babu` in TeamZyro's Org (Mumbai), ref `haegsvgjzfwnhbyganms`.
The old project is no longer used. Database setup SQL is in `supabase/schema.sql`,
`supabase/publishing.sql` and `supabase/builder-storage.sql` (run all three once in the
SQL Editor for a fresh project). The `romantic-site` Edge Function must be deployed
with JWT verification off. Frontend env: `VITE_SUPABASE_URL=https://haegsvgjzfwnhbyganms.supabase.co`
and `VITE_SUPABASE_ANON_KEY` set to the project's publishable key.
