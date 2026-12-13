import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import cfg from './config'
import { useMusic, Player } from './music'
import { Fliers, Starfield, Divider, TapHearts } from './decor'
import { Gate, Nav, Hero, Gallery, Letters, Reasons, Gift, Countdown, Final, Floaters } from './components'
import { supabase } from './lib/supabase'
import AuthScreen from './Auth'
import WebsiteBuilder from './Builder'
import PublicSite from './PublicSite'

function Dashboard({ user, onSignOut }) {
  const [sites,setSites]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[editing,setEditing]=useState(null),[error,setError]=useState('')
  const load=async()=>{setLoading(true);const {data,error}=await supabase.from('romantic_sites').select('*').order('updated_at',{ascending:false});if(error)setError(error.message);else setSites(data||[]);setLoading(false)}
  useEffect(()=>{load()},[])
  const create=async()=>{setBusy(true);setError('');const slug='love-'+Math.random().toString(36).slice(2,8);const {data,error}=await supabase.from('romantic_sites').insert({owner_id:user.id,title:'Our Little Love Story',slug,content:{creatorName:'',recipientName:'',relationship:'Partner',headline:'Our Little Love Story',theme:'rose',birthday:'',message:'A little world made just for you.',photos:[],musicPath:''}}).select().single();if(error)setError(error.message);else setEditing(data);setBusy(false)}
  const remove=async(site)=>{if(!window.confirm('Delete this website draft permanently?'))return;const {error}=await supabase.from('romantic_sites').delete().eq('id',site.id);if(error)setError(error.message);else load()}
  if(editing)return <WebsiteBuilder user={user} site={editing} onBack={()=>{setEditing(null);load()}}/>
  return <div className="maker-shell"><header className="maker-header"><div><p className="eyebrow">ROMANTIC WEBSITE MAKER</p><h1>Your love workspace</h1><p>Signed in as {user.email}</p></div><button className="btn btn-ghost" onClick={onSignOut}>Sign out</button></header>
    <section className="maker-welcome"><div><span className="maker-kicker">A LITTLE SPACE FOR BIG FEELINGS</span><h2>Create something unforgettable.</h2><p>Build a personal romantic website with your memories, music and words.</p></div><button className="btn" disabled={busy} onClick={create}>{busy?'Creating…':'+ Create a website'}</button></section>
    {error&&<p className="maker-error">{error}</p>}
    <div className="maker-list-head"><h2>Your websites</h2><span>{sites.length} draft{sites.length===1?'':'s'}</span></div>
    {loading?<p className="maker-muted">Loading your websites…</p>:sites.length===0?<div className="maker-empty"><div>♡</div><h3>Your story starts here.</h3><p>You haven't created a website yet. Start with a name, then make it yours.</p><button className="btn" onClick={create}>Create your first website</button></div>:<div className="maker-grid">{sites.map(site=><article className="maker-site" key={site.id}><div className="maker-site-art">♡</div><div className="maker-site-body"><span className="maker-status">PRIVATE DRAFT</span><h3>{site.title}</h3><p>/{site.slug}</p><div className="maker-actions"><button className="btn" onClick={()=>setEditing(site)}>Edit website</button><button className="btn btn-ghost" onClick={()=>remove(site)}>Delete</button></div></div></article>)}</div>}
    <footer className="maker-footer">Your drafts are private to your account. Publishing will be enabled after secure visitor access is configured.</footer>
  </div>
}
function OriginalTemplate({ onBack }) {
  const [unlocked,setUnlocked]=useState(false); const music=useMusic(cfg.music.tracks)
  return <><div className="template-back"><button className="btn btn-ghost" onClick={onBack}>← Back to workspace</button></div><AnimatePresence>{!unlocked&&<Gate key="gate" onUnlock={()=>setUnlocked(true)}/>}</AnimatePresence>{unlocked&&<><Starfield/><Floaters n={20}/><Fliers n={4}/><Nav/><main><Hero m={music}/><Gallery/><Divider/><Letters/><Divider/><Reasons/><Divider/><Gift/><Divider/><Countdown/><Divider/><Final/></main></>}<TapHearts/><div style={{display:unlocked?'block':'none'}}><Player m={music}/></div></>
}
export default function App() {
 const publicParts=window.location.pathname.split('/').filter(Boolean)
 const publicSlug=publicParts[0]==='s'&&publicParts.length===2?publicParts[1]:null
 const [session,setSession]=useState(null),[loading,setLoading]=useState(true),[showTemplate,setShowTemplate]=useState(false)
 useEffect(()=>{if(!supabase){setLoading(false);return} supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false)});const {data:listener}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setShowTemplate(false)});return()=>listener.subscription.unsubscribe()},[])
 if(publicSlug)return <PublicSite slug={decodeURIComponent(publicSlug)}/>
 const signOut=async()=>{await supabase.auth.signOut();setShowTemplate(false)}
 if(loading)return <div className="auth-loading">Opening your love workspace…</div>
 if(!supabase)return <AuthScreen configurationMissing/>
 if(!session)return <AuthScreen/>
 if(showTemplate)return <OriginalTemplate onBack={()=>setShowTemplate(false)}/>
 return <><Dashboard user={session.user} onSignOut={signOut}/><div className="maker-template-link"><button className="btn btn-ghost" onClick={()=>setShowTemplate(true)}>Preview original Barnali template</button></div></>
}
