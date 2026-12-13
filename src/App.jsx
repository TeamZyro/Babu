import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import cfg from './config'
import { useMusic, Player } from './music'
import { Fliers, Starfield, Divider, TapHearts } from './decor'
import { Gate, Nav, Hero, Gallery, Letters, Reasons, Gift, Countdown, Final, Floaters } from './components'

export default function App() {
  const [unlocked, setUnlocked] = useState(false)
  const music = useMusic(cfg.music.tracks)
  return (
    <>
      <AnimatePresence>{!unlocked && <Gate key="gate" onUnlock={() => setUnlocked(true)} />}</AnimatePresence>
      {unlocked && (
        <>
          <Starfield /><Floaters n={20} /><Fliers n={4} />
          <Nav />
          <main>
            <Hero m={music} /><Gallery /><Divider /><Letters /><Divider /><Reasons /><Divider /><Gift /><Divider /><Countdown /><Divider /><Final />
          </main>
        </>
      )}
      <TapHearts />
      {/* Player stays mounted always, so music never restarts */}
      <div style={{ display: unlocked ? 'block' : 'none' }}><Player m={music} /></div>
    </>
  )
}
