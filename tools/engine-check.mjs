// Keeps engines reusable: they may import only their own files, plus three in files ending .three.ts.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'
const bad = []
for (const pack of readdirSync('engine', { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const root = join('engine', pack.name)
  for (const need of ['index.ts', 'README.md']) if (!existsSync(join(root, need))) bad.push(`${root} has no ${need}`)
  const files = readdirSync(root, { recursive: true }).map(String)
  if (!files.some((f) => f.endsWith('.test.ts'))) bad.push(`${root} has no tests`)
  for (const f of files.filter((f) => f.endsWith('.ts'))) {
    const path = join(root, f), text = readFileSync(path, 'utf8')
    for (const [, from] of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const inside = from.startsWith('.') && normalize(join(dirname(path), from)).startsWith(root + sep)
      const three = /^three($|\/)/.test(from) && f.endsWith('.three.ts')
      const testing = from.startsWith('node:') && f.endsWith('.test.ts')
      if (!inside && !three && !testing) bad.push(`${path} imports ${from}`)
    }
  }
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
console.log('engines are self-contained')
