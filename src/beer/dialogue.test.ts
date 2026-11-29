import {describe,expect,it} from 'vitest'
import {createDialogueDeck,dialogue,dialogueCategories} from './dialogue'

describe('beer dialogue',()=>{
  it('plays every line once before reshuffling, without repeating at the boundary',()=>{
    const next = createDialogueDeck(()=>.5)
    const first = Array.from({length:90},next)
    const second = Array.from({length:90},next)
    expect(dialogue).toHaveLength(90)
    expect(new Set(first).size).toBe(90)
    expect(new Set(second).size).toBe(90)
    expect(first[89]).not.toBe(second[0])
    expect(new Set(first)).toEqual(new Set(dialogue))
  })

  it('switches categories whenever another category remains, including across decks',()=>{
    const category = new Map(Object.entries(dialogueCategories).flatMap(([name,lines]) =>
      lines.map(line => [line, name] as const)))
    for (const random of [()=>0, ()=>.5, ()=>.999]) {
      const next = createDialogueDeck(random)
      let previous: string | undefined
      for (let deck=0;deck<2;deck++) {
        const remaining = new Set(dialogue)
        for (let i=0;i<dialogue.length;i++) {
          const line = next()
          const current = category.get(line)
          expect(remaining.has(line)).toBe(true)
          if ([...remaining].some(candidate => category.get(candidate)!==previous)) {
            expect(current).not.toBe(previous)
          }
          remaining.delete(line)
          previous=current
        }
      }
    }
  })
})
