// Valentine Week link types (8): creator (shared TypeCreator) + recipient
// journey. One file, five exports: VALENTINE_TYPES, ValentineCardArt,
// ValentineCreator, VALENTINE_STEPS, ValentineScreen. Styles: the
// "Valentine Week types" section at the end of src/index.css (.vw-*).
//
// Design shape (content.design / Mongo design), per type:
//   { type: 'rose-day' | 'propose-day' | 'chocolate-day' | 'teddy-day' |
//           'promise-day' | 'hug-day' | 'kiss-day' | 'valentine-day',
//     name, creatorName, password, hint, signOff, theme,
//     welcomeMessage, photos[] (<=10, captions), letters[] (notes),
//     reasons[] (<=12), music, musicFile, musicName, finalMessage,
//     + ONE special message, stored under an existing cfg key so
//       applyDesign already copies it:
//         giftMessage    -> rose / chocolate / teddy / hug / kiss message
//         vowMessage     -> propose / valentine question message
//         promiseMessage -> promise text
//     + type extras (TypeCreator extraFields, text/number/date inputs):
//         roseColor, roseCount, proposalPlace, ringStyle,
//         chocolateFlavour, chocolateCount, teddyAccessory, teddyName,
//         promiseDate, promiseTitle, hugStyle, hugPlace,
//         kissTarget, kissStyle, valentinePlan, valentinePlace }
//
// Integration notes: config.js applyDesign must accept the 8 type
// strings above and copy the 16 extra fields onto cfg (its generic
// extra-field preservation does this); screens read cfg.<field>
// defensively and fall back to sweet defaults. Theme ids reuse the
// 12 established ids (classic-red, pink-gold, rose-gold, pearl-white,
// sunny-yellow, coral-fun, royal-purple, purple-party, sky-blue,
// mint-fresh, blue-sky, rainbow) with per-type palettes.
// NOTE: this module deliberately does NOT statically import
// birthday.jsx / typecreator.jsx — both import account.jsx, and
// account.jsx imports VALENTINE_TYPES from here for the dashboard;
// a static import would create a cycle that crashes at module init
// (account uses VALENTINE_TYPES at top level). TypeCreator is
// lazy-loaded in ValentineCreator instead, and confetti/themeVars
// are tiny local copies.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import cfg from './config'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'

// Lazy: breaks the valentine -> typecreator -> account -> valentine cycle.
const TypeCreator = lazy(() =>
  import('./typecreator').then((m) => ({ default: m.TypeCreator })))

const themeVars = (t) => ({
  '--bd-a': t.a, '--bd-b': t.b, '--bd-c': t.c, '--bd-deep': t.deep, '--bd-soft': t.soft,
})

// Local copy of birthday.jsx Confetti (same .bd-confetti CSS), so this
// module needs no static birthday.jsx import (see cycle note above).
const CONFETTI_COLORS = ['#ff5c93', '#ffd166', '#7dd3fc', '#a78bfa', '#4ade80', '#fb923c']
function VwConfetti({ n = 42, runKey = 0 }) {
  const pieces = useMemo(() => Array.from({ length: n }, (_, i) => {
    const r = (seed) => {
      const x = Math.sin(seed * 999 + runKey * 131) * 10000
      return x - Math.floor(x)
    }
    return {
      left: r(i + 1) * 100, delay: r(i + 50) * 0.9, dur: 2.6 + r(i + 90) * 2.2,
      w: 6 + r(i + 130) * 7, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 3 === 0, drift: (r(i + 170) - 0.5) * 160,
    }
  }), [n, runKey])
  return (
    <div className="bd-confetti" aria-hidden="true" key={runKey}>
      {pieces.map((p, i) => (
        <i key={i} style={{
          left: p.left + '%', width: p.w, height: p.round ? p.w : p.w * 0.45,
          background: p.color, borderRadius: p.round ? '50%' : 2,
          animationDelay: p.delay + 's', animationDuration: p.dur + 's',
          '--drift': p.drift + 'px',
        }} />
      ))}
    </div>
  )
}

export const VALENTINE_TYPES = [
  { type: 'rose-day', emoji: '🌹', name: 'Rose Day', date: 'Feb 7',
    desc: 'A bouquet that blooms rose by rose, each one hiding a reason you love them.',
    route: '/create-rose-day' },
  { type: 'propose-day', emoji: '💍', name: 'Propose Day', date: 'Feb 8',
    desc: 'A kneeling proposal with a sparkling ring — and a No button that just will not stay still.',
    route: '/create-propose-day' },
  { type: 'chocolate-day', emoji: '🍫', name: 'Chocolate Day', date: 'Feb 9',
    desc: 'A box of chocolates to open one by one, every piece hiding a sweet message.',
    route: '/create-chocolate-day' },
  { type: 'teddy-day', emoji: '🧸', name: 'Teddy Day', date: 'Feb 10',
    desc: 'A cuddly teddy to squeeze again and again until the hearts overflow.',
    route: '/create-teddy-day' },
  { type: 'promise-day', emoji: '🤞', name: 'Promise Day', date: 'Feb 11',
    desc: 'A pinky promise to hold tight, sealed with an official promise certificate.',
    route: '/create-promise-day' },
  { type: 'hug-day', emoji: '🫂', name: 'Hug Day', date: 'Feb 12',
    desc: 'Hold on tight and fill the hug meter until two hearts finally meet.',
    route: '/create-hug-day' },
  { type: 'kiss-day', emoji: '💋', name: 'Kiss Day', date: 'Feb 13',
    desc: 'Catch the flying kisses and collect every heart before the big day.',
    route: '/create-kiss-day' },
  { type: 'valentine-day', emoji: '❤️', name: "Valentine's Day", date: 'Feb 14',
    desc: 'The big question — will you be my Valentine? — with a very shy No button.',
    route: '/create-valentine-day' },
]

const th = (id, label, desc, a, b, c, deep, soft) => ({ id, label, desc, a, b, c, deep, soft })

// Per-type content. {name} / {sender} placeholders are filled from cfg.
const META = {
  'rose-day': {
    heroId: 'bouquet', heroLabel: 'The Bouquet', floaters: ['🌹', '✨', '🌸', '💗', '🌹', '✨', '🌸'],
    rain: ['🌹', '🌸', '💗', '🌹', '✨', '🌸', '💖', '🌹'],
    noteIcons: ['🌹', '💌', '🌸', '💗', '✨', '🌷', '💖', '🦋'],
    welcomeTitle: 'Happy Rose Day,\n{name}! 🌹',
    welcomeDefault: 'Some feelings are too big for words, so I sent them as roses instead. Every bloom in this bouquet is thinking of you.',
    startLabel: 'Open my bouquet 🌹',
    themes: [
      th('classic-red', '🌹 Classic Red Roses', 'Deep red, timeless romance', '#dc2626', '#fca5a5', '#f59e0b', '#7f1d1d', '#fff5f5'),
      th('pink-gold', '🌸 Pink Roses', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
      th('pearl-white', '🤍 White Roses', 'Pearl white and champagne', '#c29a5b', '#f3e5cf', '#e8a2bf', '#6b4e1e', '#fffdf7'),
      th('sunny-yellow', '💛 Yellow Roses', 'Sunshine and happy smiles', '#d97706', '#fde68a', '#fb7185', '#92400e', '#fffbeb'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Message with the bouquet 🌹',
    specialPlaceholder: 'These roses will fade one day, but what I feel for you never will…',
    specialSmall: 'Revealed when every rose in the bouquet has bloomed.',
    specialDefault: 'These roses may fade one day, {name}, but what I feel for you never will. Happy Rose Day. 🌹',
    extraFields: [
      { key: 'roseColor', label: 'Rose colour 🌹', type: 'text', placeholder: 'Red, Pink, White, Yellow, Peach or Purple',
        small: 'Type one colour — the bouquet will bloom in that colour.' },
      { key: 'roseCount', label: 'How many roses? (3–9)', type: 'number', min: 3, max: 9, placeholder: '7',
        small: 'Each rose hides one reason from your list below.',
        error: 'Please enter how many roses (3–9), or leave it empty for 7.' },
    ],
    cardsLabel: 'Love notes — tap-to-open cards 💌', addCardLabel: 'Add another love note',
    newCardTitle: 'One more note 🌹',
    defaultCards: [
      { title: 'Why a rose? 🌹', body: 'Because a rose says everything at once — beauty, courage, and a heart that means it.\n\nThat is exactly how I feel about you.' },
      { title: 'Every petal, a thought 🌸', body: 'If every petal were a time I thought of you today, this bouquet would never end.\n\nHappy Rose Day, my favourite person.' },
      { title: 'For you, always 💗', body: 'Flowers for a day, but my heart for every day after.\n\nThank you for making ordinary days bloom.' },
    ],
    qualitiesLabel: 'Reasons hidden in the roses — one per line',
    qualitiesSmall: 'One reason blooms with each rose. Up to 12; the first few fill the bouquet.',
    defaultQualities: [
      'Your smile is my favourite bloom', 'You make ordinary days feel like spring',
      'Your laugh is pure sunshine', 'You are beautiful, inside and out',
      'Every moment with you blossoms', 'You are my calm and my colour',
      'I would pick you in every garden', 'You make my heart bloom daily',
    ],
    defaultFinal: 'A bouquet for today, and my heart for every day after.\n\nHappy Rose Day, my love — may your life always bloom the way you make mine bloom.',
    finalTitle: 'Happy Rose Day,\n{name}! 🌹', defaultSignOff: 'Forever blooming for you.',
    foot: '🌹 Roses · 💌 Love notes · 📸 Memories · 💗 Forever',
  },
  'propose-day': {
    heroId: 'proposal', heroLabel: 'The Proposal', floaters: ['💍', '✨', '💗', '🌹', '💍', '✨', '💖'],
    rain: ['💍', '💖', '✨', '🌹', '💗', '💍', '✨', '💖'],
    noteIcons: ['💍', '💌', '🌹', '💗', '✨', '🌙', '💖', '🕊️'],
    welcomeTitle: 'A Question For You,\n{name} 💍',
    welcomeDefault: 'I have rehearsed this in my head a hundred times, and my heart still races. There is something I have been waiting to ask you…',
    startLabel: 'Ask me 💍',
    themes: [
      th('rose-gold', '🌹 Rose Gold', 'Soft rose with a golden glow', '#e7548f', '#f9c5d5', '#e8b26a', '#7c2d4e', '#fff5f8'),
      th('royal-purple', '👑 Royal Purple', 'Deep royal purple elegance', '#7c3aed', '#c4b5fd', '#f0abfc', '#3b1470', '#f5f0ff'),
      th('classic-red', '❤️ Classic Red', 'Timeless deep red romance', '#dc2626', '#fca5a5', '#fbbf24', '#7f1d1d', '#fff5f5'),
      th('pearl-white', '🤍 Pearl White', 'Pearl white, champagne gold', '#c29a5b', '#f3e5cf', '#e8a2bf', '#6b4e1e', '#fffdf7'),
    ],
    specialKey: 'vowMessage', specialLabel: 'Your proposal message 💍',
    specialPlaceholder: 'Will you be mine, today, tomorrow and in every lifetime after?',
    specialSmall: 'Shown under the big question on the proposal page.',
    specialDefault: 'Will you be mine — today, tomorrow, and in every lifetime after? 💍',
    extraFields: [
      { key: 'proposalPlace', label: 'Dream proposal place (optional)', type: 'text', placeholder: 'For example: under the stars, by the lake',
        small: 'Shown in the celebration when they say Yes.' },
      { key: 'ringStyle', label: 'Ring style (optional)', type: 'text', placeholder: 'For example: a sparkling diamond ring',
        small: 'Mentioned on the proposal page, next to the ring.' },
    ],
    cardsLabel: 'Love notes — tap-to-open cards 💌', addCardLabel: 'Add another love note',
    newCardTitle: 'One more note 💍',
    defaultCards: [
      { title: 'The moment I knew 💗', body: 'It was not one big moment. It was a hundred small ones — your laugh, your kindness, the way home started meaning you.\n\nThat is when I knew.' },
      { title: 'Why you, why always 🌹', body: 'Because with you, even silence feels like a conversation.\n\nI do not want a perfect life. I want a real one, with you in every chapter.' },
      { title: 'Before you answer ✨', body: 'Whatever you choose, know this: loving you has been the easiest, happiest decision of my life.\n\nNow… my knee is getting tired. 💍' },
    ],
    qualitiesLabel: 'Reasons I choose you — one per line',
    qualitiesSmall: 'These bloom in the celebration after the Yes. Up to 12.',
    defaultQualities: [
      'You are my favourite hello', 'Home is wherever you laugh',
      'You believe in me, always', 'Every day is better with you',
      'Your hand fits mine perfectly', 'You are my calm and my spark',
      'I would find you in every lifetime', 'Forever sounds beautiful with you',
    ],
    defaultFinal: 'One question, one ring, and a whole lifetime of us.\n\nThank you for being the easiest yes my heart has ever known. I love you, today and always.',
    finalTitle: 'Forever Begins,\n{name}! 💍', defaultSignOff: 'Yours, for every lifetime.',
    foot: '💍 The question · 🌹 Love notes · 📸 Memories · 💖 Forever',
  },
  'chocolate-day': {
    heroId: 'chocolate-box', heroLabel: 'Chocolate Box', floaters: ['🍫', '✨', '💗', '🍓', '🍫', '✨', '💖'],
    rain: ['🍫', '💗', '🍓', '✨', '🍫', '💖', '🍬', '✨'],
    noteIcons: ['🍫', '💌', '🍓', '💗', '✨', '🍬', '💖', '🌸'],
    welcomeTitle: 'Happy Chocolate Day,\n{name}! 🍫',
    welcomeDefault: 'Life with you is sweeter than any chocolate — but I brought a whole box anyway. Every piece is hiding something for you.',
    startLabel: 'Open the box 🍫',
    themes: [
      th('coral-fun', '🍓 Strawberry Cream', 'Sweet strawberry and cream', '#e11d63', '#fecdd3', '#fb923c', '#881337', '#fff1f2'),
      th('sunny-yellow', '🍯 Honey Caramel', 'Warm honey and caramel', '#b45309', '#fde68a', '#f43f5e', '#78350f', '#fffbeb'),
      th('pink-gold', '🌸 Pink Praline', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
      th('purple-party', '💜 Berry Truffle', 'Royal purple party lights', '#8b5cf6', '#d8b4fe', '#ff7ac6', '#4c1d95', '#f5f0ff'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Message inside the box 🍫',
    specialPlaceholder: 'You are the sweetest part of my every day…',
    specialSmall: 'Revealed when every chocolate in the box has been opened.',
    specialDefault: 'You are the sweetest part of my every day, {name}. Happy Chocolate Day. 🍫',
    extraFields: [
      { key: 'chocolateFlavour', label: 'Favourite flavour (optional)', type: 'text', placeholder: 'For example: hazelnut, strawberry, dark chocolate',
        small: 'Named on the chocolate box, just for them.' },
      { key: 'chocolateCount', label: 'How many chocolates? (4–9)', type: 'number', min: 4, max: 9, placeholder: '6',
        small: 'Each chocolate hides one sweet message from your list below.',
        error: 'Please enter how many chocolates (4–9), or leave it empty for 6.' },
    ],
    cardsLabel: 'Sweet notes — tap-to-open cards 💌', addCardLabel: 'Add another sweet note',
    newCardTitle: 'One more note 🍫',
    defaultCards: [
      { title: 'Sweeter than chocolate 🍫', body: 'Chocolates melt, boxes empty, but the sweetness you bring to my life never runs out.\n\nHappy Chocolate Day!' },
      { title: 'My favourite flavour 💗', body: 'Of all the flavours in the world, my favourite is the sound of your laugh.\n\nNo recipe has ever beaten it.' },
      { title: 'One last piece 🍓', body: 'I saved the best piece for you — just like I save my best smiles, my best stories and my whole heart.\n\nAll yours.' },
    ],
    qualitiesLabel: 'Sweet messages in the chocolates — one per line',
    qualitiesSmall: 'One message hides inside each chocolate. Up to 12.',
    defaultQualities: [
      'You make life so sweet', 'Your smile melts my heart',
      'Every day with you is a treat', 'You are my favourite flavour',
      'Sweetness looks good on you', 'You turn bitter days sweet',
      'I am so lucky to have you', 'You are simply delicious company',
    ],
    defaultFinal: 'May your life always be as sweet as you have made mine.\n\nHappy Chocolate Day, my love — today, tomorrow, and every sweet day after.',
    finalTitle: 'Happy Chocolate Day,\n{name}! 🍫', defaultSignOff: 'Sweetly yours.',
    foot: '🍫 Chocolates · 💌 Sweet notes · 📸 Memories · 💗 So sweet',
  },
  'teddy-day': {
    heroId: 'teddy-squeeze', heroLabel: 'Teddy Squeeze', floaters: ['🧸', '✨', '💗', '🎀', '🧸', '✨', '💖'],
    rain: ['🧸', '💗', '🎀', '✨', '🧸', '💖', '🌸', '✨'],
    noteIcons: ['🧸', '💌', '🎀', '💗', '✨', '🌸', '💖', '☁️'],
    welcomeTitle: 'Happy Teddy Day,\n{name}! 🧸',
    welcomeDefault: 'Someone soft, cuddly and full of hugs has been waiting to meet you. He has one job: to make you smile whenever I cannot be there.',
    startLabel: 'Meet your teddy 🧸',
    themes: [
      th('pink-gold', '🎀 Blush Pink', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
      th('sky-blue', '🩵 Cuddly Sky', 'Open skies and soft clouds', '#0284c7', '#bae6fd', '#fbbf24', '#0c4a6e', '#f0f9ff'),
      th('mint-fresh', '🌿 Mint Cuddle', 'Cool mint with a fresh sparkle', '#10b981', '#a7f3d0', '#38bdf8', '#065f46', '#ecfdf5'),
      th('sunny-yellow', '☀️ Honey Bear', 'Warm sunshine and big smiles', '#d97706', '#fde68a', '#fb7185', '#92400e', '#fffbeb'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Message from your teddy 🧸',
    specialPlaceholder: 'Whenever you miss me, hug this teddy — I will feel it wherever I am…',
    specialSmall: 'Revealed after enough squeezes fill the teddy with hearts.',
    specialDefault: 'Whenever you miss me, {name}, hug this teddy tight — I will feel it wherever I am. 🧸',
    extraFields: [
      { key: 'teddyAccessory', label: 'Teddy accessory 🎀', type: 'text', placeholder: 'Bow, Scarf, Hat, Glasses, Flower, Necklace or Heart',
        small: 'Type one — your teddy will wear it in the surprise.' },
      { key: 'teddyName', label: "Teddy's name (optional)", type: 'text', placeholder: 'For example: Coco, Bruno, Momo',
        small: 'Introduced by name on the teddy page.' },
    ],
    cardsLabel: 'Cuddly notes — tap-to-open cards 💌', addCardLabel: 'Add another cuddly note',
    newCardTitle: 'One more note 🧸',
    defaultCards: [
      { title: 'A hug that stays 🧸', body: 'I cannot always be beside you, so I sent someone soft to hold my place.\n\nEvery squeeze is a hug from me.' },
      { title: 'For sad days 💗', body: 'On the days that feel heavy, hold your teddy close and remember: you are loved more than you know, exactly as you are.' },
      { title: 'Sleep tight 🌙', body: 'May your dreams be soft, your nights be calm, and your mornings start with a smile.\n\nHappy Teddy Day!' },
    ],
    qualitiesLabel: 'Squeeze messages — one per line',
    qualitiesSmall: 'A new message appears as the teddy collects hearts. Up to 12.',
    defaultQualities: [
      'That squeeze was from me', 'You are so loved',
      'Softest heart, warmest hug', 'I am always with you',
      'Your smile is my favourite', 'Hugs on repeat, forever',
      'You make everything cosy', 'My heart is yours to hold',
    ],
    defaultFinal: 'May you always have something soft to hold and someone who loves you holding your heart.\n\nHappy Teddy Day, my love — squeeze tight, I am right there.',
    finalTitle: 'Happy Teddy Day,\n{name}! 🧸', defaultSignOff: 'Your cuddle partner.',
    foot: '🧸 Teddy · 💌 Cuddly notes · 📸 Memories · 💗 Warm hugs',
  },
  'promise-day': {
    heroId: 'pinky-promise', heroLabel: 'Pinky Promise', floaters: ['🤞', '✨', '💗', '🌸', '🤞', '✨', '💖'],
    rain: ['🤞', '💗', '✨', '🌸', '💖', '🤞', '✨', '💗'],
    noteIcons: ['🤞', '💌', '💗', '🌸', '✨', '🌙', '💖', '🕊️'],
    welcomeTitle: 'Happy Promise Day,\n{name}! 🤞',
    welcomeDefault: 'Anyone can say nice words. Today, I want to give you something stronger — a promise, sealed the oldest way there is: pinky to pinky.',
    startLabel: 'Seal the promise 🤞',
    themes: [
      th('rose-gold', '🌹 Rose Gold', 'Soft rose with a golden glow', '#e7548f', '#f9c5d5', '#e8b26a', '#7c2d4e', '#fff5f8'),
      th('sky-blue', '🩵 True Blue', 'Open skies, honest hearts', '#0284c7', '#bae6fd', '#fbbf24', '#0c4a6e', '#f0f9ff'),
      th('mint-fresh', '🌿 Fresh Start', 'Cool mint with a fresh sparkle', '#10b981', '#a7f3d0', '#38bdf8', '#065f46', '#ecfdf5'),
      th('pearl-white', '🤍 Pearl White', 'Pearl white, champagne gold', '#c29a5b', '#f3e5cf', '#e8a2bf', '#6b4e1e', '#fffdf7'),
    ],
    specialKey: 'promiseMessage', specialLabel: 'Your promise 🤞',
    specialPlaceholder: 'I promise to stand by you, listen to you, and choose you — every single day…',
    specialSmall: 'Printed on the official promise certificate when the meter is full.',
    specialDefault: 'I promise to stand by you, listen to you, laugh with you, and choose you — every single day, {name}. Pinky promise. 🤞',
    extraFields: [
      { key: 'promiseDate', label: 'Promise date (optional)', type: 'date',
        small: 'Printed on the promise certificate.' },
      { key: 'promiseTitle', label: 'Certificate title (optional)', type: 'text', placeholder: 'For example: Certificate of Forever',
        small: 'Shown at the top of the promise certificate.' },
    ],
    cardsLabel: 'Promise notes — tap-to-open cards 💌', addCardLabel: 'Add another promise note',
    newCardTitle: 'One more note 🤞',
    defaultCards: [
      { title: 'What a promise means 💗', body: 'A promise is not just words. It is my heart signing its name under everything I feel for you.\n\nAnd my heart signs happily.' },
      { title: 'Through every season 🌸', body: 'Sunny days, stormy days, ordinary Tuesdays — I promise to be there for all of them, right beside you.' },
      { title: 'Pinky swear 🤞', body: 'The strongest seal in the world is not wax or gold.\n\nIt is two little fingers, locked tight, meaning every word.' },
    ],
    qualitiesLabel: 'Little promises — one per line',
    qualitiesSmall: 'These appear one by one as the promise meter fills. Up to 12.',
    defaultQualities: [
      'I will always listen to you', 'I will stand by you, always',
      'I will make you laugh daily', 'I will hold your hand through storms',
      'I will choose you every day', 'I will keep your heart safe',
      'I will celebrate your every win', 'I will love you, endlessly',
    ],
    defaultFinal: 'Promises are easy to make and beautiful to keep — and keeping this one will be the joy of my life.\n\nHappy Promise Day, my love. Pinky promise, forever.',
    finalTitle: 'Happy Promise Day,\n{name}! 🤞', defaultSignOff: 'Bound by my promise.',
    foot: '🤞 Pinky promise · 💌 Notes · 📸 Memories · 💗 Sealed forever',
  },
  'hug-day': {
    heroId: 'hug-meter', heroLabel: 'Hug Meter', floaters: ['🫂', '✨', '💗', '🌸', '🫂', '✨', '💖'],
    rain: ['🫂', '💗', '✨', '🌸', '💖', '🫂', '✨', '💗'],
    noteIcons: ['🫂', '💌', '💗', '🌸', '✨', '☁️', '💖', '🌙'],
    welcomeTitle: 'Happy Hug Day,\n{name}! 🫂',
    welcomeDefault: 'Some days, words are not enough — you just need to be held. So today, I am sending you the warmest, tightest hug I possibly can.',
    startLabel: 'Send me the hug 🫂',
    themes: [
      th('coral-fun', '🪸 Warm Coral', 'Playful coral party energy', '#f43f5e', '#fecdd3', '#fb923c', '#881337', '#fff1f2'),
      th('sunny-yellow', '☀️ Sunny Hug', 'Warm sunshine and big smiles', '#f59e0b', '#fde68a', '#fb7185', '#92400e', '#fffbeb'),
      th('pink-gold', '🌸 Pink & Gold', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
      th('sky-blue', '🩵 Sky Blue', 'Open skies, endless talks', '#0284c7', '#bae6fd', '#fbbf24', '#0c4a6e', '#f0f9ff'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Your hug message 🫂',
    specialPlaceholder: 'Close your eyes and feel my arms around you — tight, warm, and not letting go…',
    specialSmall: 'Revealed when the hug meter is completely full.',
    specialDefault: 'Close your eyes, {name}, and feel my arms around you — tight, warm, and not letting go. This hug is yours whenever you need it. 🫂',
    extraFields: [
      { key: 'hugStyle', label: 'Hug style (optional)', type: 'text', placeholder: 'For example: the biggest bear hug',
        small: 'Named on the hug page, just for them.' },
      { key: 'hugPlace', label: 'Imagine this hug at… (optional)', type: 'text', placeholder: 'For example: our favourite café corner',
        small: 'Shown when the hug meter is full.' },
    ],
    cardsLabel: 'Warm notes — tap-to-open cards 💌', addCardLabel: 'Add another warm note',
    newCardTitle: 'One more note 🫂',
    defaultCards: [
      { title: 'Why hugs heal 💗', body: 'A good hug says everything at once: you are safe, you are loved, you do not have to carry anything alone.\n\nThat is the hug I am sending you.' },
      { title: 'For a hard day 🌸', body: 'Whenever the world feels heavy, come back here. This hug does not expire, and neither does my love.' },
      { title: 'Hold on tight 🫂', body: 'I am not letting go — not today, not on the hard days, not ever.\n\nHappy Hug Day, my favourite person.' },
    ],
    qualitiesLabel: 'Hug messages — one per line',
    qualitiesSmall: 'These appear one by one as the hug meter fills. Up to 12.',
    defaultQualities: [
      'You are safe with me', 'This hug is only for you',
      'Feel how loved you are', 'I am not letting go',
      'Your worries can rest now', 'Warmth, always, from me',
      'You never stand alone', 'My arms are your home',
    ],
    defaultFinal: 'May you always have arms that hold you tight and a heart that never lets you feel alone.\n\nHappy Hug Day, my love — consider yourself hugged, right now.',
    finalTitle: 'Happy Hug Day,\n{name}! 🫂', defaultSignOff: 'Holding you tight.',
    foot: '🫂 Hugs · 💌 Warm notes · 📸 Memories · 💗 Never alone',
  },
  'kiss-day': {
    heroId: 'flying-kisses', heroLabel: 'Flying Kisses', floaters: ['💋', '✨', '💗', '🌸', '💋', '✨', '💖'],
    rain: ['💋', '💗', '✨', '🌸', '💖', '💋', '✨', '💗'],
    noteIcons: ['💋', '💌', '💗', '🌸', '✨', '🌙', '💖', '🦋'],
    welcomeTitle: 'Happy Kiss Day,\n{name}! 💋',
    welcomeDefault: 'I have been saving up something sweet for you, and today it finally flies your way. Get ready — the kisses are coming, catch them all!',
    startLabel: 'Catch my kisses 💋',
    themes: [
      th('classic-red', '❤️ Classic Red', 'Timeless deep red romance', '#dc2626', '#fca5a5', '#fbbf24', '#7f1d1d', '#fff5f5'),
      th('pink-gold', '🌸 Pink & Gold', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
      th('purple-party', '💜 Purple Party', 'Royal purple party lights', '#8b5cf6', '#d8b4fe', '#ff7ac6', '#4c1d95', '#f5f0ff'),
      th('coral-fun', '🪸 Coral Fun', 'Playful coral party energy', '#f43f5e', '#fecdd3', '#fb923c', '#881337', '#fff1f2'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Message with your kisses 💋',
    specialPlaceholder: 'Every kiss carries the same message: I adore you…',
    specialSmall: 'Revealed when enough flying kisses have been caught.',
    specialDefault: 'Every single kiss carries the same message, {name}: I adore you, today and always. Happy Kiss Day. 💋',
    extraFields: [
      { key: 'kissTarget', label: 'Kisses to catch (5–30)', type: 'number', min: 5, max: 30, placeholder: '10',
        small: 'How many flying kisses they catch to reveal your message.',
        error: 'Please enter kisses to catch (5–30), or leave it empty for 10.' },
      { key: 'kissStyle', label: 'Kiss style (optional)', type: 'text', placeholder: 'For example: flying kisses, forehead kisses',
        small: 'Named on the kiss page, just for them.' },
    ],
    cardsLabel: 'Sweet notes — tap-to-open cards 💌', addCardLabel: 'Add another sweet note',
    newCardTitle: 'One more note 💋',
    defaultCards: [
      { title: 'Sealed with a kiss 💋', body: 'Every letter I could write, every word I could say — it all ends the same way.\n\nSealed with a kiss, and meant with my whole heart.' },
      { title: 'Your forehead, my promise 🌸', body: 'A kiss on the forehead means: you are cherished, you are safe, you are home.\n\nConsider this one delivered.' },
      { title: 'One for luck ✨', body: 'For your big days, your brave days and your ordinary days — a kiss for luck, and a heart that is always cheering for you.' },
    ],
    qualitiesLabel: 'Kiss messages — one per line',
    qualitiesSmall: 'These appear as the flying kisses are caught. Up to 12.',
    defaultQualities: [
      'That one was for luck', 'You are so adored',
      'Caught my heart again', 'Sweetest smile ever',
      'One more, just because', 'You make my heart flutter',
      'Forever my favourite', 'All my love, flying to you',
    ],
    defaultFinal: 'May your days be sweet, your heart be light, and your life be full of little moments that feel like a kiss from someone who adores you.\n\nHappy Kiss Day, my love.',
    finalTitle: 'Happy Kiss Day,\n{name}! 💋', defaultSignOff: 'Sealed with a kiss.',
    foot: '💋 Flying kisses · 💌 Sweet notes · 📸 Memories · 💗 Adored',
  },
  'valentine-day': {
    heroId: 'be-my-valentine', heroLabel: 'Be My Valentine', floaters: ['❤️', '✨', '🌹', '💗', '❤️', '✨', '💖'],
    rain: ['❤️', '🌹', '💗', '✨', '💖', '❤️', '🌸', '✨'],
    noteIcons: ['❤️', '💌', '🌹', '💗', '✨', '🌙', '💖', '🦋'],
    welcomeTitle: 'Happy Valentine’s Day,\n{name}! ❤️',
    welcomeDefault: 'A whole week of roses, chocolates, teddies, promises, hugs and kisses — and it all led to this one day, and one very important question.',
    startLabel: 'Ask me the question ❤️',
    themes: [
      th('classic-red', '❤️ Classic Red', 'Timeless deep red romance', '#dc2626', '#fca5a5', '#fbbf24', '#7f1d1d', '#fff5f5'),
      th('rose-gold', '🌹 Rose Gold', 'Soft rose with a golden glow', '#e7548f', '#f9c5d5', '#e8b26a', '#7c2d4e', '#fff5f8'),
      th('royal-purple', '👑 Royal Purple', 'Deep royal purple elegance', '#7c3aed', '#c4b5fd', '#f0abfc', '#3b1470', '#f5f0ff'),
      th('pink-gold', '🌸 Pink & Gold', 'Soft pink with golden sparkle', '#ec4899', '#fbcfe8', '#fbbf24', '#831843', '#fdf2f8'),
    ],
    specialKey: 'vowMessage', specialLabel: 'Your Valentine message ❤️',
    specialPlaceholder: 'Will you be my Valentine — today, and every day after?',
    specialSmall: 'Shown under the big question on the Valentine page.',
    specialDefault: 'Will you be my Valentine — today, tomorrow, and every day after, {name}? ❤️',
    extraFields: [
      { key: 'valentinePlan', label: 'Your Valentine plan (optional)', type: 'text', placeholder: 'For example: dinner, a long walk and your favourite dessert',
        small: 'Revealed in the celebration when they say Yes.' },
      { key: 'valentinePlace', label: 'Where? (optional)', type: 'text', placeholder: 'For example: the rooftop café we love',
        small: 'Shown with your plan in the Yes celebration.' },
    ],
    cardsLabel: 'Love notes — tap-to-open cards 💌', addCardLabel: 'Add another love note',
    newCardTitle: 'One more note ❤️',
    defaultCards: [
      { title: 'A whole week of you 🌹', body: 'Roses, chocolates, a teddy, a promise, a hug and a kiss — and somehow none of it was enough to say it.\n\nSo here is the plain truth: I love you.' },
      { title: 'My favourite person 💗', body: 'Of all the people in all the world, my heart looked at you and said: this one.\n\nIt has never changed its mind.' },
      { title: 'Today and always ❤️', body: 'Valentine’s Day is one day. What I feel for you is every day.\n\nThank you for being my person.' },
    ],
    qualitiesLabel: 'Reasons you are my Valentine — one per line',
    qualitiesSmall: 'These bloom in the celebration after the Yes. Up to 12.',
    defaultQualities: [
      'Your smile is my home', 'You make ordinary days magical',
      'Every laugh is better with you', 'You believe in me always',
      'Your hand fits mine perfectly', 'You are my calm and my spark',
      'I would choose you again', 'Forever sounds beautiful with you',
    ],
    defaultFinal: 'One week, eight little celebrations, and one heart that is completely yours.\n\nHappy Valentine’s Day, my love — today, tomorrow, and every day after.',
    finalTitle: 'Happy Valentine’s Day,\n{name}! ❤️', defaultSignOff: 'Only yours, always.',
    foot: '❤️ Valentine · 🌹 Love notes · 📸 Memories · 💖 Forever yours',
  },
}

export const VALENTINE_STEPS = Object.fromEntries(
  VALENTINE_TYPES.map((v) => [v.type, [
    { id: 'welcome', label: 'Welcome' },
    { id: META[v.type].heroId, label: META[v.type].heroLabel },
    { id: 'memories', label: 'Memories' },
    { id: 'notes', label: 'Love Notes' },
    { id: 'final', label: v.name },
  ]]),
)

// ---------- shared helpers (read cfg defensively) ----------
const metaFor = (type) => META[type] || META['valentine-day']
const typeFor = (type) => VALENTINE_TYPES.find((v) => v.type === type) || VALENTINE_TYPES[7]
const themeForType = (type, id) =>
  metaFor(type).themes.find((t) => t.id === id) || metaFor(type).themes[0]
const fill = (text) => String(text || '')
  .replaceAll('{name}', cfg.name || 'my love')
  .replaceAll('{sender}', cfg.creatorName || 'me')
const cfgText = (key) => (typeof cfg[key] === 'string' ? cfg[key].trim() : '')
const cfgNum = (key, fallback, min, max) => {
  const n = Number(cfg[key])
  return Number.isFinite(n) && n > 0 ? Math.max(min, Math.min(max, Math.round(n))) : fallback
}
// Design reasons are capped at 12 by the creator; the built-in config
// default list is far longer, so a long list means "no design yet".
const reasonsFor = (type) => {
  const r = Array.isArray(cfg.reasons) ? cfg.reasons.filter((x) => typeof x === 'string' && x.trim()) : []
  return r.length && r.length <= 12 ? r : metaFor(type).defaultQualities
}
const notesFor = (type) => {
  const l = Array.isArray(cfg.letters) ? cfg.letters.filter((x) => x && (x.title || x.body)) : []
  const isBuiltin = l.some((x) => /Open when you miss me/i.test(x.title || ''))
  return l.length && !isBuiltin ? l : metaFor(type).defaultCards
}
const specialFor = (type) => {
  const m = metaFor(type)
  return cfgText(m.specialKey) || fill(m.specialDefault)
}
const fmtDate = (value) => {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? ''
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}
const ROSE_COLOURS = [
  [/pink|blush/, { label: 'Pink', main: '#ec4899', dark: '#be185d', light: '#fbcfe8' }],
  [/white|cream|pearl/, { label: 'White', main: '#f3e5cf', dark: '#c29a5b', light: '#fffdf7' }],
  [/yellow|gold/, { label: 'Yellow', main: '#f59e0b', dark: '#b45309', light: '#fde68a' }],
  [/peach|orange|coral/, { label: 'Peach', main: '#fb923c', dark: '#c2410c', light: '#ffedd5' }],
  [/purple|lavender|violet/, { label: 'Purple', main: '#8b5cf6', dark: '#6d28d9', light: '#ddd6fe' }],
  [/red|crimson/, { label: 'Red', main: '#dc2626', dark: '#991b1b', light: '#fca5a5' }],
]
const roseColourFor = (type) => {
  const raw = cfgText('roseColor').toLowerCase()
  const hit = ROSE_COLOURS.find(([re]) => re.test(raw))
  if (hit) return hit[1]
  const t = themeForType(type, cfg.theme)
  return { label: raw ? cfgText('roseColor') : 'Red', main: t.a, dark: t.deep, light: t.b }
}
const teddyAccessoryFor = () => {
  const raw = cfgText('teddyAccessory').toLowerCase()
  for (const k of ['scarf', 'hat', 'cap', 'glasses', 'flower', 'necklace', 'heart', 'bow']) {
    if (raw.includes(k)) return k === 'cap' ? 'hat' : k
  }
  return 'bow'
}

// ---------- inline SVG pictured card art (one scene per type) ----------
function HeartShape({ x, y, s = 1, fill: f = '#e7548f', opacity = 1 }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity} fill={f}
      d="M0 6 C-3 -3 -16 -6 -16 3 C-16 11 -7 15 0 22 C7 15 16 11 16 3 C16 -6 3 -3 0 6 Z" />
  )
}
function SparkleShape({ x, y, s = 1, fill: f = '#fbbf24', opacity = .95 }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity} fill={f}
      d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z" />
  )
}
function RoseBloomSvg({ x, y, s = 1, main = '#dc2626', dark = '#991b1b', light = '#fca5a5' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-11" rx="9.5" ry="13" fill={main}
          transform={`rotate(${a})`} opacity=".92" />
      ))}
      <circle r="11.5" fill={main} />
      <path d="M-7 -3 a7.5 7.5 0 0 1 15 0 a5.2 5.2 0 0 1 -10.4 2 a3.4 3.4 0 0 0 6 -1"
        fill="none" stroke={dark} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="-4.5" cy="-6" r="3" fill={light} opacity=".85" />
    </g>
  )
}
function TeddyFigure({ accessory = 'bow', className = '', x, y, width, height }) {
  return (
    <svg className={className} viewBox="0 0 220 220" role="img" aria-label="A cuddly teddy bear"
      x={x} y={y} width={width} height={height}>
      <circle cx="58" cy="48" r="26" fill="#b07a45" /><circle cx="162" cy="48" r="26" fill="#b07a45" />
      <circle cx="58" cy="48" r="14" fill="#e8c39a" /><circle cx="162" cy="48" r="14" fill="#e8c39a" />
      <ellipse cx="110" cy="162" rx="56" ry="48" fill="#c08a52" />
      <ellipse cx="110" cy="170" rx="34" ry="32" fill="#f0d7b6" />
      <ellipse cx="52" cy="196" rx="26" ry="15" fill="#b07a45" />
      <ellipse cx="168" cy="196" rx="26" ry="15" fill="#b07a45" />
      <ellipse cx="52" cy="196" rx="13" ry="8" fill="#e8c39a" />
      <ellipse cx="168" cy="196" rx="13" ry="8" fill="#e8c39a" />
      <path d="M62 138 q-26 10 -22 34" stroke="#b07a45" strokeWidth="24" strokeLinecap="round" fill="none" />
      <path d="M158 138 q26 10 22 34" stroke="#b07a45" strokeWidth="24" strokeLinecap="round" fill="none" />
      <circle cx="110" cy="84" r="52" fill="#c08a52" />
      <ellipse cx="110" cy="102" rx="24" ry="17" fill="#f0d7b6" />
      <ellipse cx="110" cy="94" rx="8" ry="6" fill="#5b3a1e" />
      <path d="M110 100 v6 M110 106 q-7 7 -14 2 M110 106 q7 7 14 2" stroke="#5b3a1e"
        strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="88" cy="76" r="5" fill="#33241a" /><circle cx="132" cy="76" r="5" fill="#33241a" />
      <circle cx="89.8" cy="74" r="1.7" fill="#fff" /><circle cx="133.8" cy="74" r="1.7" fill="#fff" />
      <ellipse cx="72" cy="94" rx="9" ry="6" fill="#f2a9c9" opacity=".75" />
      <ellipse cx="148" cy="94" rx="9" ry="6" fill="#f2a9c9" opacity=".75" />
      {accessory === 'bow' && (
        <g transform="translate(156 34)">
          <path d="M0 0 L-20 -11 v22 Z" fill="#e7548f" /><path d="M0 0 L20 -11 v22 Z" fill="#e7548f" />
          <circle r="6" fill="#c2185b" />
        </g>
      )}
      {accessory === 'flower' && (
        <g transform="translate(158 36)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-9" rx="6.5" ry="9" fill="#f9a8cb" transform={`rotate(${a})`} />
          ))}
          <circle r="5.5" fill="#fbbf24" />
        </g>
      )}
      {accessory === 'hat' && (
        <g>
          <path d="M66 52 a46 40 0 0 1 88 0 Z" fill="#e7548f" />
          <rect x="56" y="48" width="108" height="11" rx="5.5" fill="#c2185b" />
          <circle cx="110" cy="16" r="8" fill="#fff" />
        </g>
      )}
      {accessory === 'glasses' && (
        <g fill="none" stroke="#5b2a4a" strokeWidth="3.4">
          <circle cx="88" cy="76" r="15" /><circle cx="132" cy="76" r="15" />
          <path d="M103 76 h14 M73 72 l-14 -6 M147 72 l14 -6" />
        </g>
      )}
      {accessory === 'scarf' && (
        <g>
          <path d="M66 126 q44 18 88 0 l-4 17 q-40 14 -80 0 Z" fill="#e7548f" />
          <rect x="128" y="138" width="19" height="42" rx="8" fill="#c2185b" />
          <path d="M132 172 v8 M140 172 v8" stroke="#c2185b" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {accessory === 'necklace' && (
        <g>
          <path d="M78 128 q32 26 64 0" fill="none" stroke="#e8b26a" strokeWidth="4" strokeLinecap="round" />
          <HeartShape x={110} y={146} s={.85} fill="#e7548f" />
        </g>
      )}
      {accessory === 'heart' && <HeartShape x={110} y={150} s={1.7} fill="#e7548f" />}
      {accessory !== 'heart' && accessory !== 'necklace' && (
        <HeartShape x={110} y={158} s={1.05} fill="#e7548f" opacity=".92" />
      )}
    </svg>
  )
}
function StandingPerson({ x, skin = '#f2c9a4', hair = '#2b2118', shirt = '#e7548f', pants = '#334155', longHair = false }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx="0" cy="58" r="16" fill={skin} />
      {longHair
        ? <path d="M-16 62 a16 17 0 0 1 32 0 v24 a7 6 0 0 1 -14 0 v-16 h-18 z" fill={hair} />
        : <path d="M-16 56 a16 16 0 0 1 32 0 l0 -5 a16 12 0 0 0 -32 0 z" fill={hair} />}
      <path d="M-17 112 v-24 a17 14 0 0 1 34 0 v24 z" fill={shirt} />
      <rect x="-14" y="112" width="11" height="28" rx="5" fill={pants} />
      <rect x="3" y="112" width="11" height="28" rx="5" fill={pants} />
      <circle cx="-6" cy="58" r="2" fill="#2b2118" /><circle cx="6" cy="58" r="2" fill="#2b2118" />
      <path d="M-5 66 q5 4 10 0" stroke="#2b2118" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="-11" cy="64" rx="4.5" ry="3" fill="#f2a9c9" opacity=".8" />
      <ellipse cx="11" cy="64" rx="4.5" ry="3" fill="#f2a9c9" opacity=".8" />
    </g>
  )
}

export function ValentineCardArt({ type }) {
  const v = typeFor(type)
  const bg = `vwBg-${v.type}`
  const gold = `vwGold-${v.type}`
  const bgs = {
    'rose-day': ['#fff0f3', '#ffd9e2', '#ffe9c9'],
    'propose-day': ['#2b1b4d', '#7c3aed', '#e7548f'],
    'chocolate-day': ['#fff4e6', '#ffe0ec', '#f3d9c8'],
    'teddy-day': ['#fff6ec', '#ffe4ef', '#e4f2ff'],
    'promise-day': ['#eef7ff', '#ffe9f2', '#e9fbe7'],
    'hug-day': ['#fff7e0', '#ffe0d6', '#ffe4ef'],
    'kiss-day': ['#3b1440', '#8a2458', '#e7548f'],
    'valentine-day': ['#ffe9f2', '#ffd0e0', '#e9dcff'],
  }[v.type]
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label={`${v.name} (${v.date}) pictured card`}
      preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bgs[0]} /><stop offset=".55" stopColor={bgs[1]} />
          <stop offset="1" stopColor={bgs[2]} />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a8" /><stop offset=".5" stopColor="#e8b26a" />
          <stop offset="1" stopColor="#c98a2e" />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill={`url(#${bg})`} />

      {v.type === 'rose-day' && (
        <g>
          {[[34, 28], [286, 24], [52, 96], [272, 100]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.75} fill="#f48fb8" opacity=".8" />
          ))}
          <SparkleShape x={86} y={22} /><SparkleShape x={238} y={18} s={.8} />
          {[118, 140, 160, 180, 202].map((x) => (
            <path key={x} d={`M${x} 62 Q${160 + (x - 160) * .3} 104 160 128`}
              stroke="#2f7d4f" strokeWidth="4" fill="none" strokeLinecap="round" />
          ))}
          <path d="M104 84 L216 84 L178 142 a18 10 0 0 1 -36 0 Z" fill="#fff7fb" opacity=".95" />
          <path d="M104 84 L216 84 L204 108 L116 108 Z" fill="#f9c5d5" />
          <path d="M160 118 l-22 -12 v24 Z M160 118 l22 -12 v24 Z" fill="#e7548f" />
          <circle cx="160" cy="118" r="6.5" fill="#c2185b" />
          <ellipse cx="96" cy="66" rx="17" ry="8" fill="#3da35d" transform="rotate(-32 96 66)" />
          <ellipse cx="226" cy="66" rx="17" ry="8" fill="#3da35d" transform="rotate(32 226 66)" />
          <RoseBloomSvg x={112} y={52} s={1.05} main="#ec4899" dark="#be185d" light="#fbcfe8" />
          <RoseBloomSvg x={208} y={52} s={1.05} main="#f59e0b" dark="#b45309" light="#fde68a" />
          <RoseBloomSvg x={136} y={34} s={1.15} />
          <RoseBloomSvg x={186} y={34} s={1.15} main="#f3e5cf" dark="#c29a5b" light="#ffffff" />
          <RoseBloomSvg x={161} y={58} s={1.35} />
        </g>
      )}

      {v.type === 'propose-day' && (
        <g>
          {[[30, 24], [76, 14], [140, 26], [226, 16], [288, 34], [262, 66], [48, 62]].map(([x, y], i) => (
            <SparkleShape key={i} x={x} y={y} s={.75} fill="#ffe9a8" />
          ))}
          <circle cx="262" cy="30" r="15" fill="#fff3c9" />
          <circle cx="256" cy="26" r="13" fill="#4a2566" opacity=".35" />
          <ellipse cx="160" cy="142" rx="132" ry="10" fill="#ffffff" opacity=".28" />
          {/* kneeling proposer */}
          <g>
            <circle cx="108" cy="62" r="16" fill="#f2c9a4" />
            <path d="M92 60 a16 16 0 0 1 32 0 l0 -5 a16 12 0 0 0 -32 0 z" fill="#2b2118" />
            <path d="M90 112 v-22 a18 15 0 0 1 36 0 v22 z" fill="#334155" />
            <path d="M96 112 h30 l8 24 h-14 l-10 -16 h-14 z" fill="#1d2a52" />
            <path d="M124 84 q22 2 34 12" stroke="#334155" strokeWidth="11" strokeLinecap="round" fill="none" />
            <circle cx="102" cy="62" r="2" fill="#2b2118" /><circle cx="114" cy="62" r="2" fill="#2b2118" />
            <path d="M103 70 q5 4 10 0" stroke="#2b2118" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
          {/* ring box */}
          <g transform="translate(166 96)">
            <path d="M-17 0 L0 -22 L17 0 Z" fill="#7c2d4e" />
            <rect x="-19" y="0" width="38" height="17" rx="4" fill="#a4133c" />
            <rect x="-19" y="0" width="38" height="6" rx="3" fill="#e7548f" />
            <circle cx="0" cy="-8" r="10" fill="none" stroke={`url(#${gold})`} strokeWidth="4.5" />
            <polygon points="0,-30 -8,-18 8,-18" fill="#bfe9ff" stroke="#ffffff" strokeWidth="1.6" />
            <SparkleShape x={0} y={-38} s={.9} fill="#ffffff" />
          </g>
          <StandingPerson x={232} skin="#c98d5e" hair="#4a2c14" shirt="#e7548f" pants="#5b2a4a" longHair />
          <path d="M216 88 q-14 8 -22 20" stroke="#e7548f" strokeWidth="10" strokeLinecap="round" fill="none" />
          <HeartShape x={196} y={44} s={1.05} fill="#ff8fb8" />
          <HeartShape x={132} y={30} s={.7} fill="#f9a8cb" />
        </g>
      )}

      {v.type === 'chocolate-day' && (
        <g>
          {[[36, 30], [284, 28], [48, 108], [276, 110]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.8} fill="#e7548f" opacity=".75" />
          ))}
          <SparkleShape x={92} y={20} /><SparkleShape x={232} y={16} s={.8} />
          {/* lid leaning behind */}
          <g transform="rotate(-14 84 76)">
            <path d="M84 44 C74 26 44 30 44 52 C44 70 66 80 84 94 C102 80 124 70 124 52 C124 30 94 26 84 44 Z"
              fill="#a4133c" />
            <path d="M84 50 C77 37 55 40 55 54 C55 67 71 75 84 85 C97 75 113 67 113 54 C113 40 91 37 84 50 Z"
              fill="#e7548f" />
          </g>
          {/* open heart box */}
          <path d="M186 52 C172 28 128 34 128 64 C128 90 158 104 186 124 C214 104 244 90 244 64 C244 34 200 28 186 52 Z"
            fill="#7c2d12" />
          <path d="M186 58 C175 40 140 45 140 66 C140 86 164 97 186 112 C208 97 232 86 232 66 C232 45 197 40 186 58 Z"
            fill="#fff1e6" />
          {[[162, 66, '#5b3418'], [186, 60, '#8a4b24'], [210, 66, '#e7548f'],
            [164, 88, '#e8a2bf'], [188, 86, '#5b3418'], [210, 88, '#c98a2e']].map(([x, y, c], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="12.5" fill={c} />
              <path d={`M${x - 6} ${y - 2} a6.5 6.5 0 0 1 13 0 a4.2 4.2 0 0 1 -8.4 1.6`}
                fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity=".8" />
              <circle cx={x - 4} cy={y - 5} r="2.4" fill="#ffffff" opacity=".75" />
            </g>
          ))}
          <path d="M252 118 h44 M252 104 h44" stroke="#8a4b24" strokeWidth="9" strokeLinecap="round" />
          <rect x="250" y="96" width="48" height="30" rx="6" fill="#5b3418" />
          <path d="M262 96 v30 M274 96 v30 M286 96 v30" stroke="#8a4b24" strokeWidth="3.4" />
          <HeartShape x={274} y={104} s={.62} fill="#f9a8cb" />
        </g>
      )}

      {v.type === 'teddy-day' && (
        <g>
          {[[34, 30], [286, 26], [52, 104], [272, 106]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.85} fill="#f48fb8" opacity=".85" />
          ))}
          <SparkleShape x={96} y={20} /><SparkleShape x={228} y={18} s={.8} />
          <ellipse cx="160" cy="142" rx="118" ry="9" fill="#ffffff" opacity=".8" />
          <TeddyFigure accessory="bow" x={82} y={2} width={156} height={146} />
          {/* gift boxes */}
          <g>
            <rect x="34" y="108" width="42" height="32" rx="5" fill="#e7548f" />
            <rect x="30" y="100" width="50" height="12" rx="5" fill="#c2185b" />
            <rect x="51" y="100" width="8" height="40" fill="#ffe9a8" />
            <rect x="246" y="112" width="38" height="28" rx="5" fill="#38bdf8" />
            <rect x="242" y="104" width="46" height="11" rx="5" fill="#0284c7" />
            <rect x="261" y="104" width="8" height="36" fill="#ffffff" />
          </g>
        </g>
      )}

      {v.type === 'promise-day' && (
        <g>
          {[[36, 28], [284, 26], [54, 112], [270, 112]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.8} fill="#7dd3a8" opacity=".85" />
          ))}
          <SparkleShape x={96} y={20} /><SparkleShape x={228} y={18} s={.8} />
          {/* certificate scroll */}
          <rect x="86" y="26" width="148" height="104" rx="10" fill="#fffdf5" />
          <rect x="86" y="26" width="148" height="104" rx="10" fill="none" stroke="#e8b26a" strokeWidth="4" />
          <rect x="96" y="36" width="128" height="84" rx="7" fill="none" stroke="#f2a9c9" strokeWidth="2" strokeDasharray="5 4" />
          <text x="160" y="54" textAnchor="middle" fontSize="11" fontWeight="900"
            letterSpacing="2" fill="#7c2d4e">PINKY PROMISE</text>
          <path d="M116 68 h88 M128 80 h64" stroke="#e5c9d8" strokeWidth="5" strokeLinecap="round" />
          {/* interlocked pinkies */}
          <g strokeLinecap="round" fill="none">
            <path d="M104 128 q26 -30 44 -34 q12 -2 12 10 q0 10 -10 10" stroke="#f2c9a4" strokeWidth="15" />
            <path d="M216 128 q-26 -30 -44 -34 q-12 -2 -12 10 q0 10 10 10" stroke="#c98d5e" strokeWidth="15" />
          </g>
          <path d="M104 132 l-18 12 M216 132 l18 12" stroke="#38bdf8" strokeWidth="17" strokeLinecap="round" />
          <path d="M216 132 l18 12" stroke="#e7548f" strokeWidth="17" strokeLinecap="round" />
          <circle cx="206" cy="112" r="13" fill="#e7548f" />
          <text x="206" y="118" textAnchor="middle" fontSize="13">🤞</text>
          <HeartShape x={160} y={86} s={.95} fill="#e7548f" />
        </g>
      )}

      {v.type === 'hug-day' && (
        <g>
          <circle cx="160" cy="66" r="52" fill="#ffe9a8" opacity=".85" />
          {[[38, 28], [282, 26], [56, 108], [266, 108]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.85} fill="#fb923c" opacity=".85" />
          ))}
          <SparkleShape x={96} y={18} /><SparkleShape x={228} y={16} s={.8} />
          <ellipse cx="160" cy="142" rx="118" ry="9" fill="#ffffff" opacity=".8" />
          <StandingPerson x={128} shirt="#38bdf8" pants="#334155" />
          <StandingPerson x={192} skin="#c98d5e" hair="#4a2c14" shirt="#e7548f" pants="#5b2a4a" longHair />
          {/* wrapping arms */}
          <path d="M142 86 q26 16 44 6" stroke="#38bdf8" strokeWidth="12" strokeLinecap="round" fill="none" />
          <path d="M178 96 q-26 14 -44 4" stroke="#e7548f" strokeWidth="12" strokeLinecap="round" fill="none" />
          <circle cx="188" cy="92" r="7" fill="#f2c9a4" /><circle cx="132" cy="100" r="7" fill="#c98d5e" />
          <HeartShape x={160} y={22} s={1.25} fill="#e7548f" />
          <HeartShape x={112} y={34} s={.7} fill="#f9a8cb" />
          <HeartShape x={208} y={34} s={.7} fill="#f9a8cb" />
        </g>
      )}

      {v.type === 'kiss-day' && (
        <g>
          {[[30, 24], [84, 14], [150, 26], [228, 16], [292, 34], [262, 70], [44, 66]].map(([x, y], i) => (
            <SparkleShape key={i} x={x} y={y} s={.75} fill="#ffe9a8" />
          ))}
          <circle cx="284" cy="30" r="14" fill="#fff3c9" />
          <circle cx="278" cy="26" r="12" fill="#5b2a4a" opacity=".4" />
          {/* blowing a kiss */}
          <circle cx="82" cy="76" r="34" fill="#f2c9a4" />
          <path d="M48 76 a34 36 0 0 1 68 0 v30 a12 9 0 0 1 -24 0 v-22 h-44 z" fill="#4a2c14" />
          <path d="M60 128 v-14 a22 16 0 0 1 44 0 v14 z" fill="#e7548f" />
          <circle cx="94" cy="72" r="3.2" fill="#2b2118" />
          <path d="M88 62 q7 -4 13 0" stroke="#2b2118" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="104" cy="86" rx="8" ry="5.5" fill="#f48fb8" />
          <path d="M108 88 q6 3 0 7 q-5 -3 0 -7" fill="#c2185b" />
          <path d="M104 112 q18 -8 24 -22" stroke="#e7548f" strokeWidth="12" strokeLinecap="round" fill="none" />
          <circle cx="130" cy="88" r="8" fill="#f2c9a4" />
          {/* flying kiss trail */}
          <HeartShape x={152} y={72} s={.8} fill="#ff8fb8" />
          <HeartShape x={180} y={54} s={1} fill="#f9a8cb" />
          <HeartShape x={212} y={40} s={1.2} fill="#ff8fb8" />
          <text x="238" y="76" fontSize="30">💋</text>
          {/* envelope */}
          <g transform="rotate(-6 238 116)">
            <rect x="196" y="94" width="86" height="46" rx="7" fill="#fff7fb" />
            <path d="M196 100 L239 128 L282 100" fill="none" stroke="#f2a9c9" strokeWidth="3.4" />
            <HeartShape x={239} y={116} s={.75} fill="#e7548f" />
          </g>
        </g>
      )}

      {v.type === 'valentine-day' && (
        <g>
          {[[34, 28], [286, 24], [52, 104], [272, 106]].map(([x, y], i) => (
            <HeartShape key={i} x={x} y={y} s={.8} fill="#f48fb8" opacity=".85" />
          ))}
          <SparkleShape x={92} y={18} /><SparkleShape x={232} y={16} s={.8} />
          {/* giant heart */}
          <path d="M160 34 C146 8 104 14 104 46 C104 74 134 88 160 110 C186 88 216 74 216 46 C216 14 174 8 160 34 Z"
            fill="#e11d63" />
          <path d="M160 42 C150 24 118 28 118 48 C118 68 140 79 160 95 C180 79 202 68 202 48 C202 28 170 24 160 42 Z"
            fill="#f43f5e" />
          <ellipse cx="132" cy="40" rx="13" ry="8" fill="#ffffff" opacity=".45" transform="rotate(-24 132 40)" />
          <text x="160" y="74" textAnchor="middle" fontSize="17" fontWeight="900" fill="#ffffff">Feb 14</text>
          <ellipse cx="160" cy="142" rx="122" ry="9" fill="#ffffff" opacity=".85" />
          <StandingPerson x={118} shirt="#334155" pants="#1d2a52" />
          <StandingPerson x={202} skin="#c98d5e" hair="#4a2c14" shirt="#e7548f" pants="#5b2a4a" longHair />
          <path d="M134 90 q14 10 26 10 M186 90 q-14 10 -26 10" stroke="#334155" strokeWidth="9"
            strokeLinecap="round" fill="none" />
          <circle cx="160" cy="101" r="6.5" fill="#f2c9a4" />
          <RoseBloomSvg x={66} y={124} s={.8} />
          <RoseBloomSvg x={254} y={124} s={.8} main="#ec4899" dark="#be185d" light="#fbcfe8" />
        </g>
      )}
    </svg>
  )
}

// ---------- recipient journey: shared screens ----------
function VwShell({ type, children, className = '' }) {
  const m = metaFor(type)
  const t = themeForType(type, cfg.theme)
  return (
    <section className={'sec tp-sec vw-sec ' + className} style={themeVars(t)}>
      <div className="vw-floaters" aria-hidden="true">
        {m.floaters.map((s, i) => (
          <span key={i} style={{ left: (3 + i * 15) + '%', animationDelay: (i * 0.35) + 's' }}>{s}</span>
        ))}
      </div>
      {children}
    </section>
  )
}

function ContinueBtn({ onAdvance, label = 'Continue →' }) {
  if (!onAdvance) return null
  return (
    <div className="bd-btn-row">
      <button type="button" className="btn bd-big-btn" onClick={onAdvance}>{label}</button>
    </div>
  )
}

function VwWelcome({ type, onNext }) {
  const v = typeFor(type)
  const m = metaFor(type)
  const sender = cfg.creatorName || ''
  return (
    <VwShell type={type} className="vw-welcome">
      <VwConfetti n={30} />
      <div className="vw-welcome-art"><ValentineCardArt type={type} /></div>
      <p className="bd-age-badge">{v.emoji} {v.name} · {v.date} {v.emoji}</p>
      <h1 className="bd-title shimmer">{fill(m.welcomeTitle)}</h1>
      <p className="bd-lead">{cfg.welcomeMessage || m.welcomeDefault}</p>
      {sender && <p className="bd-from">With all my love, <b>{sender}</b> {v.emoji}</p>}
      <button type="button" className="btn bd-big-btn" onClick={onNext}>{m.startLabel}</button>
      <p className="sub" style={{ marginTop: '1rem' }}>
        A little surprise, scratch memories and love notes are waiting — one by one!
      </p>
    </VwShell>
  )
}

function VwMemories({ type }) {
  const v = typeFor(type)
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  const photos = cfg.photos.length ? cfg.photos : [{ src: '', caption: '', date: '', note: '' }]
  return (
    <VwShell type={type}>
      <h2>Our Memories 📸</h2>
      <p className="sub">
        Scratch each card — move your finger over it to reveal a moment from our story. {v.emoji}
      </p>
      <div className="grid">
        {photos.map((p, i) => (
          <ScratchCard key={i} p={p} i={i}
            onReveal={(idx) => setRevealed((s) => new Set(s).add(idx))}
            onOpen={(photo, idx) => setOpen({ p: photo, i: idx })} />
        ))}
      </div>
      <RevealAllNote done={revealed.size} total={photos.length} />
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="lb-card" initial={{ scale: .8, rotate: -3 }}
              animate={{ scale: 1, rotate: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ph"><PhotoArt p={open.p} i={open.i} big /></div>
              <div className="cap">{captionFor(open.p, open.i)}</div>
              <button type="button" className="btn" style={{ marginTop: 10 }}
                onClick={() => setOpen(null)}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </VwShell>
  )
}

function VwNotes({ type }) {
  const v = typeFor(type)
  const m = metaFor(type)
  const [open, setOpen] = useState(null)
  const notes = notesFor(type)
  return (
    <VwShell type={type}>
      <h2>Love Notes For You 💌</h2>
      <p className="sub">Tap a card to open a note written from my heart. {v.emoji}</p>
      <div className="bd-wish-grid">
        {notes.map((w, i) => (
          <button key={i} type="button" className="bd-wish-card glass"
            style={{ '--r': (i % 2 ? 1.6 : -1.6) + 'deg' }}
            onClick={() => setOpen(w)}>
            <span className="bd-wish-icon" aria-hidden="true">{m.noteIcons[i % m.noteIcons.length]}</span>
            <b>{w.title}</b>
            <small>Tap to open</small>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="letter bd-letter" role="dialog" aria-label={open.title}
              initial={{ scaleY: 0, y: 80, opacity: 0 }} animate={{ scaleY: 1, y: 0, opacity: 1 }}
              exit={{ scaleY: 0, opacity: 0 }} transition={{ type: 'spring', damping: 18 }}
              onClick={(e) => e.stopPropagation()}>
              <button type="button" className="x" onClick={() => setOpen(null)} aria-label="Close note">
                <X size={16} />
              </button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>
                {cfg.creatorName ? `— ${cfg.creatorName}` : cfg.signOff} {v.emoji}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </VwShell>
  )
}

function VwFinal({ type, onRestart }) {
  const v = typeFor(type)
  const m = metaFor(type)
  const sender = cfg.creatorName || ''
  const rain = Array.from({ length: 16 }, (_, i) => ({
    emoji: m.rain[i % m.rain.length],
    left: 2 + (i * 6.1) % 94,
    delay: (i * 0.45) % 5.5,
    size: 1.25 + (i % 3) * 0.4,
  }))
  return (
    <VwShell type={type} className="vw-final">
      <VwConfetti n={60} />
      <div className="vw-rain" aria-hidden="true">
        {rain.map((r, i) => (
          <span key={i} style={{
            left: r.left + '%', animationDelay: r.delay + 's', fontSize: r.size + 'rem',
          }}>{r.emoji}</span>
        ))}
      </div>
      <div className="bd-cake-emoji" aria-hidden="true">{v.emoji}</div>
      <p className="bd-age-badge">{v.name} · {v.date}</p>
      <h2 className="bd-title shimmer">{fill(m.finalTitle)}</h2>
      <p className="bd-final-msg">{cfg.finalMessage || m.defaultFinal}</p>
      <p className="glass bd-gift-msg vw-final-special">{specialFor(type)}</p>
      <p className="bd-from">
        {sender
          ? <>{cfg.signOff || m.defaultSignOff}<br /><b>{sender}</b> {v.emoji}</>
          : <>{cfg.signOff || m.defaultSignOff} {v.emoji}</>}
      </p>
      <div className="bd-btn-row">
        <button type="button" className="btn bd-big-btn" onClick={onRestart}>Relive it again ↺</button>
      </div>
      <div className="foot-gap" />
    </VwShell>
  )
}

// Hold-to-fill meter (pinky promise / hug), same feel as friendship meter.
function useHoldMeter(duration = 1700) {
  const [value, setValue] = useState(0)
  const [bursts, setBursts] = useState(0)
  const valueRef = useRef(0)
  const timer = useRef(null)
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null }
  const start = (e) => {
    if (valueRef.current >= 100 || timer.current) return
    try { e?.currentTarget?.setPointerCapture?.(e.pointerId) } catch { /* ignore */ }
    const from = valueRef.current
    const t0 = performance.now()
    const tick = () => {
      const next = Math.min(100, from + ((performance.now() - t0) / duration) * 100)
      valueRef.current = next
      setValue(next)
      if (next >= 100) { setBursts((b) => b + 1); stop() }
    }
    tick()
    timer.current = setInterval(tick, 50)
  }
  const reset = () => { stop(); valueRef.current = 0; setValue(0) }
  useEffect(() => stop, [])
  const holdProps = {
    onPointerDown: start,
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (e) => e.preventDefault(),
    onKeyDown: (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(e) }
    },
    onKeyUp: (e) => { if (e.key === ' ' || e.key === 'Enter') stop() },
  }
  return { value, full: value >= 100, bursts, reset, holdProps }
}

function MeterBar({ value, label, emoji }) {
  return (
    <div className="tp-meter" role="progressbar" aria-valuenow={Math.round(value)}
      aria-valuemin="0" aria-valuemax="100" aria-label={label}>
      <div className="tp-meter-fill" style={{ width: value + '%' }}>
        <span className="tp-meter-heart" aria-hidden="true">{emoji}</span>
      </div>
      <b className="tp-meter-num">{Math.round(value)}%</b>
    </div>
  )
}

function ReasonChips({ items, value, emoji }) {
  const shown = items.slice(0, Math.max(0, Math.ceil((value / 100) * items.length)))
  return (
    <div className="tp-qualities" aria-live="polite">
      {shown.map((q, i) => (
        <motion.span key={i} className="tp-quality" initial={{ scale: .5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
          {emoji} {q}
        </motion.span>
      ))}
    </div>
  )
}

// ---------- hero interactives ----------
const BOUQUET_POS = [
  [50, 16], [26, 24], [74, 24], [14, 44], [38, 40], [62, 40], [86, 44], [32, 60], [68, 60],
]
function RoseHero({ onAdvance }) {
  const type = 'rose-day'
  const count = cfgNum('roseCount', 7, 3, 9)
  const colour = roseColourFor(type)
  const reasons = reasonsFor(type)
  const [bloomed, setBloomed] = useState(() => new Set())
  const [last, setLast] = useState(null)
  const all = bloomed.size >= count
  const tap = (i) => {
    if (bloomed.has(i)) { setLast(i); return }
    setBloomed((s) => new Set(s).add(i))
    setLast(i)
  }
  return (
    <VwShell type={type} className="vw-hero">
      {all && <VwConfetti n={56} runKey={1} />}
      <h2>A Bouquet For You 🌹</h2>
      <p className="sub" role="status" aria-live="polite">
        {all
          ? `Every ${colour.label.toLowerCase()} rose has bloomed, ${cfg.name}! 🌹`
          : `Tap each bud — ${count} ${colour.label.toLowerCase()} roses, each one hiding a reason. (${bloomed.size}/${count} bloomed)`}
      </p>
      <div className="vw-bouquet" role="group" aria-label={`${count} roses to tap`}>
        <svg className="vw-bouquet-stems" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {BOUQUET_POS.slice(0, count).map(([x, y], i) => (
            <path key={i} d={`M${x} ${y + 6} Q${50 + (x - 50) * .35} 78 50 96`}
              stroke="#2f7d4f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          ))}
        </svg>
        <div className="vw-bouquet-wrap" aria-hidden="true">
          <span className="vw-bouquet-ribbon">🎀</span>
        </div>
        {Array.from({ length: count }, (_, i) => {
          const [x, y] = BOUQUET_POS[i]
          const open = bloomed.has(i)
          return (
            <button key={i} type="button"
              className={'vw-rose' + (open ? ' bloomed' : '')}
              style={{ left: x + '%', top: y + '%', animationDelay: (i * 0.18) + 's' }}
              aria-label={open ? `Rose ${i + 1}: ${reasons[i % reasons.length]}` : `Tap rose bud ${i + 1} to bloom it`}
              aria-pressed={open}
              onClick={() => tap(i)}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                {open ? (
                  <RoseBloomSvg x={50} y={50} s={1.9}
                    main={colour.main} dark={colour.dark} light={colour.light} />
                ) : (
                  <g>
                    <path d="M50 14 C64 34 66 54 50 70 C34 54 36 34 50 14 Z"
                      fill={colour.light} stroke={colour.main} strokeWidth="3" />
                    <path d="M50 24 C58 38 58 50 50 60 C42 50 42 38 50 24 Z" fill={colour.main} opacity=".55" />
                    <path d="M34 62 q16 14 32 0 l-6 18 h-20 Z" fill="#2f7d4f" />
                  </g>
                )}
              </svg>
              {!open && <span className="vw-rose-tap" aria-hidden="true">tap</span>}
            </button>
          )
        })}
      </div>
      <div className="vw-reason-card glass" aria-live="polite">
        {last === null
          ? <p>🌹 Your first reason is hiding in a bud… tap one!</p>
          : (
            <motion.p key={last + '-' + bloomed.size} initial={{ scale: .85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 13 }}>
              🌹 {reasons[last % reasons.length]}
            </motion.p>
          )}
      </div>
      <AnimatePresence>
        {all && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {specialFor(type)}
          </motion.p>
        )}
      </AnimatePresence>
      {all && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </VwShell>
  )
}

const CHOC_STYLES = [
  { bg: 'radial-gradient(circle at 32% 28%, #a9713f, #5b3418 72%)', shape: 'round', mark: '🌀' },
  { bg: 'radial-gradient(circle at 32% 28%, #ffb3d3, #e7548f 75%)', shape: 'heart', mark: '🍓' },
  { bg: 'radial-gradient(circle at 32% 28%, #fff6e8, #e8c39a 78%)', shape: 'square', mark: '✨' },
  { bg: 'radial-gradient(circle at 32% 28%, #c98a52, #7c4a21 75%)', shape: 'round', mark: '🌰' },
]
function ChocolateHero({ onAdvance }) {
  const type = 'chocolate-day'
  const count = cfgNum('chocolateCount', 6, 4, 9)
  const flavour = cfgText('chocolateFlavour')
  const messages = reasonsFor(type)
  const [opened, setOpened] = useState(() => new Set())
  const [last, setLast] = useState(null)
  const all = opened.size >= count
  const tap = (i) => { setOpened((s) => new Set(s).add(i)); setLast(i) }
  return (
    <VwShell type={type} className="vw-hero">
      {all && <VwConfetti n={52} runKey={1} />}
      <h2>A Box Of Chocolates 🍫</h2>
      <p className="sub" role="status" aria-live="polite">
        {all
          ? `The whole box is yours, ${cfg.name}! 🍫`
          : `Tap each chocolate to open it — a sweet message hides inside every piece. (${opened.size}/${count} opened)`}
      </p>
      <div className="vw-choc-box">
        <div className="vw-choc-lid" aria-hidden="true">
          <span>💝</span>
          <b>{flavour ? `${flavour} for ${cfg.name}` : `For ${cfg.name}`}</b>
        </div>
        <div className="vw-choc-grid" role="group" aria-label={`${count} chocolates to open`}>
          {Array.from({ length: count }, (_, i) => {
            const s = CHOC_STYLES[i % CHOC_STYLES.length]
            const open = opened.has(i)
            return (
              <button key={i} type="button"
                className={`vw-choc vw-choc-${s.shape}` + (open ? ' opened' : '')}
                style={{ background: open ? undefined : s.bg, animationDelay: (i * 0.15) + 's' }}
                aria-label={open ? `Chocolate ${i + 1}: ${messages[i % messages.length]}` : `Open chocolate ${i + 1}`}
                aria-pressed={open}
                onClick={() => tap(i)}>
                <span aria-hidden="true">{open ? '💗' : s.mark}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="vw-reason-card glass" aria-live="polite">
        {last === null
          ? <p>🍫 Pick your first piece…</p>
          : (
            <motion.p key={last + '-' + opened.size} initial={{ scale: .85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 13 }}>
              🍫 {messages[last % messages.length]}
            </motion.p>
          )}
      </div>
      <AnimatePresence>
        {all && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {specialFor(type)}
          </motion.p>
        )}
      </AnimatePresence>
      {all && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </VwShell>
  )
}

const SQUEEZE_GOAL = 8
function TeddyHero({ onAdvance }) {
  const type = 'teddy-day'
  const accessory = teddyAccessoryFor()
  const accessoryLabel = cfgText('teddyAccessory') || 'a pretty bow'
  const teddyName = cfgText('teddyName')
  const messages = reasonsFor(type)
  const [squeezes, setSqueezes] = useState(0)
  const [squeezing, setSqueezing] = useState(false)
  const done = squeezes >= SQUEEZE_GOAL
  const squeeze = () => {
    setSqueezes((c) => c + 1)
    setSqueezing(true)
    setTimeout(() => setSqueezing(false), 280)
  }
  const hearts = Array.from({ length: Math.min(squeezes, 12) }, (_, i) => ({
    left: 8 + ((i * 37) % 84),
    top: 4 + ((i * 23) % 30),
    emoji: ['💗', '💖', '✨', '🎀'][i % 4],
    delay: (i % 5) * 0.22,
  }))
  return (
    <VwShell type={type} className="vw-hero">
      {done && <VwConfetti n={48} runKey={Math.floor(squeezes / SQUEEZE_GOAL)} />}
      <h2>{teddyName ? `Meet ${teddyName}` : 'Your Teddy'} 🧸</h2>
      <p className="sub" role="status" aria-live="polite">
        {done
          ? `So many hearts! ${teddyName || 'Your teddy'} is overflowing with love. 🧸`
          : `Wearing ${accessoryLabel} and waiting for squeezes — tap the teddy! (${Math.min(squeezes, SQUEEZE_GOAL)}/${SQUEEZE_GOAL} hearts)`}
      </p>
      <div className="vw-teddy-stage">
        <span className="vw-teddy-hearts" aria-hidden="true">
          {hearts.map((h, i) => (
            <i key={i} style={{ left: h.left + '%', top: h.top + '%', animationDelay: h.delay + 's' }}>
              {h.emoji}
            </i>
          ))}
        </span>
        <button type="button" className={'vw-teddy-btn' + (squeezing ? ' squeezing' : '')}
          onClick={squeeze} aria-label={`Squeeze ${teddyName || 'the teddy'} for a hug`}>
          <TeddyFigure accessory={accessory} className="vw-teddy-svg" />
        </button>
      </div>
      <p className="bd-pop-count" role="status" aria-live="polite">
        {squeezes === 0
          ? 'No squeezes yet — the teddy is waiting… 🥺'
          : `${squeezes} squeeze${squeezes === 1 ? '' : 's'} · ${messages[(squeezes - 1) % messages.length]} 💗`}
      </p>
      <AnimatePresence>
        {done && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {specialFor(type)}
          </motion.p>
        )}
      </AnimatePresence>
      {done && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </VwShell>
  )
}

const NO_POSITIONS = [
  { left: '58%', top: '52%' }, { left: '62%', top: '16%' }, { left: '56%', top: '70%' },
  { left: '63%', top: '40%' }, { left: '55%', top: '12%' }, { left: '60%', top: '68%' },
  { left: '57%', top: '32%' },
]
const NO_LABELS = ['No 🙈', 'Are you sure? 🥺', 'Really sure? 💔', 'Think again! 🌹',
  'Last chance! 😭', 'My heart says yes 💗', 'Okay, Yes! 💖']
function YesNoHero({ type, onAdvance }) {
  const isPropose = type === 'propose-day'
  const [yes, setYes] = useState(false)
  const [dodges, setDodges] = useState(0)
  const reasons = reasonsFor(type)
  const place = isPropose ? cfgText('proposalPlace') : cfgText('valentinePlace')
  const plan = isPropose ? '' : cfgText('valentinePlan')
  const ringStyle = isPropose ? cfgText('ringStyle') : ''
  const pleading = [
    isPropose ? 'My knee is down and my heart is racing…' : 'I have been waiting all week to ask…',
    'Wait wait wait — that button is shy! 🙈',
    'The No button is running away for a reason… 😉',
    'Look how big the Yes button is getting! 💗',
    'My heart is doing backflips right now…',
    'Almost there — the universe is hinting! ✨',
    'See? Even the No button gave up. Say yes! 💖',
  ]
  const dodge = () => {
    if (dodges >= NO_LABELS.length - 1) { setYes(true); return }
    setDodges((d) => Math.min(d + 1, NO_LABELS.length - 1))
  }
  if (yes) {
    return (
      <VwShell type={type} className="vw-hero vw-yes-page">
        <VwConfetti n={70} runKey={1} />
        <div className="bd-cake-emoji" aria-hidden="true">{isPropose ? '💍' : '❤️'}</div>
        <h2 className="bd-title shimmer">
          {isPropose ? 'You Said Yes!' : 'You Are My Valentine!'}
        </h2>
        <p className="bd-lead" role="status">
          {isPropose
            ? `YES! ${cfg.name}, you just made me the happiest person alive. Forever starts now. 💍`
            : `YES! ${cfg.name}, you are officially my Valentine — today and every day after. ❤️`}
        </p>
        {(plan || place) && (
          <p className="glass bd-gift-msg">
            {plan && <>Our plan: <b>{plan}</b>{place ? <> at <b>{place}</b></> : null} ✨</>}
            {!plan && place && <>Imagine it: <b>{place}</b> ✨</>}
          </p>
        )}
        <div className="tp-qualities" aria-label="Reasons">
          {reasons.slice(0, 8).map((r, i) => (
            <motion.span key={i} className="tp-quality" initial={{ scale: .5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.09, type: 'spring', damping: 12 }}>
              💗 {r}
            </motion.span>
          ))}
        </div>
        <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />
      </VwShell>
    )
  }
  const pos = NO_POSITIONS[Math.min(dodges, NO_POSITIONS.length - 1)]
  return (
    <VwShell type={type} className="vw-hero">
      <h2>{isPropose ? 'The Big Question 💍' : 'One Important Question ❤️'}</h2>
      <p className="sub" role="status" aria-live="polite">{pleading[Math.min(dodges, pleading.length - 1)]}</p>
      {isPropose ? (
        <div className="vw-propose-scene" aria-hidden="true">
          <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid meet">
            <ellipse cx="160" cy="142" rx="130" ry="9" fill="#ffffff" opacity=".7" />
            <g>
              <circle cx="104" cy="58" r="17" fill="#f2c9a4" />
              <path d="M87 56 a17 17 0 0 1 34 0 l0 -5 a17 13 0 0 0 -34 0 z" fill="#2b2118" />
              <path d="M85 112 v-24 a19 16 0 0 1 38 0 v24 z" fill="#334155" />
              <path d="M92 112 h32 l9 26 h-15 l-11 -17 h-15 z" fill="#1d2a52" />
              <path d="M121 82 q24 2 36 13" stroke="#334155" strokeWidth="12" strokeLinecap="round" fill="none" />
              <circle cx="98" cy="58" r="2.2" fill="#2b2118" /><circle cx="111" cy="58" r="2.2" fill="#2b2118" />
              <path d="M99 67 q5 4 11 0" stroke="#2b2118" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              <ellipse cx="91" cy="65" rx="5" ry="3.4" fill="#f2a9c9" opacity=".85" />
            </g>
            <g transform="translate(166 94)">
              <path d="M-19 0 L0 -25 L19 0 Z" fill="#7c2d4e" />
              <rect x="-21" y="0" width="42" height="19" rx="4" fill="#a4133c" />
              <rect x="-21" y="0" width="42" height="7" rx="3.5" fill="#e7548f" />
              <circle cx="0" cy="-9" r="11" fill="none" stroke="#e8b26a" strokeWidth="5" />
              <polygon points="0,-34 -9,-20 9,-20" fill="#bfe9ff" stroke="#ffffff" strokeWidth="1.8" />
              <SparkleShape x={0} y={-44} />
              <SparkleShape x={-22} y={-30} s={.7} />
              <SparkleShape x={22} y={-30} s={.7} />
            </g>
            <StandingPerson x={236} skin="#c98d5e" hair="#4a2c14" shirt="#e7548f" pants="#5b2a4a" longHair />
            <path d="M219 86 q-15 9 -24 22" stroke="#e7548f" strokeWidth="11" strokeLinecap="round" fill="none" />
            <HeartShape x={198} y={38} s={1.1} fill="#e7548f" />
            <HeartShape x={128} y={24} s={.75} fill="#f9a8cb" />
          </svg>
        </div>
      ) : (
        <div className="vw-big-heart" aria-hidden="true">
          <svg viewBox="0 0 220 200">
            <path d="M110 188 C44 142 14 104 14 64 C14 30 40 8 68 8 C90 8 106 22 110 38 C114 22 130 8 152 8 C180 8 206 30 206 64 C206 104 176 142 110 188 Z"
              fill="#e11d63" />
            <path d="M110 172 C56 134 30 102 30 66 C30 40 50 22 71 22 C90 22 105 34 110 50 C115 34 130 22 149 22 C170 22 190 40 190 66 C190 102 164 134 110 172 Z"
              fill="#f43f5e" />
            <ellipse cx="68" cy="48" rx="17" ry="10" fill="#ffffff" opacity=".45" transform="rotate(-24 68 48)" />
            <text x="110" y="98" textAnchor="middle" fontSize="21" fontWeight="900" fill="#ffffff">
              {(cfg.creatorName || 'Me').slice(0, 12)} ❤️ {(cfg.name || 'You').slice(0, 12)}
            </text>
          </svg>
        </div>
      )}
      <h3 className="vw-question">
        {isPropose
          ? `${cfg.name}, will you marry me? 💍`
          : `${cfg.name}, will you be my Valentine? ❤️`}
      </h3>
      <p className="bd-lead vw-question-msg">{specialFor(type)}</p>
      {ringStyle && <p className="sub" style={{ marginBottom: '.6rem' }}>With {ringStyle}, just for you ✨</p>}
      <div className="vw-yesno-arena">
        <button type="button" className="btn bd-big-btn vw-yes-btn"
          style={{ transform: `translateY(-50%) scale(${1 + Math.min(dodges, 6) * 0.05})` }}
          onClick={() => setYes(true)}>
          Yes! {isPropose ? '💍' : '❤️'}
        </button>
        <button type="button" className="btn btn-ghost vw-no-btn"
          style={{ left: pos.left, top: pos.top }}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') dodge() }}
          onClick={dodge}>
          {NO_LABELS[Math.min(dodges, NO_LABELS.length - 1)]}
        </button>
      </div>
      <p className="sub" style={{ marginTop: '.8rem' }}>
        {dodges === 0 ? 'Choose wisely… the No button is feeling shy.' : `The No button has dodged ${dodges} time${dodges === 1 ? '' : 's'}!`}
      </p>
    </VwShell>
  )
}

function PromiseHero({ onAdvance }) {
  const type = 'promise-day'
  const { value, full, bursts, reset, holdProps } = useHoldMeter(1700)
  const reasons = reasonsFor(type)
  const sender = cfg.creatorName || 'Your Love'
  const date = fmtDate(cfg.promiseDate)
  const certTitle = cfgText('promiseTitle') || 'Certificate of Promise'
  return (
    <VwShell type={type} className="vw-hero">
      {full && <VwConfetti n={56} runKey={bursts} />}
      <h2>The Pinky Promise 🤞</h2>
      <p className="sub" role="status" aria-live="polite">
        {full
          ? 'Sealed! Pinky to pinky, heart to heart. 🤞'
          : 'Tap and hold the pinkies to seal my promise — do not let go!'}
      </p>
      <MeterBar value={value} label="Promise meter" emoji="🤞" />
      <button type="button" className="vw-hold-btn" {...holdProps}
        aria-label="Hold to seal the pinky promise">
        <span className="vw-pinkies" aria-hidden="true">
          <span className="vw-pinky vw-pinky-l">🤙</span>
          <span className="vw-pinky-link">{full ? '💖' : '✨'}</span>
          <span className="vw-pinky vw-pinky-r">🤙</span>
        </span>
        <b>{full ? 'Promise sealed! 🤞' : 'Hold to promise 🤞'}</b>
      </button>
      <ReasonChips items={reasons.slice(0, 8)} value={value} emoji="🤞" />
      <AnimatePresence>
        {full && (
          <motion.div className="tp-cert vw-cert" initial={{ rotate: -2, scale: .94, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 15 }}>
            <div className="tp-cert-inner">
              <div className="tp-cert-seal" aria-hidden="true">🤞</div>
              <p className="tp-cert-kicker">{certTitle.toUpperCase()}</p>
              <p className="tp-cert-line">This is to proudly promise that</p>
              <h3 className="tp-cert-name">{cfg.name}</h3>
              <p className="tp-cert-promise">{specialFor(type)}</p>
              <div className="tp-cert-foot">
                <span>Signed,<br /><b>{sender}</b> ✍️{date ? <><br />{date}</> : null}</span>
                <span className="tp-cert-stamp" aria-hidden="true">🤞 SEALED<br />WITH LOVE 🤞</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {full && (
        <>
          <div className="bd-btn-row">
            <button type="button" className="btn btn-ghost" onClick={reset}>Seal it again ↺</button>
          </div>
          <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />
        </>
      )}
    </VwShell>
  )
}

function HugHero({ onAdvance }) {
  const type = 'hug-day'
  const { value, full, bursts, reset, holdProps } = useHoldMeter(1700)
  const reasons = reasonsFor(type)
  const hugStyle = cfgText('hugStyle')
  const hugPlace = cfgText('hugPlace')
  const travel = `min(84px, ${(value * 0.22).toFixed(1)}vw)` // inward travel per character
  const hearts = Array.from({ length: Math.ceil((value / 100) * 8) }, (_, i) => ({
    left: 18 + ((i * 29) % 64), top: 2 + ((i * 17) % 26),
    emoji: ['💗', '💖', '✨'][i % 3], delay: (i % 4) * 0.25,
  }))
  return (
    <VwShell type={type} className="vw-hero">
      {full && <VwConfetti n={56} runKey={bursts} />}
      <h2>{hugStyle ? `Sending You ${hugStyle}` : 'The Biggest Hug'} 🫂</h2>
      <p className="sub" role="status" aria-live="polite">
        {full
          ? `Hug delivered, ${cfg.name}! Tight, warm, and not letting go. 🫂`
          : 'Tap and hold the hug button — watch us come closer…'}
      </p>
      <div className="vw-hug-stage" aria-hidden="true">
        <span className="vw-teddy-hearts">
          {hearts.map((h, i) => (
            <i key={i} style={{ left: h.left + '%', top: h.top + '%', animationDelay: h.delay + 's' }}>{h.emoji}</i>
          ))}
        </span>
        <span className="vw-hug-person vw-hug-left"
          style={{ transform: `translateX(${travel})` }}>
          <i className="vw-hug-face">😊</i><i className="vw-hug-body vw-hug-body-a" />
          <small>{cfg.creatorName || 'Me'}</small>
        </span>
        <span className={'vw-hug-heart' + (full ? ' full' : '')}>{full ? '💖' : '💗'}</span>
        <span className="vw-hug-person vw-hug-right"
          style={{ transform: `translateX(calc(-1 * ${travel}))` }}>
          <i className="vw-hug-face">🥰</i><i className="vw-hug-body vw-hug-body-b" />
          <small>{cfg.name}</small>
        </span>
      </div>
      <MeterBar value={value} label="Hug meter" emoji="🫂" />
      <button type="button" className="btn bd-big-btn tp-meter-btn vw-hug-btn" {...holdProps}
        aria-label="Hold to fill the hug meter">
        {full ? 'Hug complete! 🫂' : 'Tap & hold to hug 🫂'}
      </button>
      <ReasonChips items={reasons.slice(0, 8)} value={value} emoji="💗" />
      <AnimatePresence>
        {full && (
          <motion.div initial={{ opacity: 0, y: 24, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 15 }}>
            <p className="glass bd-gift-msg">{specialFor(type)}</p>
            {hugPlace && <p className="bd-wish-done">Imagine this hug at {hugPlace} ✨</p>}
          </motion.div>
        )}
      </AnimatePresence>
      {full && (
        <>
          <div className="bd-btn-row">
            <button type="button" className="btn btn-ghost" onClick={reset}>Hug again ↺</button>
          </div>
          <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />
        </>
      )}
    </VwShell>
  )
}

const KISS_POS = [
  [16, 22], [50, 14], [84, 24], [28, 52], [68, 48], [14, 80], [48, 74], [84, 78], [36, 34], [64, 84],
]
function KissHero({ onAdvance }) {
  const type = 'kiss-day'
  const target = cfgNum('kissTarget', 10, 5, 30)
  const kissStyle = cfgText('kissStyle') || 'flying kisses'
  const messages = reasonsFor(type)
  const [caught, setCaught] = useState(0)
  const [slots, setSlots] = useState([0, 2, 4, 6, 8])
  const done = caught >= target
  const catchKiss = (slot) => {
    setCaught((c) => c + 1)
    setSlots((s) => s.map((p, i) => (i === slot ? (p + 5) % KISS_POS.length : p)))
  }
  const pct = Math.min(100, (caught / target) * 100)
  return (
    <VwShell type={type} className="vw-hero">
      {done && <VwConfetti n={52} runKey={Math.floor(caught / target)} />}
      <h2>Catch My {kissStyle} 💋</h2>
      <p className="sub" role="status" aria-live="polite">
        {done
          ? `You caught them all, ${cfg.name} — every kiss found its home. 💋`
          : `Tap the flying kisses to catch them! (${Math.min(caught, target)}/${target} caught)`}
      </p>
      <div className="vw-kiss-arena" role="group" aria-label="Flying kisses to catch">
        <span className="vw-kiss-moon" aria-hidden="true">🌙</span>
        {slots.map((posIdx, slot) => {
          const [x, y] = KISS_POS[posIdx]
          return (
            <button key={slot} type="button" className="vw-kiss"
              style={{ left: x + '%', top: y + '%', animationDelay: (slot * 0.32) + 's' }}
              aria-label={`Catch flying kiss ${slot + 1}`}
              onClick={() => catchKiss(slot)}>
              <span aria-hidden="true">{['💋', '💗', '💖', '💋', '💕'][slot]}</span>
            </button>
          )
        })}
      </div>
      <MeterBar value={pct} label="Kisses caught" emoji="💋" />
      <p className="bd-pop-count" role="status" aria-live="polite">
        {caught === 0
          ? 'The kisses are flying… catch one! 💋'
          : `${caught} kiss${caught === 1 ? '' : 'es'} caught · ${messages[(caught - 1) % messages.length]} 💗`}
      </p>
      <AnimatePresence>
        {done && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {specialFor(type)}
          </motion.p>
        )}
      </AnimatePresence>
      {done && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </VwShell>
  )
}

// ---------- screen dispatcher + creator ----------
export function ValentineScreen({ type, stepId, onNext, onRestart, onAdvance }) {
  const t = typeFor(type).type
  switch (stepId) {
    case 'memories': return <VwMemories type={t} />
    case 'notes': return <VwNotes type={t} />
    case 'final': return <VwFinal type={t} onRestart={onRestart} />
    case 'welcome': return <VwWelcome type={t} onNext={onNext} />
    default:
      // hero step (bouquet / proposal / chocolate-box / teddy-squeeze /
      // pinky-promise / hug-meter / flying-kisses / be-my-valentine)
      switch (t) {
        case 'rose-day': return <RoseHero onAdvance={onAdvance} />
        case 'chocolate-day': return <ChocolateHero onAdvance={onAdvance} />
        case 'teddy-day': return <TeddyHero onAdvance={onAdvance} />
        case 'promise-day': return <PromiseHero onAdvance={onAdvance} />
        case 'hug-day': return <HugHero onAdvance={onAdvance} />
        case 'kiss-day': return <KissHero onAdvance={onAdvance} />
        default: return <YesNoHero type={t} onAdvance={onAdvance} />
      }
  }
}

function specFor(type) {
  const v = typeFor(type)
  const m = metaFor(type)
  const Art = () => <ValentineCardArt type={v.type} />
  return {
    type: v.type, emoji: v.emoji, Art,
    title: `Create a ${v.name} Link ${v.emoji}`,
    intro: `${v.desc} Add photos, love notes and music, then send the short link for ${v.date}!`,
    themes: m.themes, themeLabel: `${v.name} theme 🎨`,
    defaultMusic: type === 'chocolate-day' || type === 'teddy-day' ? 'musicbox' : 'piano',
    defaultSignOff: m.defaultSignOff,
    nameLabel: "Your love's name", namePlaceholder: 'For example: Priya',
    nameError: "Please enter your love's name.",
    senderSmall: 'Shown as "With all my love, …" in the surprise.',
    extraFields: m.extraFields,
    keySmall: 'This key is only for your love — without it, the surprise will not open.',
    hintPlaceholder: 'For example: the date we met, like 1402',
    welcomePlaceholder: m.welcomeDefault,
    welcomeSmall: 'Shown on the first page. Leave empty for our sweet default.',
    photosSmall: 'Your favourite moments together work best. No photos? Pretty cards will open instead.',
    cardsLabel: m.cardsLabel, addCardLabel: m.addCardLabel,
    cardsError: 'Please keep at least one love note.',
    newCardTitle: m.newCardTitle,
    defaultCards: m.defaultCards,
    qualitiesLabel: m.qualitiesLabel, qualitiesSmall: m.qualitiesSmall,
    defaultQualities: m.defaultQualities,
    specialKey: m.specialKey, specialLabel: m.specialLabel,
    specialPlaceholder: m.specialPlaceholder, specialSmall: m.specialSmall,
    defaultFinal: m.defaultFinal,
    preview: (name, photos, cards, qualities) => (
      <>A {v.name} surprise is ready for <b>{name || 'your love'}</b> — {photos} photo
        {photos === 1 ? '' : 's'}, {cards} love notes, {qualities} sweet surprises
        and one unforgettable {m.heroLabel.toLowerCase()}. {v.emoji}</>
    ),
    generateLabel: `Generate ${v.name} Link ${v.emoji}`,
    resultTitle: `Your ${v.name} link is ready! 🎉`,
    waText: (name, link) => `Happy ${v.name}${name ? ', ' + name : ''}! ${v.emoji} I made a little surprise for you 💖\n${link}\nYou will find the hint at the gate… 😉`,
    foot: m.foot,
  }
}

export function ValentineCreator({ type, basePath, account, navigate, initialDraft }) {
  const t = typeFor(type).type
  return (
    <Suspense fallback={(
      <div className="creator">
        <p className="sub" role="status">Opening the {typeFor(t).name} creator… {typeFor(t).emoji}</p>
      </div>
    )}>
      <TypeCreator
        key={t}
        spec={specFor(t)}
        basePath={basePath}
        account={account}
        navigate={navigate}
        initialDraft={initialDraft}
      />
    </Suspense>
  )
}
