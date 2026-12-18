// ============================================================
//  EDIT EVERYTHING HERE. Nothing else needs to change.
// ============================================================
// NOTE: a frontend-only password is NOT real security. It is visible
// to anyone who inspects the site's JavaScript. See README.md.

const config = {
  type: 'love', // 'love' | 'birthday' | 'friendship' | 'anniversary' |
  // Valentine Week: 'rose-day' | 'propose-day' | 'chocolate-day' |
  // 'teddy-day' | 'promise-day' | 'hug-day' | 'kiss-day' | 'valentine-day'
  name: 'Babu',
  creatorName: '', // sender ka naam — museum chat me yahi dikhta hai
  password: '1310',
  hint: '',
  signOff: 'Only Yours.',
  // Birthday Surprise fields
  age: '',
  birthdayDate: '',
  theme: 'pink-gold',
  welcomeMessage: '',
  giftMessage: '',
  // Friendship / Anniversary fields
  sinceDate: '',
  promiseMessage: '',
  years: '',
  togetherSince: '',
  vowMessage: '',
  milestones: [],
  quiz: [], // 3D game questions (friendship / anniversary)
  // Valentine Week fields (defaults; any other extra string/number/boolean
  // or note-card fields a Valentine creator saves are preserved generically
  // by applyDesign below, so new fields need no config change)
  roseColour: '',
  accessory: '',
  promiseText: '',
  proposalText: '',
  chocolateType: '',
  hugMessage: '',
  kissMessage: '',
  notes: [],
  // Extra fields the Valentine Week creators actually save
  roseColor: '',
  roseCount: '',
  proposalPlace: '',
  ringStyle: '',
  chocolateFlavour: '',
  chocolateCount: '',
  teddyAccessory: '',
  teddyName: '',
  promiseTitle: '',
  promiseDate: '',
  hugStyle: '',
  hugPlace: '',
  kissStyle: '',
  kissTarget: '',
  valentinePlan: '',
  valentinePlace: '',
  // Christmas / New Year fields
  treeStyle: '',
  ornamentCount: '',
  newYear: '',
  fireworkCount: '',

  // Put images in /public/photos and use paths like '/photos/1.jpg'.
  // Leave src empty to show a "your photo goes here" placeholder.
  photos: [
    { src: '', caption: 'Add your caption', date: '', note: '' },
    { src: '', caption: 'Add your caption', date: '', note: '' },
    { src: '', caption: 'Add your caption', date: '', note: '' },
    { src: '', caption: 'Add your caption', date: '', note: '' },
    { src: '', caption: 'Add your caption', date: '', note: '' },
    { src: '', caption: 'Add your caption', date: '', note: '' }
  ],

  // Background music preset chosen by the creator; autoplays on the
  // recipient's first tap/key submit. One of: piano, musicbox, violin, lofi, none.
  musicPreset: 'piano',
  musicFile: '', // creator-uploaded audio data URL; overrides preset
  musicName: '',

  // ISO format, e.g. '2027-01-20T18:30:00'. Empty = no date shown.
  meetingDate: '',

  letters: [
    { title: 'Open when you miss me', body: "I miss you too, probably more than I know how to say.\n\nDistance is just a number that tries to be dramatic. Close your eyes for a second and picture me sitting next to you, annoying you with some silly joke.\n\nI'm only a message away, and every day brings us a little closer to the next time we're together. Hold on to that, okay?" },
    { title: "Open when you're sad", body: "Come here. Take a slow breath.\n\nYou don't have to be strong or explain anything right now. It's okay to be sad. You're allowed to feel it, and I'm not going anywhere.\n\nThis feeling will pass, and until it does I'll be right here, loving you quietly. You are so much more than a bad day." },
    { title: "Open when you're angry with me", body: "Okay, I probably messed up. I'm sorry.\n\nYou have every right to be upset, and I want to listen properly, not defend myself. Please take whatever time you need.\n\nBut when you're ready, remember that I'm on your side, even when I get things wrong. I'd always rather fix it with you than win without you." },
    { title: 'Open when you need a hug', body: "Imagine my arms wrapped around you, tight and warm, the kind of hug that makes everything go quiet.\n\nStay like that for a while. Let your shoulders relax.\n\nWhenever I can, I'll give you the real thing. For now, take this one, with all my love." },
    { title: 'Open when you feel lonely', body: "You may feel alone right now, but you are not.\n\nSomeone out here thinks about you all the time, smiles at your name, and is always rooting for you.\n\nYou matter to me more than you realize. Send me a message, even just a heart, and I'll be there." },
    { title: 'Open when you want to smile', body: "Smile! Yes, right now. Even a tiny one.\n\nThink of something silly we laughed about. Or just remember that you're loved, that you're wonderful, and that someone is very lucky to have you.\n\nThere it is. That's the smile I love most." },
    { title: 'Open when you want to know how much I love you', body: "More than I can fit into words, and I've tried.\n\nI love the way you care about people, the way you make ordinary days feel softer, and the way being with you feels like home.\n\nIf love could be measured, I'd run out of numbers. So just know this: it's a lot, and it's yours." }
  ],

  reasonsCompleteMessage: "That's 100, and I could keep going forever.",

  reasons: [
    "Your smile makes my whole day better.","You laugh with your whole heart.","You care about the people you love.","You're beautiful inside and out.","Your voice is my favourite sound.",
    "You make ordinary moments special.","You're kind, even when it's hard.","You make me want to be better.","Talking to you feels like home.","You listen when I need it most.",
    "You're stronger than you think.","Your cute little habits make me smile.","You make me feel understood.","You bring calm into my chaos.","You're always you, and that's perfect.",
    "Your eyes say so much.","You make me laugh when I'm down.","You believe in me.","You're gentle with my feelings.","You make waiting worth it.",
    "You're my favourite notification.","You're thoughtful in tiny ways.","You see the good in people.","You make me feel safe.","You're my best part of every day.",
    "Your hugs fix everything.","You make small things feel magical.","You're brave in your own quiet way.","You make me feel chosen.","You're sweet without trying.",
    "You work hard for your dreams.","You make me proud.","You have a beautiful heart.","You make silence comfortable.","Your happiness matters to me.",
    "You bring colour into my life.","You make me believe in love.","You're my favourite person to talk to.","You understand my silly side.","You forgive with kindness.",
    "You're patient with me.","You make me feel at peace.","You turn bad days around.","You're one of a kind.","You make my heart feel full.",
    "Your cuteness is unfair.","You're loyal and sincere.","You make me want to share everything.","You make time fly.","You inspire me quietly.",
    "You're my comfort place.","You make me feel lucky.","Your kindness is real.","You have the sweetest laugh.","You care about the little things.",
    "You're my favourite thought.","You make me look forward to tomorrow.","You make love feel simple.","You're perfectly imperfect.","You make me feel warm inside.",
    "You're my safe place.","You deserve every good thing.","You're my favourite hello.","You make me braver.","You're the calm after my storm.",
    "You make me smile for no reason.","You make me feel important.","You're growing every day, and I love watching.","You make me feel at home.","You're always worth the effort.",
    "You're my favourite goodnight.","You believe in good things.","You make life softer.","You're thoughtful with your words.","You're loved more than you know.",
    "You make me want to hold on.","You bring out my best side.","You're beautiful when you're quiet.","You're beautiful when you're laughing.","You make me feel like enough.",
    "You never make me feel small.","You're a wonderful listener.","You make hard days easier.","You're my dream I get to live.","You make my world brighter.",
    "You understand without many words.","You're my favourite adventure.","You make me feel loved.","You are easy to love.","You're my calm and my spark.",
    "You make me grateful every day.","You're the reason I smile at my phone.","You're a gift I never expected.","You make forever sound beautiful.","You're simply you, and that's everything.",
    "You make my heart skip.","You're my favourite person.","You're my today and my tomorrow.","I'd choose you again and again.","Because it's you, always you."
  ],

  surprise: {
    message: "Among all the beautiful things in this world, you're my favourite.",
    button: 'One More Surprise...',
    final: "My love,\n\nI don't have a grand speech.\nI just want you to know that every single day with you in my life is a gift.\n\nThank you for being you.\nI love you. Always.\n\nForever yours."
  },

  finalMessage: "I would still choose you.\nIn every lifetime, in every universe,\nthrough every beautiful and difficult moment,\nmy heart would find its way back to you.\n\nThis little world may be digital,\nbut the feelings behind it are real."
}
// Creator designs (from /s/:id links) are merged into this same object
// before the journey renders, so every component that imports cfg
// automatically shows the creator's name, photos, letters, etc.
export const VALENTINE_TYPE_IDS = ['rose-day', 'propose-day', 'chocolate-day',
  'teddy-day', 'promise-day', 'hug-day', 'kiss-day', 'valentine-day']
export const SEASONAL_TYPE_IDS = ['christmas', 'new-year']
// Special key + hint gate ONLY for these types; every other type's
// recipient link opens directly with no key.
export const KEY_TYPE_IDS = ['love', 'birthday', 'anniversary']
export const hasSpecialKey = (type) => KEY_TYPE_IDS.includes(type || 'love')

// Fields applyDesign handles explicitly; generic extra-field preservation
// below must never overwrite these (or prototype-polluting keys).
const RESERVED_DESIGN_KEYS = new Set([
  'type', 'name', 'creatorName', 'password', 'hint', 'signOff', 'age',
  'birthdayDate', 'theme', 'welcomeMessage', 'giftMessage', 'sinceDate',
  'promiseMessage', 'years', 'togetherSince', 'vowMessage', 'milestones',
  'quiz', 'photos', 'letters', 'reasons', 'music', 'musicFile', 'musicName',
  'meetingDate', 'finalMessage', 'surprise', 'reasonsCompleteMessage',
  '__proto__', 'constructor', 'prototype',
])
const VALENTINE_EXTRA_DEFAULTS = {
  roseColour: '', accessory: '', promiseText: '', proposalText: '',
  chocolateType: '', hugMessage: '', kissMessage: '', notes: [],
  roseColor: '', roseCount: '', proposalPlace: '', ringStyle: '',
  chocolateFlavour: '', chocolateCount: '', teddyAccessory: '', teddyName: '',
  promiseTitle: '', promiseDate: '', hugStyle: '', hugPlace: '',
  kissStyle: '', kissTarget: '', valentinePlan: '', valentinePlace: '',
  treeStyle: '', ornamentCount: '', newYear: '', fireworkCount: '',
}

export function applyDesign(design) {
  if (!design || typeof design !== 'object') return config
  config.type = ['birthday', 'friendship', 'anniversary', ...SEASONAL_TYPE_IDS, ...VALENTINE_TYPE_IDS]
    .includes(design.type) ? design.type : 'love'
  if (typeof design.name === 'string' && design.name.trim()) config.name = design.name.trim()
  if (design.age === '' || design.age == null) config.age = ''
  else if (Number.isFinite(Number(design.age))) config.age = Number(design.age)
  if (typeof design.birthdayDate === 'string') config.birthdayDate = design.birthdayDate.slice(0, 40)
  // Theme ids are kebab-case slugs (existing types + Valentine Week themes);
  // a pattern keeps new theme ids working without an allowlist edit here.
  if (typeof design.theme === 'string' && /^[a-z][a-z0-9-]{0,29}$/.test(design.theme)) {
    config.theme = design.theme
  }
  if (typeof design.sinceDate === 'string') config.sinceDate = design.sinceDate.slice(0, 40)
  if (typeof design.promiseMessage === 'string') config.promiseMessage = design.promiseMessage.slice(0, 500)
  if (design.years === '' || design.years == null) config.years = ''
  else if (Number.isFinite(Number(design.years))) config.years = Number(design.years)
  if (typeof design.togetherSince === 'string') config.togetherSince = design.togetherSince.slice(0, 40)
  if (typeof design.vowMessage === 'string') config.vowMessage = design.vowMessage.slice(0, 500)
  if (Array.isArray(design.milestones)) {
    config.milestones = design.milestones.slice(0, 8).map((m) => ({
      title: typeof m?.title === 'string' ? m.title : '',
      body: typeof m?.body === 'string' ? m.body : '',
    })).filter((m) => m.title || m.body)
  }
  if (Array.isArray(design.quiz)) {
    config.quiz = design.quiz.slice(0, 8).map((item) => ({
      q: typeof item?.q === 'string' ? item.q.slice(0, 160) : '',
      correct: typeof item?.correct === 'string' ? item.correct.slice(0, 120) : '',
      wrong: [0, 1].map((k) => {
        const w = Array.isArray(item?.wrong) ? item.wrong[k] : item?.['wrong' + (k + 1)]
        return typeof w === 'string' ? w.slice(0, 120) : ''
      }),
      punishment: typeof item?.punishment === 'string' ? item.punishment.slice(0, 200) : '',
      hint: typeof item?.hint === 'string' ? item.hint.slice(0, 200) : '',
    })).filter((item) => item.q && item.correct)
  } else config.quiz = []
  if (typeof design.welcomeMessage === 'string') config.welcomeMessage = design.welcomeMessage.slice(0, 500)
  if (typeof design.giftMessage === 'string') config.giftMessage = design.giftMessage.slice(0, 500)
  if (typeof design.creatorName === 'string') config.creatorName = design.creatorName.trim().slice(0, 60)
  if (hasSpecialKey(config.type)) {
    if (typeof design.password === 'string' && design.password) config.password = design.password
    if (typeof design.hint === 'string') config.hint = design.hint
  } else {
    // No-key types: ignore any key saved by older versions
    config.password = ''
    config.hint = ''
  }
  if (typeof design.signOff === 'string') config.signOff = design.signOff
  if (Array.isArray(design.photos) && design.photos.length) {
    config.photos = design.photos.slice(0, 10).map((p) => ({
      src: typeof p?.src === 'string' ? p.src : '',
      caption: typeof p?.caption === 'string' ? p.caption : '',
      date: typeof p?.date === 'string' ? p.date : '',
      note: typeof p?.note === 'string' ? p.note : '',
    }))
  }
  if (Array.isArray(design.letters) && design.letters.length) {
    config.letters = design.letters.map((l) => ({
      title: typeof l?.title === 'string' ? l.title : '',
      body: typeof l?.body === 'string' ? l.body : '',
    })).filter((l) => l.title || l.body)
  }
  if (Array.isArray(design.reasons) && design.reasons.length) {
    config.reasons = design.reasons.filter((r) => typeof r === 'string' && r.trim())
  }
  if (typeof design.music === 'string' &&
      ['piano', 'musicbox', 'violin', 'lofi', 'none'].includes(design.music)) {
    config.musicPreset = design.music
  }
  if (typeof design.musicFile === 'string' && design.musicFile.startsWith('data:audio/')) {
    config.musicFile = design.musicFile
  }
  if (typeof design.musicName === 'string') config.musicName = design.musicName.slice(0, 120)
  if (typeof design.meetingDate === 'string') config.meetingDate = design.meetingDate
  if (typeof design.finalMessage === 'string' && design.finalMessage.trim()) {
    config.finalMessage = design.finalMessage
  }
  if (design.surprise && typeof design.surprise === 'object') {
    config.surprise = { ...config.surprise, ...design.surprise }
  }
  // Valentine Week (and any future type) extra fields: reset known extras
  // to defaults, then preserve unknown extra fields safely — plain
  // strings/numbers/booleans and note-card/string lists only, capped,
  // never reserved or prototype-polluting keys, never nested objects.
  Object.assign(config, VALENTINE_EXTRA_DEFAULTS, { notes: [] })
  for (const [key, value] of Object.entries(design)) {
    if (RESERVED_DESIGN_KEYS.has(key) || !/^[a-zA-Z][a-zA-Z0-9]{0,29}$/.test(key)) continue
    if (typeof value === 'string') config[key] = value.slice(0, 2000)
    else if (typeof value === 'number' && Number.isFinite(value)) config[key] = value
    else if (typeof value === 'boolean') config[key] = value
    else if (Array.isArray(value)) {
      config[key] = value.slice(0, 12).map((item) => {
        if (typeof item === 'string') return item.slice(0, 500)
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            title: typeof item.title === 'string' ? item.title.slice(0, 120) : '',
            body: typeof item.body === 'string' ? item.body.slice(0, 3000) : '',
          }
        }
        return null
      }).filter((item) => item !== null && (typeof item === 'string' ? item.trim() : item.title || item.body))
    }
  }
  // Purane saved designs me default naam reh gaya ho sakta hai — recipient
  // ka naam hi har jagah dikhe, kisi aur ka nahi.
  const swap = (t) => typeof t === 'string' ? t.replace(/\bBarnali\b/g, config.name) : t
  config.reasons = config.reasons.map(swap)
  config.letters = config.letters.map((l) => ({ title: swap(l.title), body: swap(l.body) }))
  config.finalMessage = swap(config.finalMessage)
  config.surprise = { ...config.surprise, message: swap(config.surprise.message), final: swap(config.surprise.final) }
  if (!design.surprise && config.name && config.name !== 'Babu') {
    config.surprise.final = config.surprise.final.replace(/^My love,/, config.name + ',')
  }
  return config
}

// Companion (sender) ka display naam — kabhi recipient ka naam nahi.
export function companionDisplayName() {
  if (config.creatorName && config.creatorName.trim()) return config.creatorName.trim()
  const so = (config.signOff || '').replace(/[.!❤️\s]+$/u, '').trim()
  if (so && !/^only yours$/i.test(so) && so.toLowerCase() !== (config.name || '').toLowerCase()) return so
  return 'Your Love'
}

export default config
