import { readFileSync } from 'node:fs'
const { systems, steps } = JSON.parse(readFileSync(new URL('../docs/story-map.json', import.meta.url))), LAST = 6, faults = []
const byId = new Map(steps.map((s) => [s.id, s])), when = (s) => s.at[0] * 10 + s.at[1]
const used = new Set(steps.flatMap((s) => s.needs ?? []))
if (byId.size !== steps.length) faults.push('two steps share a name')
for (const s of steps) {
  for (const n of s.needs ?? []) {
    const from = byId.get(n)
    if (!from) { faults.push(`${s.id}: needs "${n}", which nothing gives`); continue }
    if (when(from) > when(s)) faults.push(`${s.id}: needs "${n}" before it can be had`)
    if (s.main && !from.main) faults.push(`${s.id}: the main story waits for the side story "${n}"`)
  }
  if (s.main && !used.has(s.id) && !s.returns && s.id !== 'long table') faults.push(`${s.id}: opens nothing`)
  if (!s.main && !s.returns) faults.push(`${s.id}: never comes back`)
  if (s.returns < s.at[0]) faults.push(`${s.id}: comes back before it happens`)
}
const reach = (id, seen = new Set()) => {
  for (const n of byId.get(id)?.needs ?? []) if (!seen.has(n)) reach(n, seen.add(n))
  return seen
}
for (const s of steps) if (reach(s.id).has(s.id)) faults.push(`${s.id}: needs itself`)
for (const s of systems) {
  s.in.forEach((c, i) => { if (i && c - s.in[i - 1] > 2) faults.push(`${s.name}: forgotten between chapters ${s.in[i - 1]} and ${c}`) })
  if (LAST - s.in.at(-1) > 1) faults.push(`${s.name}: gone by the ending`)
}
for (let c = 0; c <= LAST; c++) {
  const fresh = systems.filter((s) => s.in[0] === c).length, main = steps.filter((s) => s.main && s.at[0] === c).length
  if (fresh > 6) faults.push(`chapter ${c}: teaches ${fresh} new systems at once`)
  if (c && main < 3) faults.push(`chapter ${c}: only ${main} main steps`)
}
const rows = Object.fromEntries(systems.map((s) => [s.name, { built: s.built, ...Object.fromEntries(Array.from({ length: LAST + 1 }, (_, c) => [`ch ${c}`, s.in[0] === c ? 'starts' : s.in.includes(c) ? 'used' : ''])) }]))
console.table(rows)
console.table(Object.fromEntries(Array.from({ length: LAST + 1 }, (_, c) => [`chapter ${c}`, { main: steps.filter((s) => s.main && s.at[0] === c).length, side: steps.filter((s) => !s.main && s.at[0] === c).length, 'new systems': systems.filter((s) => s.in[0] === c).length }])))
console.log(faults.length ? faults.map((f) => `FAULT ${f}`).join('\n') : 'no faults')
process.exitCode = faults.length ? 1 : 0
