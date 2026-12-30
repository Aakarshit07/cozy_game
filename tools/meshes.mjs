import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 320, height: 180 } })
await p.addInitScript(() => { try { localStorage.clear() } catch {} })
p.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1 })
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?lit&time=0.42`)
await p.waitForFunction(() => window.game, null, { timeout: 90000 })
const { rows, missed } = await p.evaluate(async () => {
  const { inspectShape } = await import('/engine/perf/index.ts')
  const g = window.game, { wardrobe } = g.dressing, seen = new Set(), rows = []
  g.renderer.setAnimationLoop(null)
  const trail = (o) => { const t = []; for (; o.parent; o = o.parent) t.unshift(o.name || o.parent.children.indexOf(o)); return t.join('/') }
  const look = (label) => g.scene.traverse((o) => {
    const geometry = o.geometry, at = geometry?.attributes.position
    if (!o.isMesh || !at || seen.has(geometry)) return
    seen.add(geometry)
    const flat = (a) => a && (a.isInterleavedBufferAttribute || a.normalized ? Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent((i / a.itemSize) | 0, i % a.itemSize)) : a.array)
    const shape = { position: flat(at), normal: flat(geometry.attributes.normal), index: geometry.index?.array }
    const oneSided = [o.material].flat().every((m) => m.side === 0 && !m.isShaderMaterial)
    const add = (name, range) => { const r = inspectShape({ ...shape, ...range }); rows.push({ mesh: name, ...r, insideOut: oneSided ? r.insideOut : 0 }) }
    if (!o.isBatchedMesh) return add(label + trail(o), {})
    for (let i = 0; i < o.instanceCount + 999; i++) {
      let r
      try { r = o.getGeometryRangeAt(i) } catch { break }
      if (!r) break
      add(`${label}${trail(o)} model ${i}`, { start: r.start, count: r.count })
    }
  })
  look('')
  wardrobe.dressFor(null)
  const missed = new Set(wardrobe.slots.flatMap((s) => wardrobe.choices(s.id).map((c) => c.id)))
  for (let seed = 1; seed < 200 && missed.size; seed++) {
    const outfit = wardrobe.random(seed), fresh = Object.values(outfit).filter((w) => missed.has(w.piece))
    if (!fresh.length) continue
    wardrobe.wearAll(outfit)
    g.step(1 / 60, 100 + seed)
    for (const w of fresh) missed.delete(w.piece)
    look('outfit ' + seed + ' ')
  }
  return { rows, missed: [...missed] }
})
const sum = (k) => rows.reduce((s, r) => s + r[k], 0), FAULTS = ['empty', 'broken', 'unlit', 'insideOut']
const bad = rows.filter((r) => FAULTS.some((k) => r[k]))
if (bad.length) { console.table(bad.map(({ area, ...r }) => r)); process.exitCode = 1 }
console.log(`${rows.length} meshes, ${sum('triangles')} triangles: ${FAULTS.map((k) => `${sum(k)} ${k}`).join(', ')}`)
if (missed.length) { console.log('clothes never seen: ' + missed.join()); process.exitCode = 1 }
await b.close()
