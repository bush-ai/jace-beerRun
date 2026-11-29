import {afterEach,describe,expect,it,vi} from 'vitest'
import {clearScores,loadScores,saveScore} from './scores'

describe('best runs',()=>{
  afterEach(()=>vi.unstubAllGlobals())
  it('keeps the best five by beers, breaking ties by distance, and clears them',()=>{
    const data = new Map<string,string>()
    vi.stubGlobal('localStorage',{
      getItem:(key:string)=>data.get(key) ?? null,
      setItem:(key:string,value:string)=>data.set(key,value),
      removeItem:(key:string)=>data.delete(key),
    })
    for (const [beers,distance] of [[3,100],[5,100],[5,200],[1,500],[2,400],[4,100]]) {
      saveScore({beers,distance})
    }
    expect(loadScores()).toEqual([
      {beers:5,distance:200},{beers:5,distance:100},{beers:4,distance:100},
      {beers:3,distance:100},{beers:2,distance:400},
    ])
    expect(clearScores()).toBe(true)
    expect(loadScores()).toEqual([])
  })
  it('handles unavailable or invalid storage without interrupting play',()=>{
    vi.stubGlobal('localStorage',{getItem:()=>'{',setItem:()=>{throw Error()},removeItem:()=>{throw Error()}})
    expect(loadScores()).toEqual([])
    expect(()=>saveScore({beers:2,distance:50})).not.toThrow()
    expect(clearScores()).toBe(false)
  })
})
