import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { LockKeyhole, Gem } from 'lucide-react'

export const WORLDS = [
  { name: 'Nova',    a: 0x4b2387, b: 0xd9c2ff, crystal: 0xc9a8ff, glow: 0x8c4cff },
  { name: 'Astral',  a: 0x1d4f8c, b: 0x9edaff, crystal: 0x7fd0ff, glow: 0x3d9bff },
  { name: 'Eclipse', a: 0x7a2a69, b: 0xffb6e4, crystal: 0xff7fd0, glow: 0xff3fb0 },
  { name: 'Void',    a: 0x2a2638, b: 0xb9b5ce, crystal: 0xe3e0ff, glow: 0x9a96c8 },
  { name: 'Elysium', a: 0x8a6420, b: 0xfff2bd, crystal: 0xffe08a, glow: 0xffc247 },
]
const COUNT = 40, R = 1.15

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// Same layout on every device: world + index always map to the same crystal on the planet.
export function crystalDirs(world) {
  const rand = mulberry32(world * 7919 + 13), golden = Math.PI * (3 - Math.sqrt(5)), out = []
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - ((i + .5) / COUNT) * 2, r = Math.sqrt(1 - y * y), th = i * golden + rand() * .5
    out.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).normalize())
  }
  return out
}

function buildPlanet(world, locked) {
  const W = WORLDS[world], geo = new THREE.IcosahedronGeometry(R, 5), pos = geo.attributes.position
  const ca = new THREE.Color(W.a), cb = new THREE.Color(W.b), col = new Float32Array(pos.count * 3), v = new THREE.Vector3(), c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n = .5 + .5 * (Math.sin(4.1 * v.x + 1.7 * world) * Math.cos(3.7 * v.y + world) + .5 * Math.sin(5.3 * v.z + 2 * world) + .35 * Math.sin(9 * v.x * v.y + world))
    const k = Math.max(0, Math.min(1, n * .7))
    c.copy(ca).lerp(cb, k); if (locked) c.multiplyScalar(.35)
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
    v.multiplyScalar(1 + (k - .35) * .035); pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals()
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: .08 }))
}

export default function Universe({ worlds, level, crystalPoints, rate, onBreak, onExchange }) {
  const wrap = useRef(null), live = useRef({}), [sel, setSel] = useState(0), [err, setErr] = useState('')
  const info = worlds?.[sel] || { unlocked: sel === 0, unlock_level: [1, 5, 10, 20, 30][sel], broken: [], value: sel + 1 }
  const props = useRef({}); props.current = { info, sel, onBreak }

  // one renderer for the lifetime of the screen
  useEffect(() => {
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) } catch (e) { setErr('WebGL is not available on this device.'); return }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    const el = wrap.current; el.appendChild(renderer.domElement)
    renderer.domElement.style.touchAction = 'none'; renderer.domElement.style.display = 'block'
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 50); camera.position.set(0, 0, 3.7)
    scene.add(new THREE.AmbientLight(0xffffff, .7))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(2.5, 2, 3); scene.add(sun)
    const rim = new THREE.PointLight(0x8c4cff, 8, 12); rim.position.set(-3, -1, 2); scene.add(rim)
    const starGeo = new THREE.BufferGeometry(), sp = []
    for (let i = 0; i < 350; i++) { const d = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 6); sp.push(d.x, d.y, d.z) }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3))
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xc7b4ff, size: .06, transparent: true, opacity: .8 })))
    const pivot = new THREE.Group(); scene.add(pivot)
    const L = live.current; Object.assign(L, { renderer, scene, camera, pivot, rim, anims: [], hits: [], crystals: [], planet: null, atmo: null, drag: null, vx: .1, busy: new Set() })

    const resize = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 300
      renderer.setSize(w, h); camera.aspect = w / h; camera.position.z = w / h < 0.8 ? 4.3 : 3.7; camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize); ro.observe(el); resize()

    const dom = renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
    const down = (e) => { dom.setPointerCapture?.(e.pointerId); L.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0 } }
    const move = (e) => {
      const d = L.drag; if (!d) return
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy)
      pivot.rotation.y += dx * .007; pivot.rotation.x = Math.max(-1.2, Math.min(1.2, pivot.rotation.x + dy * .007)); L.vx = dx * .007 * 30
    }
    const up = async (e) => {
      const d = L.drag; L.drag = null; if (!d) return
      if (d.moved > 8 || performance.now() - d.t > 450) return
      const r = dom.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const alive = L.hits.filter((h) => h.userData.alive)
      const hit = ray.intersectObjects(alive, false)[0]; if (!hit) return
      const idx = hit.object.userData.idx, { info, sel, onBreak } = props.current
      if (!info.unlocked || L.busy.has(idx)) return
      // front-facing only: ignore crystals on the far side of the planet
      const wp = hit.object.getWorldPosition(new THREE.Vector3()); if (wp.z < -.1) return
      L.busy.add(idx)
      try { const res = await onBreak(sel, idx); if (res?.ok) hideCrystal(L, idx) } finally { L.busy.delete(idx) }
    }
    dom.addEventListener('pointerdown', down); dom.addEventListener('pointermove', move); dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', () => { L.drag = null })

    let raf = 0, last = performance.now(), alive = true
    const loop = (now) => {
      if (!alive) return
      const dt = Math.min(.05, (now - last) / 1000); last = now
      if (!L.drag) { pivot.rotation.y += L.vx * dt; L.vx += (.12 - L.vx) * Math.min(1, dt * 1.5) }
      for (let i = L.anims.length - 1; i >= 0; i--) {
        const a = L.anims[i]; a.t += dt; const k = Math.min(1, a.t / a.dur)
        if (a.type === 'hide') { a.g.scale.setScalar(1 - k); a.g.rotation.y += dt * 12; if (k >= 1) { a.g.visible = false; L.anims.splice(i, 1) } }
        else { a.g.scale.setScalar(k); if (k >= 1) L.anims.splice(i, 1) }
      }
      const tt = now / 1000; L.crystals.forEach((g, i) => { if (g.visible && g.userData.shown) g.children[0].material.emissiveIntensity = .7 + .3 * Math.sin(tt * 2 + i) })
      renderer.render(scene, camera); raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); disposeWorld(L); renderer.dispose(); dom.remove(); live.current = {}
    }
  }, [])

  // rebuild the planet when the selected world (or its lock state) changes
  useEffect(() => {
    const L = live.current; if (!L.scene) return
    disposeWorld(L)
    const W = WORLDS[sel], planet = buildPlanet(sel, !info.unlocked); L.planet = planet; L.pivot.add(planet)
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 48, 48), new THREE.MeshBasicMaterial({ color: W.glow, transparent: true, opacity: info.unlocked ? .16 : .06, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }))
    L.atmo = atmo; L.pivot.add(atmo); L.rim.color.setHex(W.glow)
    const dirs = crystalDirs(sel), up = new THREE.Vector3(0, 1, 0)
    L.crystals = []; L.hits = []
    dirs.forEach((d, i) => {
      const g = new THREE.Group(); g.userData = { idx: i, shown: true }
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: W.crystal, emissive: W.glow, emissiveIntensity: .8, roughness: .25, metalness: .3, flatShading: true }))
      mesh.scale.set(.05, .13, .05); mesh.position.y = .05; g.add(mesh)
      const hit = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .06; hit.userData = { idx: i, alive: info.unlocked }; g.add(hit)
      g.position.copy(d).multiplyScalar(R * 0.995); g.quaternion.setFromUnitVectors(up, d)
      if (!info.unlocked) mesh.material.emissiveIntensity = .15
      L.pivot.add(g); L.crystals.push(g); L.hits.push(hit)
    })
    syncBroken(L, info.broken, false)
  }, [sel, info.unlocked])

  // keep crystals in sync with the server's list (hides broken ones, brings respawned ones back)
  useEffect(() => { const L = live.current; if (L.scene) syncBroken(L, info.broken, true) }, [JSON.stringify(info.broken), sel])

  const canExchange = crystalPoints >= rate
  return <div className="universe-view">
    <div className="world-tabs">{WORLDS.map((w, i) => {
      const u = worlds?.[i]?.unlocked ?? i === 0
      return <button key={w.name} className={`world-tab ${sel === i ? 'active' : ''} ${u ? '' : 'sealed'}`} onClick={() => setSel(i)}>
        <i style={{ background: `radial-gradient(circle at 35% 30%, #${WORLDS[i].b.toString(16).padStart(6, '0')}, #${WORLDS[i].a.toString(16).padStart(6, '0')})` }}>{u ? null : <LockKeyhole size={11} />}</i>
        <span>{w.name}</span>
      </button>
    })}</div>
    <div className="planet-box" ref={wrap}>
      {err && <div className="planet-msg">{err}</div>}
      {!info.unlocked && <div className="planet-msg lock"><LockKeyhole size={18} /> Reach Core Level {info.unlock_level} to open {WORLDS[sel].name}<small>Your level: {level}</small></div>}
      <div className="planet-hint">Drag to rotate · tap crystals · +{info.value} CP each</div>
    </div>
    <div className="crystal-bar">
      <div><small>CRYSTAL POINTS</small><b><Gem size={14} /> {crystalPoints}</b></div>
      <button className="primary-btn" disabled={!canExchange} onClick={onExchange}>
        {canExchange ? `EXCHANGE → ${Math.floor(crystalPoints / rate)} LMX` : `NEED ${rate} CP`}
      </button>
    </div>
  </div>
}

function hideCrystal(L, idx) {
  const g = L.crystals?.[idx]; if (!g || !g.userData.shown) return
  g.userData.shown = false; g.children[1].userData.alive = false; L.anims.push({ g, t: 0, dur: .28, type: 'hide' })
}
function syncBroken(L, broken, animate) {
  const set = new Set(broken || [])
  L.crystals.forEach((g, i) => {
    const hide = set.has(i)
    if (hide && g.userData.shown) {
      g.userData.shown = false; g.children[1].userData.alive = false
      if (animate) L.anims.push({ g, t: 0, dur: .28, type: 'hide' }); else g.visible = false
    } else if (!hide && !g.userData.shown) {
      g.userData.shown = true; g.visible = true; g.children[1].userData.alive = true; g.scale.setScalar(animate ? 0 : 1)
      if (animate) L.anims.push({ g, t: 0, dur: .4, type: 'show' })
    }
  })
}
function disposeWorld(L) {
  if (!L.pivot) return
  ;[...L.pivot.children].forEach((o) => {
    o.traverse((m) => { m.geometry?.dispose?.(); if (m.material) [].concat(m.material).forEach((x) => x.dispose()) })
    L.pivot.remove(o)
  })
  L.crystals = []; L.hits = []; L.anims = []
}
