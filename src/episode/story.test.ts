import {describe,expect,it} from 'vitest'
import {resolveOffer,offerCost} from './story'

describe('Mook negotiation',()=>{
  it('rejects offers below the relevant threshold',()=>{
    expect(resolveOffer(1900,false,false)).toBe('low')
    expect(resolveOffer(1600,true,false)).toBe('low')
    expect(resolveOffer(1500,true,true)).toBe('low')
  })
  it('rewards checking the offer and bundling travel',()=>{
    expect(resolveOffer(1600,true,true)).toBe('deal')
    expect(offerCost(1600,true)).toBe(1800)
    expect(resolveOffer(2000,false,false)).toBe('deal')
  })
  it('accounts for travel when determining whether the team overspent',()=>{
    expect(resolveOffer(2300,false,false)).toBe('deal')
    expect(resolveOffer(2300,true,false)).toBe('overpay')
    expect(resolveOffer(3000,false,false)).toBe('overpay')
  })
})
