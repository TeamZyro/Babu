import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import cfg from './config'
import { useMusic, Player } from './music'
import { Fliers, Starfield, Divider, TapHearts } from './decor'
import { Gate, Nav, Hero, Gallery, Letters, Reasons, Gift, Countdown, Final, Floaters } from './components'
import { supabase } from './lib/supabase'
import AuthScreen from './Auth'

function Dashboard({ user, onSignOut, onOpenTemplate }) {
  return <div className="workspace"><div className="workspace-card">
    <div className="workspace-top"><div><p className="eyebrow">ROMANTIC WEBSITE MAKER</p><h1>Your little corner of love.</h1><p className="workspace-sub">You're signed in as <strong>{user.email}</strong>.</p></div><button className="btn btn-ghost" onClick={onSignOut}>Sign out</button></div>
    <div className="workspace-panel"><div className="workspace-icon">♡</div><h2>Your workspace is connected</h2><p>Your account and authentication are ready. The website builder, media uploads, saving and publishing workflow will be added next. Your original romantic template is safely preserved.</p><button className="btn" onClick={onOpenTemplate}>Preview original romantic template</button></div>
    <p className="workspace-foot">Your websites will belong to your account. Only you will be able to manage your private drafts.</p>
  </div></div>
}
function OriginalTemplate({ onBack }) {
  const [unlocked,setUnlocked]=useState(false); const music=useMusic(cfg.music.tracks)
  return <><div className="template-back"><button className="btn btn-ghost" onClick={onBack}>← Back to workspace</button></div><AnimatePresence>{!unlocked&&<Gate key="gate" onUnlock={()=>setUnlocked(true)}/>}</AnimatePresence>{unlocked&&<><Starfield/><Floaters n={20}/><Fliers n={4}/><Nav/><main><Hero m={music}/><Gallery/><Divider/><Letters/><Divider/><Reasons/><Divider/><Gift/><Divider/><Countdown/><Divider/><Final/></main></>}<TapHearts/><div style={{display:unlocked?'block':'none'}}><Player m={music}/></div></>
}
export default function App() {
 const [session,setSession]=useState(null),[loading,setLoading]=useState(true),[showTemplate,setShowTemplate]=useState(false)
 useEffect(()=>{if(!supabase){setLoading(false);return} supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false)});const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setShowTemplate(false)});return()=>listener.subscription.unsubscribe()},[])
 const signOut=async()=>{await supabase.auth.signOut();setShowTemplate(false)}
 if(loading)return <div className="auth-loading">Opening your love workspace…</div>
 if(!supabase)return <AuthScreen configurationMissing/>
 if(!session)return <AuthScreen/>
 if(showTemplate)return <OriginalTemplate onBack={()=>setShowTemplate(false)}/>
 return <Dashboard user={session.user} onSignOut={signOut} onOpenTemplate={()=>setShowTemplate(true)}/>
}