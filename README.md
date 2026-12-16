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
