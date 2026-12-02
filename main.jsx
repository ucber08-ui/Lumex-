import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Home, Zap, Gamepad2, Orbit, Users, Trophy, Gift, ChevronRight, Bell, Settings, CircleHelp, Wallet, Flame, Sparkles, LockKeyhole, ArrowUpRight, Check, Menu, X } from 'lucide-react'
import './style.css'
import coinImg from './lumex-coin.png'

const BOT_USERNAME = 'Lumex_universe_bot'
const API_URL = 'https://abjcmkrgmllvcypifajs.supabase.co/functions/v1/lumex-api'
const API_KEY = 'sb_publishable_Vp2F0UcMKnFwNvW7rEN-ww_K7SPayQa'
const REF_REWARD = 10
async function callApi(action){
  const initData = window.Telegram?.WebApp?.initData
  if(!initData) return null
  try{
    const r = await fetch(API_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:API_KEY},body:JSON.stringify({initData,action})})
    return r.ok ? await r.json() : null
  }catch(e){return null}
}

const tabs = [
  { id:'home', label:'Core', icon:Home }, { id:'earn', label:'Missions', icon:Zap },
  { id:'games', label:'Arcade', icon:Gamepad2 }, { id:'universe', label:'Universe', icon:Orbit },
  { id:'friends', label:'Alliance', icon:Users }
]
const missions = [
  { id:'daily', tag:'DAILY', title:'Synchronize your Core', detail:'Claim today’s pulse', reward:2, icon:Sparkles },
  { id:'quiz', tag:'KNOWLEDGE', title:'Mind of the Cosmos', detail:'Solve a quick logic challenge', reward:1, icon:CircleHelp },
  { id:'arcade', tag:'ARCADE', title:'Enter the Nebula Run', detail:'Collect 20 light shards', reward:2, icon:Gamepad2 },
  { id:'invite', tag:'ALLIANCE', title:'Bring a new explorer', detail:'Invite a friend to LUMEX', reward:3, icon:Users }
]
function App(){
  const [tab,setTab]=useState('home'), [points,setPoints]=useState(()=>Number(localStorage.getItem('lumex_points')||0)), [energy,setEnergy]=useState(()=>Number(localStorage.getItem('lumex_energy')||100)), [level,setLevel]=useState(()=>Number(localStorage.getItem('lumex_level')||1)), [xp,setXp]=useState(()=>Number(localStorage.getItem('lumex_xp')||0)), [dailyAt,setDailyAt]=useState(()=>Number(localStorage.getItem('lumex_daily_at')||0)), [done,setDone]=useState(()=>JSON.parse(localStorage.getItem('lumex_done')||'[]')), [toast,setToast]=useState(''), [menu,setMenu]=useState(false), [wallet,setWallet]=useState(false), [clock,setClock]=useState(Date.now())
  useEffect(()=>{ const tg=window.Telegram?.WebApp; if(tg){tg.ready();tg.expand();tg.setHeaderColor?.('#090611');tg.setBackgroundColor?.('#090611')} },[])
  const notify=(s)=>{setToast(s);setTimeout(()=>setToast(''),2200)}
  const [friends,setFriends]=useState(()=>Number(localStorage.getItem('lumex_friends')||0))
  const syncAlliance=async()=>{
    const res=await callApi('claim')
    if(!res||!res.ok)return
    setFriends(res.friends);localStorage.setItem('lumex_friends',res.friends)
    if(res.claimed>0){setPoints(p=>p+res.claimed);notify(`+${res.claimed} LMX Points · alliance reward`)}
  }
  useEffect(()=>{syncAlliance()},[])
  useEffect(()=>{if(tab==='friends')syncAlliance()},[tab])
  const invite=()=>{
    const myId=window.Telegram?.WebApp?.initDataUnsafe?.user?.id
    const link=myId?`https://t.me/${BOT_USERNAME}?startapp=ref_${myId}`:`https://t.me/${BOT_USERNAME}`
    const url='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('Join me in LUMEX — Collect the Light. Build Your Universe.')
    window.Telegram?.WebApp?.openTelegramLink?window.Telegram.WebApp.openTelegramLink(url):window.open(url,'_blank')
  }
  const claimed=dailyAt>0 && clock-dailyAt<86400000
  const remaining=Math.max(0,86400000-(clock-dailyAt))
  useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(t)},[])
  useEffect(()=>{localStorage.setItem('lumex_points',points);localStorage.setItem('lumex_energy',energy);localStorage.setItem('lumex_level',level);localStorage.setItem('lumex_xp',xp);localStorage.setItem('lumex_daily_at',dailyAt);localStorage.setItem('lumex_done',JSON.stringify(done))},[points,energy,level,xp,dailyAt,done])
  useEffect(()=>{const t=setInterval(()=>setEnergy(e=>{if(e>=100)return e;const n=Math.min(100,e+1);localStorage.setItem('lumex_energy',n);return n}),60000);return()=>clearInterval(t)},[])
  const tap=()=>{if(energy<1){notify('Core is recharging');return}const gain=1+Math.floor(Math.random()*3);setPoints(p=>p+gain);setEnergy(e=>e-1);setXp(x=>{if(x>=999){setLevel(l=>l+1);notify('Core level increased!');return 0}return x+1});notify(`+${gain} LMX Points`)}
  const claim=()=>{if(claimed){notify('Daily reward already collected');return}setDailyAt(Date.now());setPoints(p=>p+2);notify('+2 LMX Points collected')}
  const complete=(m)=>{if(m.id==='daily'){claim();return}if(done.includes(m.id)){notify('Mission completed');return}setDone(d=>[...d,m.id]);setPoints(p=>p+m.reward);notify(`+${m.reward} LMX Points`)}
  const title=({home:'Core chamber',earn:'Mission archive',games:'Nebula arcade',universe:'Lumex universe',friends:'Your alliance'})[tab]
  return <div className="app-shell">
    <div className="ambient a1"/><div className="ambient a2"/><div className="stars"/>
    <aside className={`sidebar ${menu?'open':''}`}>
      <div className="brand"><div className="brand-mark"><LumexMark/></div><div className="brand-name">LUMEX<span>COLLECT THE LIGHT</span></div></div>
      <div className="side-caption">YOUR DIMENSION</div>
      <nav>{tabs.map(({id,label,icon:Icon})=><button key={id} className={`nav-item ${tab===id?'active':''}`} onClick={()=>{setTab(id);setMenu(false)}}><Icon size={18}/><span>{label}</span>{id==='earn'&&<i className="nav-dot"/>}</button>)}</nav>
      <div className="side-bottom"><div className="season-card"><div className="season-orb">✦</div><div><small>SEASON 01</small><b>First Light</b><span>42 days remaining</span></div></div><div className="powered"><span className="ton-symbol">◈</span> Powered by TON</div></div>
    </aside>
    {menu&&<button className="scrim" onClick={()=>setMenu(false)} aria-label="Close menu"/>}
    <main className="main">
      <header className="topbar"><button className="mobile-menu icon-btn" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button><div className="breadcrumb"><span>DIMENSION</span><b>/</b>{title}</div><div className="top-actions"><div className="points-pill"><span className="mini-gem">◆</span><strong>{points.toLocaleString()}</strong><small>PTS</small></div><button className="icon-btn notification" onClick={()=>notify('You are all caught up')}><Bell size={18}/><i/></button><button className="wallet-btn" onClick={()=>setWallet(true)}><Wallet size={16}/><span>Connect wallet</span></button></div></header>
      {tab==='home'&&<>
        <section className="hero-grid"><div className="hero-copy"><div className="eyebrow"><span className="pulse"/> THE LIGHT OF DIGITAL FUTURE</div><h1>Awaken your<br/><em>inner universe.</em></h1><p>Gather cosmic energy. Forge your Core.<br className="desktop-only"/> Discover what lies beyond the light.</p><div className="hero-meta"><div className="level-badge"><span>✧</span><div><small>CORE LEVEL</small><b>{String(level).padStart(2,'0')}</b></div></div><div className="xp-wrap"><div className="xp-label"><span>CORE EXP</span><b>{xp} / 1,000</b></div><div className="xp-track"><i style={{width:`${xp/10}%`}}/></div></div></div></div>
          <div className="core-stage"><div className="stage-grid"/><div className="planet-halo halo-one"/><div className="planet-halo halo-two"/><div className="orbit orbit-a"/><div className="orbit orbit-b"/><button className="core-coin" onClick={tap} aria-label="Collect 1 to 3 Lumex points"><img src={coinImg} alt="LUMEX embossed crypto coin"/></button><div className="stage-glow"/><div className="stage-base"><span/><span/><span/></div><div className="tap-hint">TAP CORE TO COLLECT <b>↗</b></div></div></section>
        <section className="collect-panel"><div className="collect-top"><div><div className="section-kicker">CORE HARVEST</div><h2>Collect the light<span>.</span></h2></div><div className="energy-count"><Zap size={15} fill="currentColor"/><b>{energy}</b><span>/ 100</span></div></div><div className="energy-bar"><i style={{width:`${energy}%`}}/></div><div className="collect-bottom"><span><span className="online-dot"/> Core is stable</span><button className="harvest-btn" onClick={tap}>HARVEST <Zap size={15} fill="currentColor"/></button><span className="rate">+1–3 <small>per tap</small></span></div></section>
        <section className="quick-grid"><button className="quick-card" onClick={()=>setTab('earn')}><div className="quick-icon"><Sparkles/></div><div><small>EXPLORE</small><b>Daily missions</b></div><ChevronRight/></button><button className="quick-card" onClick={()=>setTab('games')}><div className="quick-icon blue"><Gamepad2/></div><div><small>PLAY & EARN</small><b>Nebula arcade</b></div><ChevronRight/></button><button className="quick-card" onClick={()=>setTab('universe')}><div className="quick-icon pink"><Orbit/></div><div><small>DISCOVER</small><b>New worlds</b></div><ChevronRight/></button></section>
        <section className="lower-grid"><div className="universe-card"><div className="card-head"><div><div className="section-kicker">BEYOND THE CORE</div><h3>Lumex Universe</h3></div><button className="text-link" onClick={()=>setTab('universe')}>Explore <ArrowUpRight size={14}/></button></div><div className="world-path">{['Nova','Astral','Eclipse','Void','Elysium'].map((w,i)=><div className={`world ${i===0?'unlocked':''} ${i>2?'locked':''}`} key={w}><div className={`world-planet p${i}`}>{i>2?<LockKeyhole size={15}/>:<span/>}</div><b>{w}</b><small>{i===0?'AWAKENED':`CORE LV. ${[0,5,10,20,30][i]}`}</small></div>)}</div><p className="universe-foot">Five realms. One journey. Your light unlocks the way.</p></div><div className="daily-card"><div className="daily-art"><div className="gift-box"><span/><i/></div><div className="gift-aura"/></div><div className="daily-info"><div className="section-kicker">DAILY PULSE</div><h3>{claimed?'Pulse collected':'A gift from the cosmos'}</h3><p>{claimed?`Next reward in ${Math.floor(remaining/3600000)}h ${Math.floor((remaining%3600000)/60000)}m.`:'One small reward every 24 hours.'}</p><button className={`claim-btn ${claimed?'claimed':''}`} onClick={claim}>{claimed?<><Check size={14}/> COLLECTED</> :'CLAIM +2'}</button></div></div></section>
      </>}
      {tab==='earn'&&<section className="page-section"><div className="page-heading"><div className="eyebrow"><span className="pulse"/> YOUR PATH TO POWER</div><h1>Earn <em>light.</em></h1><p>Complete missions to charge your Core and move closer to the next realm.</p></div><div className="mission-summary"><div><small>AVAILABLE MISSIONS</small><b>{missions.length-done.length}<span> / {missions.length}</span></b></div><div className="summary-line"><i style={{width:`${done.length/missions.length*100}%`}}/></div><div className="mission-list">{missions.map(m=>{let Icon=m.icon,finished=done.includes(m.id);return <article className="mission-row" key={m.id}><div className="mission-icon"><Icon/></div><div className="mission-text"><small>{m.tag}</small><h3>{m.title}</h3><p>{m.detail}</p></div><div className="mission-reward"><b>+{m.reward}</b><small>POINTS</small></div><button className={`mission-action ${finished?'finished':''}`} onClick={()=>m.id==='daily'?claim():complete(m)}>{finished||m.id==='daily'&&claimed?<Check size={17}/>:<ChevronRight size={18}/>}</button></article>})}</div></div></section>}
      {tab==='games'&&<section className="page-section"><div className="page-heading"><div className="eyebrow"><span className="pulse"/> TEST YOUR INSTINCT</div><h1>Nebula <em>arcade.</em></h1><p>Enter the rift. Collect fragments. Beat your own record.</p></div><div className="game-feature"><div className="game-art"><div className="game-rift"/><div className="game-shard s1"/><div className="game-shard s2"/><div className="game-shard s3"/><span className="game-label">COMING INTO ORBIT</span></div><div className="game-info"><div className="section-kicker">ARCADE / 001</div><h2>Nebula Run</h2><p>Dash through a shifting cosmic field. Gather light shards and escape the dark matter.</p><div className="game-stats"><span><b>∞</b><small>ENDLESS</small></span><span><b>✦ 20</b><small>SHARDS GOAL</small></span><span><b>+600</b><small>REWARD PTS</small></span></div><button className="primary-btn" onClick={()=>notify('Nebula Run is being prepared for launch')}>ENTER ARCADE <ArrowUpRight size={16}/></button></div></div></section>}
      {tab==='universe'&&<section className="page-section"><div className="page-heading"><div className="eyebrow"><span className="pulse"/> MAP OF THE KNOWN LIGHT</div><h1>Your <em>universe.</em></h1><p>Every realm holds a new secret. Strengthen your Core to travel further.</p></div><div className="universe-hero"><div className="universe-nebula"/><div className="universe-title"><div className="section-kicker">REALM 01 / OPEN</div><h2>Nova</h2><p>The first spark. Where every journey begins.</p></div></div><div className="realm-grid">{['Nova','Astral','Eclipse','Void','Elysium'].map((w,i)=><div className={`realm-card ${i?'sealed':''}`} key={w}><div className={`realm-art r${i}`}>{i?<LockKeyhole/>:<LumexMark/>}</div><div><small>REALM 0{i+1}</small><h3>{w}</h3><p>{i?'Reach Core Level '+[0,5,10,20,30][i]+' to unlock':'Your journey starts here'}</p></div></div>)}</div></section>}
      {tab==='friends'&&<section className="page-section"><div className="page-heading"><div className="eyebrow"><span className="pulse"/> LIGHT IS STRONGER TOGETHER</div><h1>Build your <em>alliance.</em></h1><p>Invite explorers into your universe. Your journey grows with every new light.</p></div><div className="invite-card"><div className="invite-symbol"><Users/></div><div className="section-kicker">ALLIANCE PROTOCOL</div><h2>Bring light<br/>to another world.</h2><p>Invite a friend and earn +10 LMX Points for every explorer who joins through your link.</p><button className="primary-btn" onClick={invite}>INVITE AN EXPLORER <ArrowUpRight size={16}/></button><div className="invite-bottom"><span>YOUR ALLIANCE</span><b>{friends} {friends===1?'EXPLORER':'EXPLORERS'}</b></div></div></section>}
      <footer className="footer"><span>© 2026 LUMEX UNIVERSE</span><span><i/> SYSTEMS ONLINE</span><span>COLLECT THE LIGHT <b>✦</b></span></footer>
    </main>
    <nav className="mobile-bottom-nav" aria-label="Main navigation">{tabs.map(({id,label,icon:Icon})=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);setMenu(false)}}><Icon size={19}/><span>{label}</span></button>)}</nav>
    {toast&&<div className="toast"><Sparkles size={16}/>{toast}</div>}
    {wallet&&<div className="modal-backdrop" onClick={()=>setWallet(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setWallet(false)}><X/></button><div className="modal-emblem"><Wallet/></div><div className="section-kicker">TON CONNECT</div><h2>Connect your<br/><em>universe.</em></h2><p>Wallet connection will be enabled when the LUMEX token and TON Connect integration are deployed.</p><button className="primary-btn" onClick={()=>setWallet(false)}>GOT IT <ChevronRight size={16}/></button><small className="modal-note">Your points are currently a demo balance.</small></div></div>}
  </div>
}
function LumexMark(){return <svg viewBox="0 0 100 100" className="lumex-mark" aria-hidden="true"><defs><linearGradient id="lm" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".48" stopColor="#c9a8ff"/><stop offset="1" stopColor="#6d25ff"/></linearGradient></defs><path d="M19 11 L19 72 L80 72 L80 88 L5 88 L5 11 Z" fill="url(#lm)"/><path d="M34 11 L57 11 L57 54 L34 54 Z" fill="#7c36ff"/><path d="M34 11 L57 11 L57 54 L34 54 Z" fill="url(#lm)" opacity=".7"/><path d="M19 72 L57 54 L80 72 Z" fill="#a67aff" opacity=".55"/></svg>}
createRoot(document.getElementById('root')).render(<App/> )
