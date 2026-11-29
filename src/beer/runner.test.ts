import {describe,expect,it} from 'vitest'
import {clearJumpBuffer,createCourse,newRun,pattern,speed,stepFrame,tick,type Input,type Run} from './runner'
import {playerY,project} from './road'
const idle:Input={left:false,right:false,jump:false,duck:false}
const advance=(run:Run,steps:number,input=idle)=>{
  for(let i=0;i<steps;i++) tick(run,input)
}
describe('Endless Beer Run',()=>{
  it('matches at 30, 60, and 120 FPS',()=>{
    const simulate=(fps:number)=>{
      const run=newRun(42)
      let accumulator=0
      for(let frame=0;frame<10*fps;frame++) {
        accumulator=stepFrame(accumulator,1/fps,()=>tick(run,{...idle,right:run.time>=2&&run.time<2.25}))
      }
      return run
    }
    expect(simulate(30)).toEqual(simulate(60))
    expect(simulate(60)).toEqual(simulate(120))
    expect(simulate(60).distance).toBeGreaterThan(1400)
  })
  it('projects equal depth steps as increasingly large screen steps',()=>{
    const samples=[1200,1000,800,600,400,200,0].map(gap=>project(960,480,1,gap))
    for(let i=2;i<samples.length;i++) {
      expect(samples[i].y-samples[i-1].y).toBeGreaterThan(samples[i-1].y-samples[i-2].y)
      expect(samples[i].scale).toBeGreaterThan(samples[i-1].scale)
    }
    expect(samples.at(-1)?.y).toBe(playerY)
    expect(project(960,480,1,-100).y).toBeGreaterThan(playerY)
  })
  it('keeps the original opening and gently raises speed with the first beers',()=>{
    const run=newRun()
    advance(run,1)
    const firstHazard=run.items.find(item=>item.kind!=='beer')!
    expect(firstHazard.at).toBe(620)
    expect(speed(0)).toBe(205)
    expect(speed(1)-speed(0)).toBeGreaterThan(7)
    expect(speed(2)/speed(0)).toBeLessThan(1.2)
    for(let index=0;index<12;index++) {
      expect(pattern(createCourse(index),index,2,400).filter(item=>item.kind!=='beer')).toHaveLength(1)
    }
  })
  it('changes one lane per press and collects beers without pausing',()=>{
    const run=newRun()
    advance(run,150)
    expect(run.beers).toBe(1)
    expect(run.drink).toBeGreaterThan(0)
    const before=run.distance
    advance(run,24,{...idle,right:true})
    expect(run.lane).toBe(2)
    expect(run.x).toBeGreaterThan(1.65)
    expect(run.distance-before).toBeGreaterThan(40)
  })
  it.each([0,4,9,18])('handles ducking, collisions, and jumps at %i beers',beers=>{
    const encounter=(kind:'banner'|'crate',input:Input)=>{
      const run=newRun()
      run.beers=beers
      run.nextAt=Infinity
      run.items=[{at:speed(beers)*.27,lane:1,kind}]
      advance(run,50,input)
      return run.health
    }
    expect(encounter('banner',idle)).toBe(2)
    expect(encounter('banner',{...idle,duck:true})).toBe(3)
    expect(encounter('crate',idle)).toBe(2)
    expect(encounter('crate',{...idle,jump:true})).toBe(3)
  })
  it('keeps a safe route in every pattern and allows crossing at top speed',()=>{
    for(let beers=0;beers<=20;beers++) {
      for(let index=0;index<30;index++) {
        const course=createCourse(index)
        const row=pattern(course,index,beers,400)
        const blocked=new Set(row.filter(item=>item.kind!=='beer').map(item=>item.lane))
        const safe=[0,1,2].filter(lane=>!blocked.has(lane))
        if(!safe.length) expect(course.safeLane).toBe(1)
        expect(row.filter(item=>item.kind==='beer').every(item=>item.lane===course.safeLane)).toBe(true)
      }
    }
    const run=newRun(42)
    run.beers=18
    run.x=0
    run.lane=0
    run.requestedLane=0
    advance(run,1,{...idle,right:true})
    advance(run,1)
    advance(run,65,{...idle,right:true})
    expect(Math.abs(run.x-2)).toBeLessThan(.34)
  })
  it('stops advancing after three hits',()=>{
    const run=newRun()
    run.nextAt=Infinity
    run.items=[50,400,750].map(at=>({at,lane:1,kind:'crate'}))
    advance(run,600)
    expect([run.health,run.over]).toEqual([0,true])
    const distance=run.distance
    advance(run,120)
    expect(run.distance).toBe(distance)
  })
  it('counts missed beers and obstacle hits together, once per item',()=>{
    const run=newRun(1)
    run.nextAt=Infinity
    run.items=[
      {at:40,lane:0,kind:'beer'},
      {at:400,lane:1,kind:'crate'},
      {at:750,lane:0,kind:'beer'},
    ]
    advance(run,60)
    expect(run.health).toBe(2)
    expect(run.popup).toBe('MISSED BEER!')
    advance(run,120)
    expect(run.health).toBe(2)
    advance(run,500)
    expect([run.health,run.over]).toEqual([0,true])
    expect(run.items.filter(item=>item.kind==='beer'&&!item.resolved)).toHaveLength(0)
  })
  it('does not penalize collected beers',()=>{
    const run=newRun(1)
    run.nextAt=Infinity
    run.items=[{at:40,lane:1,kind:'beer'}]
    advance(run,100)
    expect(run.beers).toBe(1)
    expect(run.health).toBe(3)
  })
  it('counts a missed beer followed by a nearby hit as one recovery',()=>{
    const run=newRun(1)
    run.nextAt=Infinity
    run.items=[{at:40,lane:0,kind:'beer'},{at:100,lane:1,kind:'crate'}]
    advance(run,100)
    expect(run.health).toBe(2)
    expect(run.invincible).toBeGreaterThan(0)
  })
  it('ignores missed beers during hit recovery, then counts them again',()=>{
    const run=newRun(1)
    run.nextAt=Infinity
    run.items=[{at:40,lane:1,kind:'crate'},{at:80,lane:0,kind:'beer'},{at:400,lane:0,kind:'beer'}]
    advance(run,100)
    expect(run.health).toBe(2)
    advance(run,180)
    expect(run.health).toBe(1)
  })
  it('counts consecutive missed beers separately without a hit',()=>{
    const run=newRun(1)
    run.nextAt=Infinity
    run.items=[40,80,120].map(at=>({at,lane:0,kind:'beer'}))
    advance(run,150)
    expect([run.health,run.over]).toEqual([0,true])
  })
  it('makes taps shorter than held jumps and lands even when Jump stays held',()=>{
    const measure=(holdSteps:number)=>{
      const run=newRun()
      run.items=[]
      run.nextAt=Infinity
      let airborne=0
      let height=0
      for(let i=0;i<150;i++) {
        tick(run,{...idle,jump:i<holdSteps})
        if(run.jump>0) airborne++
        height=Math.max(height,run.jump)
      }
      expect(run.jump).toBe(0)
      return {airborne,height,distance:airborne*speed(0)/120}
    }
    const tap=measure(1)
    const held=measure(150)
    expect(held.airborne-tap.airborne).toBeGreaterThan(25)
    expect(held.height).toBeGreaterThan(tap.height)
    expect(held.height).toBeGreaterThan(85)
    expect(held.distance).toBeGreaterThan(150)
    expect(held.airborne).toBeLessThan(110)
    expect(tap.height).toBeGreaterThan(34)
  })
  it('buffers longer reversals as beers increase without losing the input',()=>{
    const reverse=(beers:number)=>{
      const run=newRun()
      run.beers=beers
      run.nextAt=Infinity
      run.items=[]
      advance(run,9,{...idle,right:true})
      tick(run,{...idle,left:true})
      return run
    }
    expect(reverse(2).lane).toBe(1)
    const tipsy=reverse(5)
    const drunk=reverse(10)
    expect(tipsy.lane).toBe(2)
    expect(drunk.turnDelay).toBeGreaterThan(tipsy.turnDelay)
    expect(drunk.requestedLane).toBe(1)
    advance(drunk,65)
    expect(drunk.lane).toBe(1)
    expect(Math.abs(drunk.x-1)).toBeLessThan(.23)
  })
  it('can follow safe paths through the generated track to full speed',()=>{
    const run=newRun()
    for(let step=0;step<14000&&run.beers<19&&!run.over;step++) {
      const next=run.items.find(item=>item.at>=run.distance-28&&!item.resolved)
      const row=run.items.filter(item=>item.at===next?.at)
      const safeLane=row.find(item=>item.kind==='beer')?.lane
        ?? [0,1,2].find(lane=>row.every(item=>item.lane!==lane))
        ?? run.requestedLane
      const left=safeLane<run.requestedLane&&!run.previous.left
      const right=safeLane>run.requestedLane&&!run.previous.right
      const action=row.find(item=>item.kind!=='beer'&&item.lane===safeLane)
      const gap=(next?.at ?? Infinity)-run.distance
      const jump=!!action&&action.kind!=='banner'&&gap<=140
      const duck=!!action&&action.kind==='banner'&&gap<=100
      tick(run,{left,right,jump,duck})
    }
    expect(run.beers).toBe(19)
    expect(run.health).toBe(3)
  })
})
