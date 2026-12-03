import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Home, Zap, Gamepad2, Orbit, Users, TrendingUp, ChevronRight, Sparkles, LockKeyhole, ArrowUpRight, Check, Menu, X, Flame, CircleHelp, Copy, Gem } from 'lucide-react'
import './style.css'
import coinImg from './lumex-coin.png'
import brandImg from './lumex-brand.png'
import { callApi, initData, inviteLink, tg } from './api.js'
import { CrystalRush, LumexMemory, MeteorDodge, SpaceShooter } from './games.jsx'
import Universe, { WORLDS } from './universe.jsx'

const tabs = [
  { id: 'home', label: 'Core', icon: Home }, { id: 'upgrade', label: 'Upgrade', icon: TrendingUp }, { id: 'earn', label: 'Missions', icon: Zap },
  { id: 'games', label: 'Arcade', icon: Gamepad2 }, { id: 'universe', label: 'Universe', icon: Orbit }, { id: 'friends', label: 'Invite', icon: Users },
]
const TITLES = { home: 'Core chamber', upgrade: 'Upgrade station', earn: 'Mission archive', games: 'Nebula arcade', universe: 'Lumex universe', friends: 'Your alliance' }
const UPGRADES = [
  { id: 'power', name: 'Harvest Power', desc: 'Increase the points gained from each Core tap.', icon: Zap, benefit: (l) => `+${l} LMX per tap now → +${l + 1}` },
  { id: 'capacity', name: 'Energy Capacity', desc: 'Expand your maximum Core energy reserve.', icon: Sparkles, benefit: (l) => `${100 + l * 10} max energy → ${100 + (l + 1) * 10}` },
  { id: 'recharge', name: 'Energy Recharge', desc: 'Restore energy faster, even while you are away.', icon: Flame, benefit: (l) => `${1 + l} energy/min → ${2 + l}` },
  { id: 'offline', name: 'Offline Core', desc: 'Collect more light while you are away (up to 8 h).', icon: Orbit, benefit: (l) => `${1 + l} LMX/hour → ${2 + l}` },
]
const GAMES = [
  { id: 'crystal', name: 'Crystal Rush', desc: 'Catch crystals for 30 s', icon: Gem, Comp: CrystalRush, how: 'Tap the crystals before they vanish.' },
  { id: 'memory', name: 'Lumex Memory', desc: 'Match all 8 pairs', icon: CircleHelp, Comp: LumexMemory, how: 'Match all pairs in as few moves as you can.' },
  { id: 'meteor', name: 'Meteor Dodge', desc: 'Survive 40 s', icon: Flame, Comp: MeteorDodge, how: 'Drag left and right to dodge the meteors.' },
  { id: 'shooter', name: 'Space Shooter', desc: 'Destroy asteroids', icon: Orbit, Comp: SpaceShooter, how: 'Drag to steer. Your ship fires automatically.' },
]
const ERR = {
  insufficient: 'Not enough LMX Points', stale: 'Already upgraded. Refreshing…', max_level: 'Max level reached', not_ready: 'Not ready yet',
  not_completed: 'Mission not completed yet', already_claimed: 'Reward already collected', daily_limit: 'Daily arcade limit reached',
  locked: 'This world is still locked', already_broken: 'Crystal already collected', not_enough: 'Not enough Crystal Points',
  network: 'Connection problem. Try again.', unauthorized: 'Session expired. Reopen LUMEX from the bot.', duplicate: 'Already processed',
}
const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h}h ${String(m).padStart(2, '0')}m` }

function App() {
  const [tab, setTab] = useState('home'), [menu, setMenu] = useState(false), [toast, setToast] = useState(''), [S, setS] = useState(null), [status, setStatus] = useState('loading')
  const [now, setNow] = useState(Date.now()), [pending, setPending] = useState(0), [pops, setPops] = useState([]), [busy, setBusy] = useState(''), [quiz, setQuiz] = useState(null)
  const [game, setGame] = useState(null), [skew, setSkew] = useState(0)
  const base = useRef({ energy: 100, at: Date.now(), regen: 1, max: 100 }), pend = useRef(0), flying = useRef(false), timer = useRef(0), toastT = useRef(0)

  const notify = useCallback((s) => { setToast(s); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2400) }, [])

  // apply a server snapshot (the single source of truth for balance, energy, upgrades, rewards)
  const apply = useCallback((r) => {
    if (!r || r.lmx_balance === undefined) return
    setS(r); setSkew(Number(r.server_time) - Date.now())
    base.current = { energy: Number(r.energy), at: Date.now(), regen: Number(r.regen), max: Number(r.max_energy) }
    setPending(pend.current)
  }, [])

  const fail = useCallback((r) => {
    if (r?.error === 'no_telegram') { setStatus('notelegram'); return }
    if (r?.error === 'unauthorized') { setStatus('expired'); return }
    notify(ERR[r?.error] || 'Something went wrong. Try again.')
  }, [notify])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (flying.current || pend.current <= 0) return
    flying.current = true
    const n = Math.min(60, pend.current); pend.current -= n
    const r = await callApi('tap', { n })
    flying.current = false
    if (r.ok) apply(r); else { pend.current = 0; setPending(0); if (r.error !== 'network') fail(r) }
    if (pend.current > 0) timer.current = setTimeout(flush, 120)
  }, [apply, fail])

  // generic server action: send pending taps first so the balance is exact, then run the action
  const act = useCallback(async (action, params, key) => {
    if (busy) return null
    setBusy(key || action)
    try {
      while (pend.current > 0 || flying.current) { await flush(); await new Promise((r) => setTimeout(r, 30)) }
      const r = await callApi(action, params)
      if (r.ok) apply(r); else fail(r)
      return r
    } finally { setBusy('') }
  }, [busy, flush, apply, fail])

  useEffect(() => {
    const w = tg(); if (w) { w.ready(); w.expand(); w.setHeaderColor?.('#090611'); w.setBackgroundColor?.('#090611'); w.disableVerticalSwipes?.() }
    if (!initData()) { setStatus('notelegram'); return }
    ;(async () => {
      const r = await callApi('sync')
      if (!r.ok) { if (r.error === 'network') { setStatus('network') } else fail(r); if (r.error !== 'unauthorized' && r.error !== 'no_telegram' && r.error !== 'network') setStatus('error'); return }
      apply(r); setStatus('ready')
      if (r.offline_earned > 0) notify(`Welcome back! +${r.offline_earned} offline LMX`)
      if (r.rewarded_invitee > 0) notify(`Invite bonus: +${r.rewarded_invitee} LMX`)
    })()
    const t = setInterval(() => setNow(Date.now()), 1000)
    const vis = async () => {
      if (document.hidden) { flush(); return }
      const r = await callApi('sync'); if (r.ok) { apply(r); if (r.offline_earned > 0) notify(`Welcome back! +${r.offline_earned} offline LMX`) }
    }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis) }
  }, [])

  const serverNow = now + skew
  const maxEnergy = S ? Number(S.max_energy) : 100, power = S?.upgrades?.power?.level || 0
  const energyExact = S ? Math.min(base.current.max, base.current.energy + ((Date.now() - base.current.at) / 60000) * base.current.regen) - pend.current : 100
  const energy = Math.max(0, Math.floor(energyExact))
  const balance = S ? Number(S.lmx_balance) + Math.round(pending * (2 + power)) : 0
  const level = S ? Number(S.level) : 1, xp = S ? Math.min(999, Number(S.xp) + pending) : 0

  const tap = (e) => {
    if (!S) return
    if (Math.floor(Math.min(base.current.max, base.current.energy + ((Date.now() - base.current.at) / 60000) * base.current.regen) - pend.current) < 1) { notify('Core is recharging'); return }
    pend.current += 1; setPending(pend.current)
    const r = e?.currentTarget?.getBoundingClientRect?.()
    const gain = 1 + Math.floor(Math.random() * 3) + power
    const id = Math.random()
    setPops((p) => [...p.slice(-9), { id, x: r && e.clientX ? e.clientX - r.left : 105, y: r && e.clientY ? e.clientY - r.top : 80, v: gain }])
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 800)
    tg()?.HapticFeedback?.impactOccurred?.('light')
    if (pend.current >= 12) flush(); else { clearTimeout(timer.current); timer.current = setTimeout(flush, 450) }
  }

  const doDaily = async () => { const r = await act('claim_daily', {}, 'daily'); if (r?.ok && r.result?.ok) notify(`+${r.result.reward} LMX Daily Pulse`); else if (r?.ok) notify(ERR[r.result?.error] || 'Not ready yet') }
  const doChallenge = async () => { const r = await act('claim_challenge', {}, 'challenge'); if (r?.ok && r.result?.ok) notify(`Day ${r.result.day}: +${r.result.reward} LMX`); else if (r?.ok) notify(ERR[r.result?.error] || 'Not ready yet') }
  const doMission = async (id) => { const r = await act('claim_mission', { mission: id }, 'm' + id); if (r?.ok && r.result?.ok) notify(`+${r.result.reward} LMX mission reward`); else if (r?.ok) notify(ERR[r.result?.error] || 'Not available') }
  const startQuiz = async () => { const r = await act('quiz_start', {}, 'quiz'); if (r?.ok && r.result?.ok) setQuiz({ q: r.result.question, options: r.result.options, answered: null }); else if (r?.ok) notify(ERR[r.result?.error] || 'Quiz already completed') }
  const answerQuiz = async (choice) => {
    const r = await act('quiz_answer', { choice }, 'quiz')
    if (r?.ok && r.result?.ok) { setQuiz((q) => ({ ...q, answered: r.result.correct, reward: r.result.reward })); if (r.result.correct) notify(`+${r.result.reward} LMX Correct!`) }
    else setQuiz(null)
  }
  const buy = async (key, level) => {
    const r = await act('buy_upgrade', { key, level }, 'up' + key)
    if (r?.ok && r.result?.ok) notify(`Upgraded to level ${r.result.level}`)
    else if (r?.ok) { notify(ERR[r.result?.error] || 'Cannot upgrade'); if (r.result?.error === 'stale') callApi('sync').then((x) => x.ok && apply(x)) }
  }
  const breakCrystal = async (world, idx) => {
    const r = await callApi('break_crystal', { world, idx })
    if (!r.ok) { fail(r); return null }
    apply(r)
    if (r.result?.ok) { notify(`+${r.result.points} Crystal Points`); return { ok: true } }
    notify(ERR[r.result?.error] || 'Cannot break crystal'); return { ok: r.result?.error === 'already_broken' }
  }
  const exchange = async () => { const r = await act('exchange_crystals', {}, 'xchg'); if (r?.ok && r.result?.ok) notify(`${r.result.spent} CP → +${r.result.lmx} LMX`); else if (r?.ok) notify(ERR[r.result?.error] || 'Cannot exchange') }

  // ARCADE: server takes the 10 LMX fee and opens a one-time session, then verifies the score
  const playGame = async (g) => {
    if (!S) return
    const r = await act('start_game', { game: g.id }, 'game' + g.id)
    if (r?.ok && r.result?.ok) setGame({ g, session: r.result.session_id, phase: 'play' })
    else if (r?.ok) notify(ERR[r.result?.error] || 'Cannot start the game')
  }
  const gameDone = async (score) => {
    setGame((x) => x && { ...x, phase: 'settling', score })
    const r = await callApi('finish_game', { session: game.session, score })
    if (r.ok) apply(r)
    setGame((x) => x && { ...x, phase: 'result', res: r.ok && r.result?.ok ? r.result : null, error: r.ok && !r.result?.ok ? r.result?.error : r.ok ? null : r.error })
  }

  const invite = () => {
    if (!S) return
    const url = 'https://t.me/share/url?url=' + encodeURIComponent(inviteLink(S.referral_code)) + '&text=' + encodeURIComponent('Join me in LUMEX — Collect the Light. Build Your Universe.')
    tg()?.openTelegramLink ? tg().openTelegramLink(url) : window.open(url, '_blank')
  }
  const copyLink = async () => { try { await navigator.clipboard.writeText(inviteLink(S.referral_code)); notify('Invite link copied') } catch { notify(inviteLink(S.referral_code)) } }

  const claimedIds = S?.missions || []
  const dailyReady = S?.daily?.ready, dailyRemain = S?.daily?.next_at ? S.daily.next_at - serverNow : 0
  const ch = S?.challenge, chRemain = ch?.next_at ? ch.next_at - serverNow : 0
  const levelNeed = useMemo(() => [1, 5, 10, 20, 30], [])

  if (status !== 'ready') return <Gate status={status} />

  return <div className="app-shell">
    <div className="ambient a1" /><div className="ambient a2" /><div className="stars" />
    <aside className={`sidebar ${menu ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark"><LumexMark /></div><div className="brand-name">LUMEX<span>COLLECT THE LIGHT</span></div></div>
      <div className="side-caption">YOUR DIMENSION</div>
      <nav>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${tab === id ? 'active' : ''}`} onClick={() => { setTab(id); setMenu(false) }}><Icon size={18} /><span>{label}</span>{id === 'earn' && (dailyReady || ch?.ready) && <i className="nav-dot" />}</button>)}</nav>
    </aside>
    {menu && <button className="scrim" onClick={() => setMenu(false)} aria-label="Close menu" />}
    <main className="main">
      <header className="topbar"><button className="mobile-menu icon-btn" onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button><div className="breadcrumb"><span>DIMENSION</span><b>/</b>{TITLES[tab]}</div>
        <div className="top-actions"><div className="points-pill"><span className="mini-gem">◆</span><strong>{balance.toLocaleString()}</strong><small>LMX</small></div></div></header>

      {tab === 'home' && <>
        <section className="hero-grid"><div className="hero-copy"><div className="eyebrow"><span className="pulse" /> THE LIGHT OF DIGITAL FUTURE</div><h1>Awaken your<br /><em>inner universe.</em></h1><p>Gather cosmic energy. Forge your Core.<br className="desktop-only" /> Discover what lies beyond the light.</p>
          <div className="hero-meta"><div className="level-badge"><span>✧</span><div><small>CORE LEVEL</small><b>{String(level).padStart(2, '0')}</b></div></div><div className="xp-wrap"><div className="xp-label"><span>CORE EXP</span><b>{xp} / 1,000</b></div><div className="xp-track"><i style={{ width: `${xp / 10}%` }} /></div></div></div></div>
          <div className="core-stage"><div className="stage-grid" /><div className="planet-halo halo-one" /><div className="planet-halo halo-two" /><div className="orbit orbit-a" /><div className="orbit orbit-b" />
            <button className="core-coin" onPointerDown={tap} aria-label="Collect Lumex points"><img src={coinImg} alt="LUMEX coin" draggable="false" />{pops.map((p) => <span key={p.id} className="tap-pop" style={{ left: p.x, top: p.y }}>+{p.v}</span>)}</button>
            <div className="stage-glow" /><div className="stage-base"><span /><span /><span /></div><div className="tap-hint">TAP CORE TO COLLECT <b>↗</b></div></div></section>
        <section className="collect-panel"><div className="collect-top"><div><div className="section-kicker">CORE HARVEST</div><h2>Collect the light<span>.</span></h2></div><div className="energy-count"><Zap size={15} fill="currentColor" /><b>{energy}</b><span>/ {maxEnergy}</span></div></div>
          <div className="energy-bar"><i style={{ width: `${Math.min(100, (energy / maxEnergy) * 100)}%` }} /></div>
          <div className="collect-bottom"><span><span className="online-dot" /> {energy < 1 ? 'Recharging…' : 'Core is stable'}</span><button className="harvest-btn" onPointerDown={tap}>HARVEST <Zap size={15} fill="currentColor" /></button><span className="rate">+{1 + power}–{3 + power} <small>per tap</small></span></div></section>
        <section className="quick-grid"><button className="quick-card" onClick={() => setTab('earn')}><div className="quick-icon"><Sparkles /></div><div><small>EXPLORE</small><b>Daily missions</b></div><ChevronRight /></button><button className="quick-card" onClick={() => setTab('games')}><div className="quick-icon blue"><Gamepad2 /></div><div><small>PLAY & EARN</small><b>Nebula arcade</b></div><ChevronRight /></button><button className="quick-card" onClick={() => setTab('universe')}><div className="quick-icon pink"><Orbit /></div><div><small>DISCOVER</small><b>New worlds</b></div><ChevronRight /></button></section>
        <section className="lower-grid"><div className="universe-card"><div className="card-head"><div><div className="section-kicker">BEYOND THE CORE</div><h3>Lumex Universe</h3></div><button className="text-link" onClick={() => setTab('universe')}>Explore <ArrowUpRight size={14} /></button></div>
          <div className="world-path">{WORLDS.map((w, i) => { const u = S?.worlds?.[i]?.unlocked; return <div className={`world ${u ? 'unlocked' : 'locked'}`} key={w.name}><div className={`world-planet p${i}`}>{u ? <span /> : <LockKeyhole size={15} />}</div><b>{w.name}</b><small>{u ? 'OPEN' : `CORE LV. ${levelNeed[i]}`}</small></div> })}</div></div>
          <div className="daily-card"><div className="daily-art"><div className="gift-box"><span /><i /></div><div className="gift-aura" /></div><div className="daily-info"><div className="section-kicker">DAILY PULSE</div><h3>{dailyReady ? 'A gift from the cosmos' : 'Pulse collected'}</h3><p>{dailyReady ? 'One small reward every 24 hours.' : `Next reward in ${fmtTime(dailyRemain)}.`}</p>
            <button className={`claim-btn ${dailyReady ? '' : 'claimed'}`} disabled={!dailyReady || !!busy} onClick={doDaily}>{dailyReady ? 'CLAIM +2' : <><Check size={14} /> COLLECTED</>}</button></div></div></section>
      </>}

      {tab === 'upgrade' && <section className="page-section compact"><div className="page-heading"><div className="eyebrow"><span className="pulse" /> CORE EVOLUTION</div><h1>Upgrade <em>your Core.</em></h1><p>Spend LMX Points to improve your energy system and earning power. Purchases are saved on the server.</p></div>
        <div className="upgrade-grid">{UPGRADES.map((item) => {
          const u = S.upgrades[item.id], Icon = item.icon, maxed = u.cost == null, can = !maxed && balance >= u.cost
          return <article className="upgrade-card" key={item.id}><div className="upgrade-card-top"><div className="upgrade-icon"><Icon /></div><span>LV. {u.level}/{S.upgrades.max}</span></div><h3>{item.name}</h3><p>{item.desc}</p><div className="upgrade-benefit">✦ {maxed ? 'Maximum level' : item.benefit(u.level)}</div>
            <button className="upgrade-buy" disabled={maxed || !can || !!busy} onClick={() => buy(item.id, u.level)}><span>{maxed ? 'MAXED' : can ? 'UPGRADE' : 'NEED MORE'}</span>{!maxed && <b>◆ {u.cost.toLocaleString()}</b>}</button></article>
        })}</div></section>}

      {tab === 'earn' && <section className="page-section compact"><div className="page-heading"><div className="eyebrow"><span className="pulse" /> YOUR PATH TO POWER</div><h1>Earn <em>light.</em></h1><p>Every mission is checked by the server. Each reward can be collected once.</p></div>
        <div className="mission-list">
          <article className="mission-row"><div className="mission-icon"><Sparkles /></div><div className="mission-text"><small>DAILY</small><h3>Daily Pulse</h3><p>{dailyReady ? 'Ready to claim' : `Next in ${fmtTime(dailyRemain)}`}</p></div><div className="mission-reward"><b>+2</b><small>LMX</small></div><button className={`mission-action ${dailyReady ? '' : 'finished'}`} disabled={!dailyReady || !!busy} onClick={doDaily}>{dailyReady ? <ChevronRight size={18} /> : <Check size={17} />}</button></article>
          <article className="challenge-card"><div className="challenge-head"><div><small>7-DAY CHALLENGE</small><h3>Day {Math.min(7, (ch?.day || 0) + (ch?.ready ? 1 : 0))} of 7</h3></div><button className={`mission-action ${ch?.ready ? '' : 'finished'}`} disabled={!ch?.ready || !!busy} onClick={doChallenge}>{ch?.ready ? <ChevronRight size={18} /> : <Check size={17} />}</button></div>
            <div className="challenge-days">{(ch?.rewards || []).map((r, i) => <div key={i} className={`cday ${i < ch.day ? 'done' : ''} ${ch.ready && i === ch.day ? 'now' : ''}`}><small>D{i + 1}</small><b>+{r}</b></div>)}</div>
            <p className="challenge-note">{ch?.ready ? 'Today’s reward is ready.' : `Next day in ${fmtTime(chRemain)}. Miss a day and the streak restarts.`}</p></article>
          <article className="mission-row"><div className="mission-icon"><CircleHelp /></div><div className="mission-text"><small>KNOWLEDGE</small><h3>Mind of the Cosmos</h3><p>Answer one logic question</p></div><div className="mission-reward"><b>+1</b><small>LMX</small></div><button className={`mission-action ${claimedIds.includes('quiz') ? 'finished' : ''}`} disabled={claimedIds.includes('quiz') || !!busy} onClick={startQuiz}>{claimedIds.includes('quiz') ? <Check size={17} /> : <ChevronRight size={18} />}</button></article>
          <article className="mission-row"><div className="mission-icon"><Gamepad2 /></div><div className="mission-text"><small>ARCADE</small><h3>Enter the Arcade</h3><p>{claimedIds.includes('arcade') ? 'Completed' : S.arcade?.played ? 'Game played. Claim it!' : 'Finish any arcade game once'}</p></div><div className="mission-reward"><b>+2</b><small>LMX</small></div><button className={`mission-action ${claimedIds.includes('arcade') ? 'finished' : ''}`} disabled={claimedIds.includes('arcade') || !S.arcade?.played || !!busy} onClick={() => doMission('arcade')}>{claimedIds.includes('arcade') ? <Check size={17} /> : S.arcade?.played ? <ChevronRight size={18} /> : <LockKeyhole size={15} />}</button></article>
          <article className="mission-row"><div className="mission-icon"><Users /></div><div className="mission-text"><small>ALLIANCE</small><h3>Bring a new explorer</h3><p>{claimedIds.includes('invite') ? 'Completed' : S.invite_ready ? 'A friend joined. Claim it!' : 'A friend must join and make a first tap'}</p></div><div className="mission-reward"><b>+3</b><small>LMX</small></div><button className={`mission-action ${claimedIds.includes('invite') ? 'finished' : ''}`} disabled={claimedIds.includes('invite') || !S.invite_ready || !!busy} onClick={() => doMission('invite')}>{claimedIds.includes('invite') ? <Check size={17} /> : S.invite_ready ? <ChevronRight size={18} /> : <LockKeyhole size={15} />}</button></article>
        </div></section>}

      {tab === 'games' && <section className="page-section compact"><div className="page-heading"><div className="eyebrow"><span className="pulse" /> TEST YOUR INSTINCT</div><h1>Nebula <em>arcade.</em></h1><p>Entry {S.arcade.cost} LMX · reward up to {S.arcade.max_reward} LMX by your score · {Math.max(0, S.arcade.daily_limit - S.arcade.plays_24h)} plays left today.</p></div>
        <div className="arcade-grid">{GAMES.map((g) => { const Icon = g.icon; return <button key={g.id} className="arcade-card" disabled={!!busy || balance < S.arcade.cost} onClick={() => playGame(g)}><div className="arcade-art"><Icon size={30} /></div><h3>{g.name}</h3><p>{g.desc}</p><span className="arcade-fee">{balance < S.arcade.cost ? `NEED ${S.arcade.cost} LMX` : `PLAY · ◆ ${S.arcade.cost}`}</span></button> })}</div></section>}

      {tab === 'universe' && <section className="page-section compact universe-page"><div className="page-heading"><div className="eyebrow"><span className="pulse" /> MAP OF THE KNOWN LIGHT</div><h1>Your <em>universe.</em></h1></div>
        <Universe worlds={S.worlds} level={level} crystalPoints={Number(S.crystal_points)} rate={S.crystal_rate} onBreak={breakCrystal} onExchange={exchange} /></section>}

      {tab === 'friends' && <section className="page-section compact"><div className="page-heading"><div className="eyebrow"><span className="pulse" /> LIGHT IS STRONGER TOGETHER</div><h1>Build your <em>alliance.</em></h1></div>
        <div className="invite-card"><div className="invite-symbol"><Users /></div><div className="section-kicker">ALLIANCE PROTOCOL</div><h2>Bring light<br />to another world.</h2><p>You get <b>+5 LMX</b> and your friend gets <b>+2 LMX</b> after they open LUMEX and make their first Core tap.</p>
          <div className="invite-actions"><button className="primary-btn" onClick={invite}>INVITE <ArrowUpRight size={16} /></button><button className="ghost-btn" onClick={copyLink}><Copy size={15} /> COPY LINK</button></div>
          <div className="invite-bottom"><span>JOINED {S.completed}/{S.total}</span><b>EARNED {S.earned} LMX</b></div></div>
        <div className="friend-list">{(S.friends || []).length === 0 && <p className="friend-empty">No explorers yet. Share your link to start your alliance.</p>}
          {(S.friends || []).map((f, i) => <div className="friend-row" key={i}><div className="friend-av">{String(f.name || '?')[0].toUpperCase()}</div><div className="friend-name"><b>{f.name}</b><small>{f.status === 'completed' ? 'Reward received' : f.status === 'rejected' ? 'Not eligible' : 'Waiting for first Core tap'}</small></div><span className={`friend-st ${f.status}`}>{f.status === 'completed' ? `+${f.reward}` : f.status === 'rejected' ? '—' : '…'}</span></div>)}</div></section>}
    </main>

    <nav className="mobile-bottom-nav" aria-label="Main navigation">{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setMenu(false) }}><Icon size={19} /><span>{label}</span></button>)}</nav>
    {toast && <div className="toast"><Sparkles size={16} />{toast}</div>}

    {quiz && <div className="modal-backdrop" onClick={() => quiz.answered !== null && setQuiz(null)}><div className="modal" onClick={(e) => e.stopPropagation()}><div className="section-kicker">MIND OF THE COSMOS</div><h2 style={{ fontSize: 20 }}>{quiz.q}</h2>
      {quiz.answered === null ? <div className="quiz-options">{(quiz.options || []).map((o, i) => <button key={i} className="quiz-opt" disabled={!!busy} onClick={() => answerQuiz(i)}>{o}</button>)}</div>
        : <><p>{quiz.answered ? `Correct! +${quiz.reward} LMX` : 'Not this time. This question is used up.'}</p><button className="primary-btn" onClick={() => setQuiz(null)}>CLOSE</button></>}</div></div>}

    {game && <div className="game-overlay"><div className="game-bar"><b>{game.g.name}</b>{game.phase === 'play' && <button className="icon-btn" onClick={() => setGame(null)} aria-label="Quit"><X size={16} /></button>}</div>
      {game.phase === 'play' && <><game.g.Comp onDone={gameDone} /><div className="game-how">{game.g.how}</div></>}
      {game.phase === 'settling' && <div className="game-result"><h2>Checking score…</h2></div>}
      {game.phase === 'result' && <div className="game-result"><div className="section-kicker">RESULT</div><h2>{game.res ? `${game.res.score} points` : 'Result not accepted'}</h2>
        <p>{game.res ? (game.res.reward > 0 ? `Server confirmed: +${game.res.reward} LMX (entry was ${S.arcade.cost}).` : 'No reward this time. Score at least 5 to earn LMX.') : (ERR[game.error] || 'The server could not verify this game.')}</p>
        <div className="invite-actions"><button className="primary-btn" onClick={() => setGame(null)}>BACK</button></div></div>}
    </div>}
  </div>
}

function Gate({ status }) {
  const msg = { loading: ['Connecting to the Core…', ''], notelegram: ['Open LUMEX in Telegram', `This app runs as a Telegram Mini App. Open @Lumex_universe_bot and press Open Lumex.`], expired: ['Session expired', 'Close this window and reopen LUMEX from the bot.'], network: ['No connection', 'Check your internet and reopen LUMEX.'], error: ['Something went wrong', 'Please reopen LUMEX in a moment.'] }[status] || ['', '']
  return <div className="gate"><img src={brandImg} alt="LUMEX" /><h2>{msg[0]}</h2><p>{msg[1]}</p></div>
}

function LumexMark() { return <svg viewBox="0 0 100 100" className="lumex-mark" aria-hidden="true"><defs><linearGradient id="lm" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff" /><stop offset=".48" stopColor="#c9a8ff" /><stop offset="1" stopColor="#6d25ff" /></linearGradient></defs><path d="M19 11 L19 72 L80 72 L80 88 L5 88 L5 11 Z" fill="url(#lm)" /><path d="M34 11 L57 11 L57 54 L34 54 Z" fill="#7c36ff" /><path d="M34 11 L57 11 L57 54 L34 54 Z" fill="url(#lm)" opacity=".7" /><path d="M19 72 L57 54 L80 72 Z" fill="#a67aff" opacity=".55" /></svg> }

createRoot(document.getElementById('root')).render(<App />)
