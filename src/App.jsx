import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart as HeartIcon } from 'lucide-react'
import cfg, { applyDesign, hasSpecialKey } from './config'
import { parseRoute, apiUrl, appPath } from './routing'
import { Creator } from './creator'
import { BirthdayCreator, BIRTHDAY_STEPS, BirthdayScreen } from './birthday'
import { FriendshipCreator, FRIENDSHIP_STEPS, FriendshipScreen } from './friendship'
import { AnniversaryCreator, ANNIVERSARY_STEPS, AnniversaryScreen, ordinal } from './anniversary'
import { ValentineCreator, VALENTINE_TYPES, VALENTINE_STEPS, ValentineScreen } from './valentine'
import { SeasonalCreator, SEASONAL_TYPES, SEASONAL_STEPS, SeasonalScreen } from './seasonal'
import { useAccount, LoginPage, DashboardPage } from './account'
import { AdminPage } from './admin'
import { startMusic, startUploadMusic, toggleMusic } from './automusic'
import { Fliers, Starfield, TapHearts } from './decor'
import { Gate, Hero, Gallery, Letters, Reasons, Gift, Countdown, Final, Floaters } from './components'
// lazy: three.js only loads when the museum step opens
const Museum = lazy(() => import('./museum').then((m) => ({ default: m.Museum })))

// Step-by-step journey: one surprise per screen, Next/Back + progress.
const CREATOR_MODES = ['creator', 'birthday-creator', 'friendship-creator', 'anniversary-creator',
  ...SEASONAL_TYPES.map((t) => `${t.type}-creator`),
  ...VALENTINE_TYPES.map((t) => `${t.type}-creator`)]
const CREATOR_PATHS = {
  love: '/create', birthday: '/create-birthday',
  friendship: '/create-friendship', anniversary: '/create-anniversary',
  ...Object.fromEntries(SEASONAL_TYPES.map((t) => [t.type, t.route || `/create-${t.type}`])),
  ...Object.fromEntries(VALENTINE_TYPES.map((t) => [t.type, t.route || `/create-${t.type}`])),
}
const valentineTypeOf = (type) => VALENTINE_TYPES.find((t) => t.type === type) || null
const seasonalTypeOf = (type) => SEASONAL_TYPES.find((t) => t.type === type) || null
const SEASONAL_FINAL_LABELS = { christmas: 'Merry Christmas 🎄', 'new-year': 'Happy New Year 🎆' }
// Label on the button that leads into each Valentine type's final screen.
const VALENTINE_FINAL_LABELS = {
  'rose-day': 'A rose for you 🌹',
  'propose-day': 'The big question 💍',
  'chocolate-day': 'Something sweet 🍫',
  'teddy-day': 'A cuddly surprise 🧸',
  'promise-day': 'My promise 🤞',
  'hug-day': 'A warm hug 🤗',
  'kiss-day': 'Sealed with a kiss 💋',
  'valentine-day': 'Be mine 💘',
}
const STEPS = [
  { id: 'home', label: 'Welcome' },
  { id: 'memories', label: 'Memories' },
  { id: 'letters', label: 'Letters' },
  { id: 'reasons', label: 'Reasons' },
  { id: 'gift', label: 'Gift' },
  { id: 'countdown', label: 'Countdown' },
  { id: 'museum', label: '3D Museum' },
  { id: 'final', label: 'Forever' },
]

export default function App() {
  const [route, setRoute] = useState(() => parseRoute())
  const [editingDraft, setEditingDraft] = useState(null) // { id, design } from dashboard
  const account = useAccount(route.basePath, route.mode !== 'recipient')

  const navigate = useCallback((suffix, { replace = false } = {}) => {
    const url = appPath(route.basePath, suffix)
    if (replace) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
    setRoute(parseRoute())
    window.scrollTo({ top: 0 })
  }, [route.basePath])

  useEffect(() => {
    const onPop = () => setRoute(parseRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Entry flow: / -> dashboard (signed in) or login page (signed out);
  // /dashboard and /create need login (creator also allows ?guest=1).
  useEffect(() => {
    if (route.mode === 'recipient' || !account.ready) return
    if (route.mode === 'home') {
      navigate(account.user ? '/dashboard' : '/login', { replace: true })
    } else if ((route.mode === 'dashboard' || route.mode === 'admin') && !account.user) {
      navigate('/login', { replace: true })
    } else if (CREATOR_MODES.includes(route.mode) && !account.user && !route.guest) {
      navigate('/login', { replace: true })
    }
  }, [route.mode, route.guest, account.ready, account.user, navigate])
  // recipient links must load their design before the journey renders
  const [designState, setDesignState] = useState(route.mode === 'recipient' ? 'loading' : 'ready')
  const [designType, setDesignType] = useState('love')
  const [unlocked, setUnlocked] = useState(false)
  const [musicOn, setMusicOn] = useState(true)
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)

  useEffect(() => {
    if (route.mode !== 'recipient') return
    let alive = true
    fetch(apiUrl(route.basePath, '/' + encodeURIComponent(route.id)))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!alive) return
        if (res.status === 404) { setDesignState('notfound'); return }
        if (!res.ok || !data.design) { setDesignState('error'); return }
        applyDesign(data.design)
        setDesignType(cfg.type)
        if (!hasSpecialKey(cfg.type)) setUnlocked(true)
        const valentine = valentineTypeOf(cfg.type)
        const seasonal = seasonalTypeOf(cfg.type)
        document.title = cfg.type === 'birthday'
          ? `Happy Birthday, ${cfg.name}! 🎂`
          : cfg.type === 'friendship'
            ? `For My Favourite Human, ${cfg.name}! 🤝`
            : cfg.type === 'anniversary'
              ? `Happy${cfg.years ? ' ' + ordinal(cfg.years) : ''} Anniversary, ${cfg.name}! 💍`
              : seasonal
                ? `${cfg.type === 'christmas' ? 'Merry Christmas' : 'Happy New Year'}, ${cfg.name}! ${seasonal.emoji}`
                : valentine
                ? `Happy ${valentine.name}, ${cfg.name}! ${valentine.emoji}`
                : `${cfg.name}'s Little Love Universe`
        setDesignState('ready')
      })
      .catch(() => { if (alive) setDesignState('error') })
    return () => { alive = false }
  }, [route])

  const valentineSteps = VALENTINE_STEPS?.[designType]
  const seasonalSteps = SEASONAL_STEPS?.[designType]
  const steps = designType === 'birthday' ? BIRTHDAY_STEPS
    : designType === 'friendship' ? FRIENDSHIP_STEPS
    : designType === 'anniversary' ? ANNIVERSARY_STEPS
    : Array.isArray(seasonalSteps) && seasonalSteps.length ? seasonalSteps
    : Array.isArray(valentineSteps) && valentineSteps.length ? valentineSteps
    : STEPS
  const go = (n) => {
    const next = Math.max(0, Math.min(steps.length - 1, n))
    setDir(next >= step ? 1 : -1)
    setStep(next)
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  // Music autoplay: browsers need one interaction first, so start the
  // creator-chosen preset on the recipient's first tap/keypress (the gate
  // tap or special-key submit) and let it play through the whole journey.
  useEffect(() => {
    if (route.mode !== 'recipient' || designState !== 'ready') return
    const start = () => (cfg.musicFile ? startUploadMusic(cfg.musicFile, cfg.musicPreset) : startMusic(cfg.musicPreset))
    window.addEventListener('pointerdown', start, { once: true })
    window.addEventListener('keydown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [route.mode, designState])

  if (route.mode !== 'recipient') {
    if (!account.ready || route.mode === 'home'
      || ((route.mode === 'dashboard' || route.mode === 'admin') && !account.user)
      || (CREATOR_MODES.includes(route.mode) && !account.user && !route.guest)) {
      return (
        <div className="gate">
          <Floaters n={18} />
          <div className="gate-card glass">
            <div className="big-heart" style={{ display: 'inline-block' }}><HeartIcon /></div>
            <h1 style={{ fontSize: '1.6rem' }}>Opening… 💖</h1>
          </div>
          <TapHearts />
        </div>
      )
    }
    if (route.mode === 'admin') {
      return <><AdminPage account={account} navigate={navigate} /><TapHearts /></>
    }
    if (route.mode === 'login') {
      return <><LoginPage account={account} basePath={route.basePath} navigate={navigate} /><TapHearts /></>
    }
    if (route.mode === 'dashboard') {
      return (
        <>
          <DashboardPage account={account} basePath={route.basePath} navigate={navigate}
            onCreate={(type) => {
              setEditingDraft(null)
              navigate(CREATOR_PATHS[type] || '/create')
            }}
            onOpenDraft={(draft) => {
              setEditingDraft({ id: draft.id, design: draft.content?.design })
              navigate(CREATOR_PATHS[draft.content?.design?.type] || '/create')
            }} />
          <TapHearts />
        </>
      )
    }
    if (route.mode === 'birthday-creator') {
      return (
        <>
          <BirthdayCreator key={editingDraft?.id || 'new-birthday'} basePath={route.basePath}
            account={account} navigate={navigate} initialDraft={editingDraft} />
          <TapHearts />
        </>
      )
    }
    if (route.mode === 'friendship-creator') {
      return (
        <>
          <FriendshipCreator key={editingDraft?.id || 'new-friendship'} basePath={route.basePath}
            account={account} navigate={navigate} initialDraft={editingDraft} />
          <TapHearts />
        </>
      )
    }
    if (route.mode === 'anniversary-creator') {
      return (
        <>
          <AnniversaryCreator key={editingDraft?.id || 'new-anniversary'} basePath={route.basePath}
            account={account} navigate={navigate} initialDraft={editingDraft} />
          <TapHearts />
        </>
      )
    }
    const seasonalCreator = SEASONAL_TYPES.find((t) => route.mode === `${t.type}-creator`)
    if (seasonalCreator) {
      return (
        <>
          <SeasonalCreator key={editingDraft?.id || `new-${seasonalCreator.type}`}
            type={seasonalCreator.type} basePath={route.basePath}
            account={account} navigate={navigate} initialDraft={editingDraft} />
          <TapHearts />
        </>
      )
    }
    const valentineCreator = VALENTINE_TYPES.find((t) => route.mode === `${t.type}-creator`)
    if (valentineCreator) {
      return (
        <>
          <ValentineCreator key={editingDraft?.id || `new-${valentineCreator.type}`}
            type={valentineCreator.type} basePath={route.basePath}
            account={account} navigate={navigate} initialDraft={editingDraft} />
          <TapHearts />
        </>
      )
    }
    return (
      <>
        <Creator key={editingDraft?.id || 'new'} basePath={route.basePath} account={account}
          navigate={navigate} initialDraft={editingDraft} />
        <TapHearts />
      </>
    )
  }
  if (designState !== 'ready') {
    return (
      <div className="gate">
        <Floaters n={22} />
        <Fliers n={3} />
        <div className="gate-card glass">
          <div className="big-heart" style={{ display: 'inline-block' }}><HeartIcon /></div>
          {designState === 'loading' && (
            <><h1 style={{ fontSize: '1.8rem' }}>Your surprise is loading… 💖</h1>
            <p>Just a second, the door to my heart is opening.</p></>
          )}
          {designState === 'notfound' && (
            <><h1 style={{ fontSize: '1.8rem' }}>We couldn't find this link 🥺</h1>
            <p>This link may be wrong or old. Please ask the person who sent it for a new link.</p>
            <a className="btn" style={{ textDecoration: 'none', display: 'inline-block', marginTop: '.6rem' }}
              href={appPath(route.basePath, '/')}>Create your own link 💌</a></>
          )}
          {designState === 'error' && (
            <><h1 style={{ fontSize: '1.8rem' }}>Something went wrong 😢</h1>
            <p>Please check your internet and open this page again.</p>
            <button className="btn" onClick={() => window.location.reload()}>Try again</button></>
          )}
        </div>
        <TapHearts />
      </div>
    )
  }

  const screens = designType === 'birthday'
    ? BIRTHDAY_STEPS.map((s, i) => (
      <BirthdayScreen key={s.id} stepId={s.id}
        onNext={() => go(1)} onRestart={() => go(0)} onAdvance={() => go(i + 1)} />
    ))
    : designType === 'friendship'
    ? FRIENDSHIP_STEPS.map((s, i) => (
      <FriendshipScreen key={s.id} stepId={s.id}
        onNext={() => go(1)} onRestart={() => go(0)} onAdvance={() => go(i + 1)} />
    ))
    : designType === 'anniversary'
    ? ANNIVERSARY_STEPS.map((s, i) => (
      <AnniversaryScreen key={s.id} stepId={s.id}
        onNext={() => go(1)} onRestart={() => go(0)} onAdvance={() => go(i + 1)} />
    ))
    : seasonalTypeOf(designType) && Array.isArray(seasonalSteps) && seasonalSteps.length
    ? seasonalSteps.map((s, i) => (
      <SeasonalScreen key={s.id} type={designType} stepId={s.id}
        onNext={() => go(1)} onRestart={() => go(0)} onAdvance={() => go(i + 1)} />
    ))
    : valentineTypeOf(designType) && Array.isArray(valentineSteps) && valentineSteps.length
    ? valentineSteps.map((s, i) => (
      <ValentineScreen key={s.id} type={designType} stepId={s.id}
        onNext={() => go(1)} onRestart={() => go(0)} onAdvance={() => go(i + 1)} />
    ))
    : [
    <Hero key="home" onNext={() => go(1)} />,
    <Gallery key="memories" />,
    <Letters key="letters" />,
    <Reasons key="reasons" />,
    <Gift key="gift" />,
    <Countdown key="countdown" />,
    <Suspense key="museum" fallback={<section className="sec" style={{ textAlign: 'center' }}><h2>🏛️ The museum is opening…</h2><p className="sub">Just a second, the doors to my heart are opening 💖</p></section>}>
      <Museum onDone={() => go(steps.length - 1)} onBack={() => go(steps.length - 3)} />
    </Suspense>,
    <Final key="final" onRestart={() => go(0)} />,
  ]

  return (
    <>
      <AnimatePresence>{!unlocked && hasSpecialKey(designType) && (
        <Gate key="gate" onUnlock={() => { if (cfg.musicFile) startUploadMusic(cfg.musicFile, cfg.musicPreset); else startMusic(cfg.musicPreset); setUnlocked(true) }}
          createHref={null} />
      )}</AnimatePresence>
      {unlocked && (
        <>
          <Starfield /><Floaters n={20} /><Fliers n={4} />
          {(cfg.musicFile || (cfg.musicPreset && cfg.musicPreset !== 'none')) && (
            <button
              className={'music-toggle' + (musicOn ? ' on' : ' off')}
              data-testid="music-toggle"
              aria-pressed={musicOn}
              aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
              onClick={() => setMusicOn(toggleMusic())}
            >
              {musicOn ? '🎵' : '🔇'}<span>Music</span>
            </button>
          )}
          {steps[step].id !== 'museum' && (
          <div className="journey-bar glass" role="navigation" aria-label="Journey progress">
            <span className="journey-step">Step {step + 1} of {steps.length} · {steps[step].label}</span>
            <span className="journey-dots">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  className={'jdot' + (i === step ? ' active' : i < step ? ' done' : '')}
                  onClick={() => go(i)}
                  aria-label={'Go to ' + s.label}
                  aria-current={i === step ? 'step' : undefined}
                >{i < step ? '♥' : '·'}</button>
              ))}
            </span>
          </div>
          )}
          <main className="journey-main">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={steps[step].id}
                initial={{ opacity: 0, x: 70 * dir, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -70 * dir, scale: 0.98 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
              >
                {screens[step]}
              </motion.div>
            </AnimatePresence>
          </main>
          {steps[step].id !== 'museum' && (
          <div className="journey-nav">
            <button className="btn btn-ghost" onClick={() => go(step - 1)} disabled={step === 0}>
              ← Back
            </button>
            {step < steps.length - 1 ? (
              <button className="btn" onClick={() => go(step + 1)}>
                {step === steps.length - 2
                  ? (designType === 'birthday' ? 'Celebrate 🎉'
                    : designType === 'friendship' ? 'Forever friends ⭐'
                    : designType === 'anniversary' ? 'Forever 💖'
                    : SEASONAL_FINAL_LABELS[designType] || VALENTINE_FINAL_LABELS[designType] || 'Last page ❤️')
                  : 'Next →'}
              </button>
            ) : (
              <button className="btn" onClick={() => go(0)}>Start again ↺</button>
            )}
          </div>
          )}
        </>
      )}
      <TapHearts />
    </>
  )
}
