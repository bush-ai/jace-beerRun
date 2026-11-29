import {describe,expect,it} from 'vitest'
import {createDialogueDeck,dialogue} from './dialogue'

describe('beer dialogue',()=>{
  it('plays every line once before reshuffling, without repeating at the boundary',()=>{
    const next = createDialogueDeck(()=>.5)
    const first = Array.from({length:70},next)
    const second = Array.from({length:70},next)
    expect(dialogue).toHaveLength(70)
    expect(new Set(first).size).toBe(70)
    expect(new Set(second).size).toBe(70)
    expect(first[69]).not.toBe(second[0])
    expect(new Set(first)).toEqual(new Set(dialogue))
  })
})
