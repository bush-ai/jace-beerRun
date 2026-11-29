import {describe,expect,it} from 'vitest'
import {advance,choose,meets,restore,serialize,start} from './engine'

describe('front office simulation',()=>{
  it('checks conditions and blocks conditional choices until unlocked',()=>{
    const game = advance(advance(start(12)))
    expect(meets(game,[{kind:'stat',id:'morale',min:72},{kind:'member',id:'patch',absent:false}])).toBe(true)
    expect(choose(game,'clip','brand')).toBe(game)
    const signed = choose(game,'sponsor','sign')
    expect(choose(signed,'clip','brand').stats.fans).toBe(76)
  })
  it('applies choices once and updates the roster and balance',()=>{
    const game = advance(start())
    const next = choose(game,'trade','trade')
    expect(next.roster).not.toContain('patch')
    expect(next.stats.budget).toBe(game.stats.budget+1800)
    expect(next.flags).toContain('traded')
    expect(choose(next,'trade','trade')).toBe(next)
  })
  it('delivers delayed events on the scheduled day',()=>{
    const game = choose(start(),'scrim','pay')
    expect(game.relationships.rook).toBe(65)
    expect(advance(game).pending).not.toContain('receipt')
    expect(advance(advance(game)).pending).toContain('receipt')
  })
  it('restores the full save and continues the same random sequence',()=>{
    const game = advance(choose(start(42),'scrim','pay'))
    const loaded = restore(serialize(game))
    expect(loaded).toEqual(game)
    expect(advance(advance(loaded!))).toEqual(advance(advance(game)))
    expect(restore('{}')).toBeNull()
    expect(restore(serialize({...game,pending:['unknown']}))).toBeNull()
  })
  it('finishes the prologue and freezes the game clock',()=>{
    let game = start()
    for (let i=0;i<5;i++) game = advance(game)
    const ending = choose(game,'final','submit')
    expect(ending.ending).toBe('steady')
    expect(advance(ending)).toBe(ending)
  })
})
