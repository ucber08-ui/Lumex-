import React, { useEffect, useRef, useState } from 'react'

// Every game reports a score from 0 to 100 through onDone(score).
// The server re-validates it (session, elapsed time, daily limit) and decides the real reward.

function setupCanvas(canvas, wrap) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = Math.max(200, wrap.clientWidth), H = Math.max(200, wrap.clientHeight)
  canvas.width = W * dpr; canvas.height = H * dpr
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px'
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, W, H }
}
const rnd = (a, b) => a + Math.random() * (b - a)
function localPos(e, canvas) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
function diamond(ctx, x, y, r, fill, glow) {
  ctx.save(); ctx.shadowColor = glow || fill; ctx.shadowBlur = 16; ctx.fillStyle = fill
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.restore()
}
function hud(ctx, W, left, right) {
  ctx.save(); ctx.font = '700 13px "Space Grotesk",sans-serif'; ctx.fillStyle = '#d9c7ff'; ctx.textBaseline = 'top'
  ctx.textAlign = 'left'; ctx.fillText(left, 14, 12); ctx.textAlign = 'right'; ctx.fillText(right, W - 14, 12); ctx.restore()
}
function bg(ctx, W, H, stars, t) {
  ctx.fillStyle = '#0a0614'; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#c7b4ff'
  for (const s of stars) { const y = (s.y + t * s.v) % H; ctx.globalAlpha = s.a; ctx.fillRect(s.x, y, s.s, s.s) }
  ctx.globalAlpha = 1
}
const makeStars = (W, H) => Array.from({ length: 50 }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(1, 2.2), a: rnd(.2, .7), v: rnd(8, 30) }))

function useGameLoop(onDone, build) {
  const wrap = useRef(null), canvas = useRef(null), done = useRef(false)
  useEffect(() => {
    const { ctx, W, H } = setupCanvas(canvas.current, wrap.current)
    const finish = (score) => { if (done.current) return; done.current = true; onDone(Math.max(0, Math.min(100, Math.round(score)))) }
    const game = build({ ctx, W, H, canvas: canvas.current, finish })
    let raf = 0, last = performance.now(), alive = true
    const frame = (now) => {
      if (!alive) return
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      game.update(dt); game.draw()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const down = (e) => { e.preventDefault(); game.down?.(localPos(e, canvas.current)) }
    const move = (e) => { game.move?.(localPos(e, canvas.current)) }
    const el = canvas.current
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move)
    return () => { alive = false; cancelAnimationFrame(raf); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move) }
  }, [])
  return { wrap, canvas }
}

/* ---------- 1. Crystal Rush: tap crystals for 30 seconds. 25 crystals = 100 ---------- */
export function CrystalRush({ onDone }) {
  const { wrap, canvas } = useGameLoop(onDone, ({ ctx, W, H, finish }) => {
    let t = 0, spawn = 0, got = 0, id = 0
    const stars = makeStars(W, H), cr = [], fx = []
    return {
      update(dt) {
        t += dt; spawn -= dt
        if (spawn <= 0 && cr.length < 4) { cr.push({ id: id++, x: rnd(40, W - 40), y: rnd(70, H - 60), r: rnd(15, 22), age: 0, life: 1.35 }); spawn = 0.42 }
        for (let i = cr.length - 1; i >= 0; i--) { cr[i].age += dt; if (cr[i].age > cr[i].life) cr.splice(i, 1) }
        for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > .45) fx.splice(i, 1) }
        if (t >= 30) finish(got * 4)
      },
      draw() {
        bg(ctx, W, H, stars, t)
        for (const c of cr) {
          const k = 1 - c.age / c.life
          ctx.save(); ctx.strokeStyle = 'rgba(190,150,255,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 1.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke(); ctx.restore()
          diamond(ctx, c.x, c.y, c.r * (0.7 + .3 * k), '#b78aff', '#8c4cff')
        }
        for (const f of fx) { ctx.save(); ctx.globalAlpha = 1 - f.t / .45; ctx.strokeStyle = '#e6d6ff'; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + f.t * 90, 0, 7); ctx.stroke(); ctx.restore() }
        hud(ctx, W, `TIME ${Math.max(0, Math.ceil(30 - t))}s`, `CRYSTALS ${got}`)
      },
      down({ x, y }) {
        for (let i = cr.length - 1; i >= 0; i--) {
          const c = cr[i]
          if (Math.hypot(c.x - x, (c.y - y) * .8) < c.r + 16) { cr.splice(i, 1); got++; fx.push({ x: c.x, y: c.y, t: 0 }); break }
        }
      },
    }
  })
  return <div className="game-wrap" ref={wrap}><canvas ref={canvas} /></div>
}

/* ---------- 2. Lumex Memory: 8 pairs. Fewer moves = more points ---------- */
const SYMBOLS = ['✦', '◆', '●', '▲', '■', '✚', '☾', '❖']
export function LumexMemory({ onDone }) {
  const [cards] = useState(() => [...SYMBOLS, ...SYMBOLS].map((s, i) => ({ s, i, k: Math.random() })).sort((a, b) => a.k - b.k))
  const [open, setOpen] = useState([]), [matched, setMatched] = useState([]), [moves, setMoves] = useState(0), [left, setLeft] = useState(90)
  const lock = useRef(false), done = useRef(false), st = useRef({ matched: 0, moves: 0 })
  st.current = { matched: matched.length / 2, moves }
  const end = (score) => { if (done.current) return; done.current = true; onDone(Math.max(0, Math.min(100, Math.round(score)))) }
  useEffect(() => {
    let l = 90
    const t = setInterval(() => {
      l -= 1; setLeft(l)
      if (l <= 0) { clearInterval(t); end(st.current.matched * 5) }
    }, 1000)
    return () => clearInterval(t)
  }, [])
  const flip = (idx) => {
    if (lock.current || open.includes(idx) || matched.includes(idx) || done.current) return
    const next = [...open, idx]; setOpen(next)
    if (next.length === 2) {
      lock.current = true; const m = moves + 1; setMoves(m)
      const [a, b] = next
      setTimeout(() => {
        if (cards[a].s === cards[b].s) {
          const nm = [...matched, a, b]; setMatched(nm)
          if (nm.length === 16) end(Math.max(15, 100 - (m - 8) * 7))
        }
        setOpen([]); lock.current = false
      }, 650)
    }
  }
  return <div className="memory-wrap">
    <div className="memory-hud"><span>TIME {left}s</span><span>MOVES {moves}</span><span>PAIRS {matched.length / 2}/8</span></div>
    <div className="memory-grid">{cards.map((c, idx) => {
      const show = open.includes(idx) || matched.includes(idx)
      return <button key={c.i} className={`memory-card ${show ? 'show' : ''} ${matched.includes(idx) ? 'ok' : ''}`} onClick={() => flip(idx)}><span>{show ? c.s : ''}</span></button>
    })}</div>
  </div>
}

/* ---------- 3. Meteor Dodge: survive 40 seconds, drag to steer. 2.5 points per second ---------- */
export function MeteorDodge({ onDone }) {
  const { wrap, canvas } = useGameLoop(onDone, ({ ctx, W, H, finish }) => {
    let t = 0, spawn = 0.4, px = W / 2
    const py = H - 70, stars = makeStars(W, H), met = []
    return {
      update(dt) {
        t += dt; spawn -= dt
        if (spawn <= 0) { met.push({ x: rnd(16, W - 16), y: -30, r: rnd(12, 26), v: rnd(150, 230) + t * 6, rot: rnd(0, 6) }); spawn = Math.max(.22, .7 - t * .012) }
        for (let i = met.length - 1; i >= 0; i--) {
          const m = met[i]; m.y += m.v * dt; m.rot += dt * 2
          if (m.y > H + 40) { met.splice(i, 1); continue }
          if (Math.hypot(m.x - px, m.y - py) < m.r + 11) return finish(t * 2.5)
        }
        if (t >= 40) finish(100)
      },
      draw() {
        bg(ctx, W, H, stars, t * 6)
        for (const m of met) {
          ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.rot); ctx.shadowColor = '#ff7a5c'; ctx.shadowBlur = 14; ctx.fillStyle = '#6b4a63'
          ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = m.r * (k % 2 ? .82 : 1); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) } ctx.closePath(); ctx.fill(); ctx.restore()
        }
        ctx.save(); ctx.shadowColor = '#a875ff'; ctx.shadowBlur = 18; ctx.fillStyle = '#d8c2ff'
        ctx.beginPath(); ctx.moveTo(px, py - 16); ctx.lineTo(px + 12, py + 12); ctx.lineTo(px, py + 6); ctx.lineTo(px - 12, py + 12); ctx.closePath(); ctx.fill(); ctx.restore()
        hud(ctx, W, `SURVIVE ${t.toFixed(1)}s / 40s`, `SCORE ${Math.min(100, Math.round(t * 2.5))}`)
      },
      down(p) { px = Math.max(14, Math.min(W - 14, p.x)) },
      move(p) { px = Math.max(14, Math.min(W - 14, p.x)) },
    }
  })
  return <div className="game-wrap" ref={wrap}><canvas ref={canvas} /></div>
}

/* ---------- 4. Space Shooter: auto-fire, drag to steer, 3 lives, 40 seconds. 5 points per asteroid ---------- */
export function SpaceShooter({ onDone }) {
  const { wrap, canvas } = useGameLoop(onDone, ({ ctx, W, H, finish }) => {
    let t = 0, spawn = .5, fire = 0, px = W / 2, lives = 3, kills = 0, hurt = 0
    const py = H - 70, stars = makeStars(W, H), ast = [], bul = []
    return {
      update(dt) {
        t += dt; spawn -= dt; fire -= dt; hurt = Math.max(0, hurt - dt)
        if (fire <= 0) { bul.push({ x: px, y: py - 18 }); fire = .2 }
        if (spawn <= 0) { const hp = Math.random() < .35 ? 2 : 1; ast.push({ x: rnd(22, W - 22), y: -30, r: 14 + hp * 6, hp, v: rnd(70, 120) + t * 2, rot: rnd(0, 6) }); spawn = Math.max(.42, .9 - t * .01) }
        for (let i = bul.length - 1; i >= 0; i--) { bul[i].y -= 520 * dt; if (bul[i].y < -10) bul.splice(i, 1) }
        for (let i = ast.length - 1; i >= 0; i--) {
          const a = ast[i]; a.y += a.v * dt; a.rot += dt
          let removed = false
          for (let j = bul.length - 1; j >= 0; j--) {
            if (Math.hypot(a.x - bul[j].x, a.y - bul[j].y) < a.r + 3) { bul.splice(j, 1); a.hp--; if (a.hp <= 0) { kills++; ast.splice(i, 1); removed = true; break } }
          }
          if (removed) continue
          if (a.y > H + 40) { ast.splice(i, 1); continue }
          if (Math.hypot(a.x - px, a.y - py) < a.r + 12) { ast.splice(i, 1); lives--; hurt = .4; if (lives <= 0) return finish(kills * 5) }
        }
        if (t >= 40) finish(kills * 5)
      },
      draw() {
        bg(ctx, W, H, stars, t * 8)
        for (const a of ast) {
          ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot); ctx.fillStyle = a.hp > 1 ? '#7a5a8f' : '#5d4a73'; ctx.shadowColor = '#a875ff'; ctx.shadowBlur = 10
          ctx.beginPath(); for (let k = 0; k < 8; k++) { const ang = k / 8 * Math.PI * 2, rr = a.r * (k % 2 ? .85 : 1); ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) } ctx.closePath(); ctx.fill(); ctx.restore()
        }
        ctx.fillStyle = '#e6d6ff'; for (const b of bul) ctx.fillRect(b.x - 1.5, b.y - 8, 3, 12)
        ctx.save(); ctx.globalAlpha = hurt > 0 && Math.floor(hurt * 20) % 2 ? .3 : 1; ctx.shadowColor = '#a875ff'; ctx.shadowBlur = 18; ctx.fillStyle = '#d8c2ff'
        ctx.beginPath(); ctx.moveTo(px, py - 18); ctx.lineTo(px + 14, py + 14); ctx.lineTo(px, py + 7); ctx.lineTo(px - 14, py + 14); ctx.closePath(); ctx.fill(); ctx.restore()
        hud(ctx, W, `LIVES ${'♥'.repeat(Math.max(0, lives))}  ${Math.max(0, Math.ceil(40 - t))}s`, `DESTROYED ${kills}`)
      },
      down(p) { px = Math.max(16, Math.min(W - 16, p.x)) },
      move(p) { px = Math.max(16, Math.min(W - 16, p.x)) },
    }
  })
  return <div className="game-wrap" ref={wrap}><canvas ref={canvas} /></div>
}
