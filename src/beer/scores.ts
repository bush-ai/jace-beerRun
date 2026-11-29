export type Score = {beers:number; distance:number}
const key = 'jace-beer-run.best-scores.v1'

export function loadScores():Score[] {
  try {
    const saved:unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((score):score is Score => score !== null && typeof score === 'object' &&
      Number.isSafeInteger(score.beers) && score.beers >= 0 &&
      Number.isSafeInteger(score.distance) && score.distance >= 0)
      .sort((a,b)=>b.beers-a.beers || b.distance-a.distance).slice(0,5)
  } catch { return [] }
}

export function saveScore(score:Score) {
  try {
    const scores = [...loadScores(),score].sort((a,b)=>b.beers-a.beers || b.distance-a.distance).slice(0,5)
    localStorage.setItem(key,JSON.stringify(scores))
  } catch { /* The game still works when browser storage is unavailable. */ }
}

export function clearScores():boolean {
  try { localStorage.removeItem(key); return true }
  catch { return false }
}
