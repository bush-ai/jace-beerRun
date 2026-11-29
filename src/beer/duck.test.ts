import {describe,expect,it} from 'vitest'
import {DUCK_TIMING,STEP,newRun,tick,type Input} from './runner'

const idle:Input={left:false,right:false,jump:false,duck:false}
const duck={...idle,duck:true}
function runWithoutObstacles() {
  const run=newRun(1)
  run.items=[]
  run.nextAt=Infinity
  return run
}
function advance(run:ReturnType<typeof newRun>,seconds:number,input:Input) {
  for(let i=0;i<Math.round(seconds/STEP);i++) tick(run,input)
}

describe('timed duck',()=>{
  it('keeps a tapped duck active for the minimum duration',()=>{
    const run=runWithoutObstacles()
    tick(run,duck)
    advance(run,DUCK_TIMING.minimum-STEP,idle)
    expect(run.duck).toBe(true)
    tick(run,idle)
    expect(run.duck).toBe(false)
  })
  it('extends a held duck, then stands automatically at the maximum',()=>{
    const run=runWithoutObstacles()
    tick(run,duck)
    advance(run,DUCK_TIMING.minimum,duck)
    expect(run.duck).toBe(true)
    advance(run,DUCK_TIMING.maximum-DUCK_TIMING.minimum-STEP,duck)
    expect(run.duck).toBe(true)
    tick(run,duck)
    expect(run.duck).toBe(false)
    advance(run,1,duck)
    expect(run.duck).toBe(false)
    tick(run,idle)
    tick(run,duck)
    expect(run.duck).toBe(true)
  })
  it('stands at the minimum after an early release even if pressed again',()=>{
    const run=runWithoutObstacles()
    tick(run,duck)
    tick(run,idle)
    tick(run,duck)
    advance(run,DUCK_TIMING.minimum-2*STEP,duck)
    expect(run.duck).toBe(false)
  })
  it('allows steering while ducking and prevents a simultaneous jump',()=>{
    const run=runWithoutObstacles()
    tick(run,{...duck,right:true,jump:true})
    expect(run.duck).toBe(true)
    expect(run.jump).toBe(0)
    advance(run,.2,{...duck,right:true})
    expect(run.x).toBeGreaterThan(1)
    expect(run.duck).toBe(true)
  })
  it('allows a fresh duck immediately after a short duck finishes',()=>{
    const run=runWithoutObstacles()
    tick(run,duck)
    advance(run,DUCK_TIMING.minimum,idle)
    expect(run.duck).toBe(false)
    tick(run,duck)
    expect(run.duck).toBe(true)
  })
})
