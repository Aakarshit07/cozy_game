const FLAG = 'hearthwood speed route'

const byLink = import.meta.env.DEV ? new URLSearchParams(location.search).get('route') : null

export const touring = byLink !== null || asked()
export const pictures = Number(byLink) || 420

function asked() {
  try {
    const it = sessionStorage.getItem(FLAG)
    sessionStorage.removeItem(FLAG)
    return it !== null
  } catch { return false }
}

export function askRoute() {
  try { sessionStorage.setItem(FLAG, '1') } catch { return false }
  location.reload()
  return true
}
