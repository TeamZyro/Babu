import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { functionErrorMessage } from './lib/functionError'

export default function PublicSite({ slug }) {
  const [site,setSite]=useState(null),[password,setPassword]=useState(''),[required,setRequired]=useState(false),[invalid,setInvalid]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[musicBlocked,setMusicBlocked]=useState(false),[playing,setPlaying]=useState(false)
  const [audio,setAudio]=useState(null)
  const load=async(pw='')=>{
    setLoading(true);setError('')
    const {data,error:fnError}=await supabase.functions.invoke('romantic-site',{body:{action:'get',slug,password:pw}})
    if(fnError){setError(await functionErrorMessage(fnError,'Could not open this love story.'));setLoading(false);return}
    if(data?.passwordRequired){setRequired(true);setInvalid(!!data.invalidPassword);setLoading(false);return}
    if(data?.site){setSite(data.site);setRequired(false);setInvalid(false)}else setError(data?.error||'This website is unavailable.')
    setLoading(false)
  }
  useEffect(()=>{load()},[slug])
  useEffect(()=>{
    if(!site?.content?.musicUrl)return
    const a=new Audio(site.content.musicUrl);a.loop=true;a.preload='auto';setAudio(a)
    a.play().then(()=>{setPlaying(true);setMusicBlocked(false)}).catch(()=>setMusicBlocked(true))
    return()=>{a.pause();a.src=''}
  },[site])
  const playMusic=()=>{if(audio)audio.play().then(()=>{setPlaying(true);setMusicBlocked(false)}).catch(()=>setMusicBlocked(true))}
  if(loading)return <div className="public-love"><p>Opening your little universe… ♡</p></div>
  if(required)return <div className="public-love"><form className="public-password" onSubmit={e=>{e.preventDefault();load(password)}}><div className="public-heart">♡</div><h1>A little surprise is waiting</h1><p>Enter the special password to open this love story.</p><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Our secret password" autoComplete="off"/>{invalid&&<p className="public-error">That password doesn't match. Try again.</p>}<button className="btn">Unlock our story</button></form></div>
  if(error||!site)return <div className="public-love"><div className="public-password"><h1>♡</h1><p>{error||'This love story is not available.'}</p></div></div>
  const c=site.content||{}
  return <main className="public-love">
    {musicBlocked&&c.musicUrl&&<button className="public-play" onClick={playMusic}>♫ Tap to play our song ❤️</button>}
    <section className="public-hero"><div className="public-heart">♡</div><p className="public-kicker">A LITTLE WORLD MADE WITH LOVE</p><h1>{c.headline||site.title}</h1><p>{c.message}</p><div className="public-names">{c.creatorName} <span>♡</span> {c.recipientName}</div>{c.birthday&&<small>{c.birthday}</small>}{c.musicUrl&&<button className="public-music" onClick={()=>{if(playing){audio?.pause();setPlaying(false)}else playMusic()}}>{playing?'Pause our song':'Play our song'}</button>}</section>
    {(c.photos||[]).length>0&&<section className="public-section"><h2>Our memories</h2><div className="public-photos">{c.photos.map((p,i)=><img key={p.path||i} src={p.url} alt={p.name||'Our memory'} loading="lazy"/>)}</div></section>}
    {c.lettersText&&<section className="public-section"><h2>Open when…</h2>{c.lettersText.split(/\n\s*\n/).filter(Boolean).map((v,i)=><article key={i} className="public-note">{v}</article>)}</section>}
    {c.reasonsText&&<section className="public-section"><h2>Reasons I love you</h2><ol>{c.reasonsText.split('\n').filter(Boolean).map((v,i)=><li key={i}>{v}</li>)}</ol></section>}
    {c.giftMessage&&<section className="public-section"><h2>A little surprise for you 🎁</h2><p>{c.giftMessage}</p></section>}
    {c.finalMessage&&<section className="public-section public-final"><div className="public-heart">♡</div><p>{c.finalMessage}</p><small>Made with love, just for you.</small></section>}
  </main>
}
