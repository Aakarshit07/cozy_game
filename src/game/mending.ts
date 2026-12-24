export type Job = { id: string; logs: number }
export type Trunk = { logs: number }

export function createMending(jobs: readonly Job[], trunks: readonly Trunk[], saved?: unknown) {
  const was = (saved && typeof saved === 'object' ? saved : {}) as { cut?: unknown; done?: unknown }
  const cut = trunks.map((t, i) => {
    const n = Array.isArray(was.cut) ? Number(was.cut[i]) : 0
    return Number.isFinite(n) ? Math.min(t.logs, Math.max(0, Math.floor(n))) : 0
  })
  const done = new Set<string>()
  const wood = () => cut.reduce((a, b) => a + b, 0) - jobs.reduce((a, j) => a + (done.has(j.id) ? j.logs : 0), 0)
  if (Array.isArray(was.done)) for (const j of jobs) if (was.done.includes(j.id) && wood() >= j.logs) done.add(j.id)
  return {
    get wood() { return wood() },
    left: (trunk: number) => trunks[trunk].logs - cut[trunk],
    done: (id: string) => done.has(id),
    get next() { return jobs.find((j) => !done.has(j.id)) },
    cut(trunk: number) {
      if (cut[trunk] >= trunks[trunk].logs) return false
      cut[trunk]++
      return true
    },
    mend(id: string) {
      const job = jobs.find((j) => j.id === id)
      if (!job || done.has(id) || wood() < job.logs) return false
      done.add(id)
      return true
    },
    toJSON: () => ({ cut: [...cut], done: [...done] }),
  }
}
export type Mending = ReturnType<typeof createMending>
