import {describe,expect,it} from 'vitest'
import {clearJumpBuffer,courseDifficulty,createCourse,intoxication,newRun,pattern,rowSpacing,STEP,stepFrame,tick,type Input,type Run} from './runner'

const idle:Input={left:false,right:false,jump:false,duck:false}
function emptyRun(seed=1) {
  const run=newRun(seed)
  run.items=[]
  run.nextAt=Infinity
  return run
}
function beforeLanding(run:Run) {
  tick(run,{...idle,jump:true})
  while (run.jumpVelocity>=0 || run.jump>16) tick(run,idle)
}
function airbornePress(run:Run) {tick(run,{...idle,jump:true})}

describe('jump buffer',()=>{
  it('starts a buffered jump on landing without jumping in midair',()=>{
    const run=emptyRun()
    beforeLanding(run)
    airbornePress(run)
    expect(run.jumpBuffer).toBeGreaterThan(0)
    expect(run.jumpVelocity).toBeLessThan(0)
    while(run.jump>0) tick(run,idle)
    expect(run.jumpVelocity).toBe(390)
    expect(run.jumpReleased).toBe(true)
    expect(run.jumpBuffer).toBe(0)
  })
  it('expires before landing and never queues a second jump indefinitely',()=>{
    const run=emptyRun()
    tick(run,{...idle,jump:true})
    tick(run,idle)
    airbornePress(run)
    for(let i=0;i<130;i++) tick(run,idle)
    expect(run.jump).toBe(0)
    expect(run.jumpVelocity).toBe(0)
    expect(run.jumpBuffer).toBe(0)
  })
  it('preserves shorter released jumps and longer held jumps when buffered',()=>{
    const measure=(held:boolean)=>{
      const run=emptyRun()
      beforeLanding(run)
      airbornePress(run)
      let activated=false,peak=0
      for(let i=0;i<140;i++) {
        tick(run,{...idle,jump:held})
        if(run.jumpVelocity>0) activated=true
        if(activated) peak=Math.max(peak,run.jump)
      }
      expect(activated).toBe(true)
      return peak
    }
    expect(measure(true)).toBeGreaterThan(measure(false))
  })
  it('clears pending input on pause, collision, death, and restart',()=>{
    const run=emptyRun()
    beforeLanding(run);airbornePress(run)
    clearJumpBuffer(run)
    expect(run.jumpBuffer).toBe(0)
    tick(run,idle);airbornePress(run)
    run.items=[{at:run.distance+1,lane:1,kind:'banner'}]
    run.health=1
    tick(run,idle)
    expect(run.over).toBe(true)
    expect(run.jumpBuffer).toBe(0)
    expect(newRun(1).jumpBuffer).toBe(0)
  })
  it('produces the same buffered result at different render frame rates',()=>{
    const simulate=(fps:number)=>{
      const run=emptyRun()
      beforeLanding(run)
      let accumulator=0,steps=0
      for(let frame=0;frame<fps;frame++) accumulator=stepFrame(accumulator,1/fps,()=>{
        tick(run,{...idle,jump:steps===0})
        steps++
      })
      return run
    }
    expect(simulate(30)).toEqual(simulate(60))
    expect(simulate(60)).toEqual(simulate(120))
  })
})

describe('seeded courses',()=>{
  const generate=(seed:number)=>{
    const course=createCourse(seed)
    return Array.from({length:40},(_,i)=>pattern(course,i,Math.min(24,Math.floor(i/2)),620+i*310))
  }
  it('repeats with the same seed and varies with different seeds',()=>{
    expect(generate(123)).toEqual(generate(123))
    expect(generate(123)).not.toEqual(generate(124))
  })
  it('keeps routes adjacent and isolates action rows across thousands of courses',()=>{
    for(let seed=0;seed<2000;seed++) {
      const course=createCourse(seed)
      let previous=1
      for(let i=0;i<24;i++) {
        const beers=Math.min(24,i)
        const row=pattern(course,i,beers,620+i*310)
        const hazards=row.filter(item=>item.kind!=='beer')
        const action=hazards.find(item=>item.lane===course.safeLane)
        const baseline=beers>=8 || beers>=3&&i%3!==0 ? 2 : 1
        expect(hazards).toHaveLength(baseline+(action?1:0))
        expect(Math.abs(course.safeLane-previous)).toBeLessThanOrEqual(1)
        if(action) expect(course.safeLane).toBe(previous)
        expect(row.filter(item=>item.kind==='beer').every(item=>item.lane===course.safeLane)).toBe(true)
        previous=course.safeLane
      }
    }
  })
  it('falls back to the current safe lane when rows are too close',()=>{
    const course=createCourse(55)
    pattern(course,0,24,620)
    const lane=course.safeLane
    for(let i=1;i<50;i++) {
      pattern(course,i,24,620+i)
      expect(course.safeLane).toBe(lane)
    }
  })
  it('blocks the starting lane and regularly challenges the previous route in the opening',()=>{
    for(let seed=0;seed<2000;seed++) {
      const course=createCourse(seed)
      for(let i=0;i<8;i++) {
        const before=course.safeLane
        const row=pattern(course,i,0,620+i*410)
        if(i%2===0) {
          expect(Math.abs(course.safeLane-before)).toBe(1)
          expect(row.some(item=>item.kind!=='beer'&&item.lane===before)).toBe(true)
          expect(row.some(item=>item.kind!=='beer'&&item.lane===course.safeLane)).toBe(false)
        }
      }
    }
  })
  it('lets the player follow the opening route using actual steering',()=>{
    for(let seed=0;seed<500;seed++) {
      const run=emptyRun(seed),course=createCourse(seed)
      const rows=Array.from({length:8},(_,i)=>{
        const at=620+i*410
        run.items.push(...pattern(course,i,0,at))
        return {at,lane:course.safeLane}
      })
      let index=0
      while(run.distance<rows[7].at+30&&!run.over) {
        if(index<7&&run.distance>rows[index].at+26) index++
        const lane=rows[index].lane
        tick(run,{...idle,left:lane<run.requestedLane&&!run.previous.left,right:lane>run.requestedLane&&!run.previous.right})
      }
      expect({seed,health:run.health,beers:run.beers}).toEqual({seed,health:3,beers:4})
    }
  })
  it('can follow the safe route using actual steering across speeds and many seeds',()=>{
    for(let seed=0;seed<1000;seed++) {
      const course=createCourse(seed)
      const run=emptyRun(seed)
      const initialBeers=[0,6,12,18,24][seed%5]
      run.beers=initialBeers
      run.time=(seed%48)*.13
      const lanes:number[]=[]
      for(let i=0;i<10;i++) {
        run.items.push(...pattern(course,i,8,620+i*310))
        lanes.push(course.safeLane)
      }
      let row=0
      while(run.distance<620+9*310+30 && !run.over) {
        if(row<9 && run.distance>620+row*310+26) row++
        const target=lanes[row]
        const left=target<run.requestedLane&&!run.previous.left
        const right=target>run.requestedLane&&!run.previous.right
        tick(run,{...idle,left,right})
      }
      expect({seed,health:run.health,beers:run.beers}).toEqual({seed,health:3,beers:initialBeers+5})
    }
  })
  it('scales the meter and spacing gradually and caps post-full difficulty',()=>{
    const run=emptyRun()
    run.beers=20
    expect(intoxication(run)).toBe(.5)
    run.beers=40
    expect(intoxication(run)).toBe(1)
    run.beers=100
    expect(intoxication(run)).toBe(1)
    expect(rowSpacing(0)).toBe(410)
    expect(rowSpacing(20)).toBe(310)
    expect(rowSpacing(30)).toBe(305)
    expect(rowSpacing(40)).toBe(300)
    expect(rowSpacing(500)).toBe(300)
    const course=createCourse(1)
    expect(courseDifficulty(course,40,1000)).toBe(1)
    expect(courseDifficulty(course,100,100000)).toBe(1.1)
  })
  it('introduces isolated jump and duck rows and more lane changes at higher difficulty',()=>{
    const count=(beers:number)=>{
      let actions=0,changes=0,banners=0,jumps=0
      for(let seed=0;seed<200;seed++) {
        const course=createCourse(seed)
        for(let i=0;i<60;i++) {
          const before=course.safeLane
          const previousLock=course.clearRows
          const row=pattern(course,i,beers,620+i*300)
          const obstacle=row.find(item=>item.kind!=='beer'&&item.lane===course.safeLane)
          if(course.safeLane!==before) changes++
          if(obstacle) {
            actions++
            if(obstacle.kind==='banner') banners++;else jumps++
            expect(course.safeLane).toBe(before)
            expect(previousLock).toBe(0)
          }
          if(previousLock) {
            expect(course.safeLane).toBe(before)
            expect(obstacle).toBeUndefined()
          }
        }
      }
      return {actions,changes,banners,jumps}
    }
    const early=count(0),late=count(60)
    expect(early.actions).toBe(0)
    expect(late.actions).toBeGreaterThan(1000)
    expect(late.banners).toBeGreaterThan(400)
    expect(late.jumps).toBeGreaterThan(400)
    expect(late.changes).toBeGreaterThan(2000)
  })
  it('starts required actions at 11 beers and avoids long action-free late stretches',()=>{
    for(let seed=0;seed<1000;seed++) {
      const early=createCourse(seed),mid=createCourse(seed),late=createCourse(seed)
      for(let i=0;i<80;i++) {
        const at=620+i*300
        const earlyRow=pattern(early,i,10,at)
        expect(earlyRow.some(item=>item.kind!=='beer'&&item.lane===early.safeLane)).toBe(false)
        pattern(mid,i,11,at)
        pattern(late,i,30,at)
        expect(late.rowsSinceAction).toBeLessThanOrEqual(5)
      }
      expect(mid.lastAction).not.toBeNull()
    }
  })
  it('uses actual movement to clear action sequences across difficulty levels and collect their beers',()=>{
    for(let seed=0;seed<1000;seed++) {
      const course=createCourse(seed)
      const run=emptyRun(seed)
      const initialBeers=[11,20,30,40,60][seed%5]
      run.beers=initialBeers
      run.time=(seed%48)*.13
      const rows=Array.from({length:20},(_,i)=>{
        const at=620+i*300
        const items=pattern(course,i,initialBeers,at)
        run.items.push(...items)
        return {at,lane:course.safeLane,obstacle:items.find(item=>item.kind!=='beer'&&item.lane===course.safeLane)}
      })
      let index=0
      while(run.distance<rows[19].at+30&&!run.over) {
        if(index<19&&run.distance>rows[index].at+26) index++
        const row=rows[index]
        const gap=row.at-run.distance
        const left=row.lane<run.requestedLane&&!run.previous.left
        const right=row.lane>run.requestedLane&&!run.previous.right
        const jump=!!row.obstacle&&row.obstacle.kind!=='banner'&&gap<=140
        const duck=!!row.obstacle&&row.obstacle.kind==='banner'&&gap<=100
        tick(run,{left,right,jump,duck})
      }
      expect({seed,health:run.health,beers:run.beers}).toEqual({seed,health:3,beers:initialBeers+10})
    }
  })
  it('replays a late-game course identically at 30, 60, and 120 FPS',()=>{
    const simulate=(fps:number)=>{
      const run=emptyRun(718)
      const course=createCourse(718)
      run.beers=60
      const rows=Array.from({length:20},(_,i)=>{
        const at=620+i*300
        const items=pattern(course,i,60,at)
        run.items.push(...items)
        return {at,lane:course.safeLane,obstacle:items.find(item=>item.kind!=='beer'&&item.lane===course.safeLane)}
      })
      let index=0,accumulator=0
      for(let frame=0;frame<12*fps;frame++) {
        accumulator=stepFrame(accumulator,1/fps,()=>{
          if(index<19&&run.distance>rows[index].at+26) index++
          const row=rows[index],gap=row.at-run.distance
          tick(run,{
            left:row.lane<run.requestedLane&&!run.previous.left,
            right:row.lane>run.requestedLane&&!run.previous.right,
            jump:!!row.obstacle&&row.obstacle.kind!=='banner'&&gap<=140,
            duck:!!row.obstacle&&row.obstacle.kind==='banner'&&gap<=100,
          })
        })
      }
      return run
    }
    expect(simulate(30)).toEqual(simulate(60))
    expect(simulate(60)).toEqual(simulate(120))
    expect(simulate(120).health).toBe(3)
  })
  it('keeps later actions reachable after full-length ducks at top speed',()=>{
    for(let seed=0;seed<1000;seed++) {
      const course=createCourse(seed),run=emptyRun(seed)
      run.beers=40
      run.time=(seed%48)*.13
      const rows=Array.from({length:24},(_,i)=>{
        const at=620+i*300
        const items=pattern(course,i,40,at)
        run.items.push(...items)
        return {at,lane:course.safeLane,obstacle:items.find(item=>item.kind!=='beer'&&item.lane===course.safeLane)}
      })
      let index=0,lastDuck=-1,duckUntil=0
      while(run.distance<rows[23].at+30&&!run.over) {
        if(index<23&&run.distance>rows[index].at+26) index++
        const row=rows[index],gap=row.at-run.distance
        if(row.obstacle?.kind==='banner'&&gap<=100&&lastDuck!==index) {
          lastDuck=index
          duckUntil=run.time+.90
        }
        tick(run,{
          left:row.lane<run.requestedLane&&!run.previous.left,
          right:row.lane>run.requestedLane&&!run.previous.right,
          jump:!!row.obstacle&&row.obstacle.kind!=='banner'&&gap<=140,
          duck:run.time<duckUntil,
        })
      }
      expect({seed,health:run.health,beers:run.beers}).toEqual({seed,health:3,beers:52})
    }
  })
})
