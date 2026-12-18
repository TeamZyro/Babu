// Shared quiz defaults for the 3D games (light module, no three.js).
// Design field: quiz: [{ q, correct, wrong: [w1, w2], punishment, hint }]
export const FRIENDSHIP_QUIZ_DEFAULTS = [
  { q: "What is my favourite food?", correct: "Pizza, always 🍕", wrong: ["Boiled vegetables 🥦", "Plain rice only 🍚"], punishment: "Punishment: one chai is on you ☕", hint: "" },
  { q: "Which song do I play on repeat?", correct: "Our road-trip song 🎶", wrong: ["Silent meditation 🧘", "News jingle 📺"], punishment: "Punishment: sing it for me, full volume 🎤", hint: "" },
  { q: "Where did we first meet?", correct: "The place we still talk about ✨", wrong: ["On the moon 🌙", "In a maths exam 📐"], punishment: "Punishment: treat me at that same place 🍰", hint: "" },
  { q: "What is my craziest moment with you?", correct: "The one we still laugh about 😂", wrong: ["Reading a dictionary 📖", "Sleeping early 😴"], punishment: "Punishment: recreate it for a photo 📸", hint: "" },
  { q: "Who do I call first in trouble?", correct: "You, obviously! 📞", wrong: ["A stranger 🚶", "Nobody, I panic alone 😱"], punishment: "Punishment: my next 2 AM call is yours 🌙", hint: "" },
]

export const ANNIVERSARY_QUIZ_DEFAULTS = [
  { q: "Where did our story begin?", correct: "The place my heart still visits ✨", wrong: ["A random bus stop 🚌", "I truly forgot 🙈"], punishment: "", hint: "Remember… that first smile? 🥺" },
  { q: "What was our first long talk about?", correct: "Everything and nothing 🌙", wrong: ["Tax forms 🧾", "The weather only ☁️"], punishment: "", hint: "Neither of us wanted that night to end…" },
  { q: "Which moment made you sure about us?", correct: "The moment I keep replaying 💖", wrong: ["When the Wi-Fi connected 📶", "Still deciding 🤔"], punishment: "", hint: "Your heart knew before your words did…" },
  { q: "What is my favourite thing about you?", correct: "Your smile — my home 😊", wrong: ["Your snoring 😴", "Your angry face 😤"], punishment: "", hint: "It is the first thing I look for every morning…" },
  { q: "Where should our next adventure be?", correct: "Anywhere, hand in hand 🌍", wrong: ["Separate holidays ✈️", "Nowhere ever 🛋️"], punishment: "", hint: "With you, even home is an adventure…" },
  { q: "What will I choose, in every lifetime?", correct: "You. Always you. 💍", wrong: ["A bigger TV 📺", "Extra sleep 😴"], punishment: "", hint: "You already know this one, my love…" },
]

export const cleanQuizClient = (arr, defaults) => {
  if (!Array.isArray(arr) || !arr.length) return defaults.map((d) => ({ ...d, wrong: [...d.wrong] }))
  return arr.slice(0, 8).map((item, i) => {
    const d = defaults[i % defaults.length]
    const wrong = Array.isArray(item?.wrong) ? item.wrong : [item?.wrong1, item?.wrong2]
    return {
      q: typeof item?.q === 'string' && item.q.trim() ? item.q : d.q,
      correct: typeof item?.correct === 'string' && item.correct.trim() ? item.correct : d.correct,
      wrong: [0, 1].map((k) => (typeof wrong[k] === 'string' && wrong[k].trim() ? wrong[k] : d.wrong[k])),
      punishment: typeof item?.punishment === 'string' ? item.punishment : (d.punishment || ''),
      hint: typeof item?.hint === 'string' ? item.hint : (d.hint || ''),
    }
  })
}

export const dostTitle = (score, total) => {
  if (total > 0 && score >= total) return 'Legendary Best Friend 🏆'
  if (score >= Math.ceil(total * 0.6)) return 'Pakka Dost ⭐'
  return 'Training Chal Rahi Hai 😂'
}
