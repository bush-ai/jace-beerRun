export const WIDTH = 960
export const HEIGHT = 440
export const STEP = 1/120
export const LOOKAHEAD = 1400
export const PASS_DISTANCE = 135
export const MAX_BEERS = 24
const JUMP_SPEED = 390
const JUMP_GRAVITY = 1180
const HELD_JUMP_GRAVITY = 540
const MAX_JUMP_BOOST = .34
const MIN_JUMP_HOLD = .10
export type Cue = 'jump'|'hit'|'sip'|'over'
export type Input = {left:boolean;right:boolean;jump:boolean;duck:boolean}
export type TrackItem = {at:number;lane:number;kind:'spill'|'crate'|'banner'|'chair'|'cable'|'beer';resolved?:boolean}
const kinds = ['cable','banner','crate','spill','chair'] as const

export function pattern(index:number,beers:number,at:number):TrackItem[] {
  const safe = index%3
  const open = [0,1,2].filter(lane=>lane!==safe)
  const row:TrackItem[] = [{at,lane:open[index%2],kind:kinds[index%kinds.length]}]
  if (beers>=3 && index%3!==0 || beers>=8) {
    row.push({at,lane:open[1-index%2],kind:kinds[(index+2)%kinds.length]})
  }
  if (index%2===0) row.push({at,lane:safe,kind:'beer'})
  return row
}

export function newRun() {
  const first:TrackItem[]=[{at:245,lane:1,kind:'beer'}]
  return {x:1,lane:1,requestedLane:1,turnDelay:0,vx:0,distance:0,time:0,beers:0,health:3,invincible:0,drink:0,afterDrink:0,
    jump:0,jumpVelocity:0,jumpAge:0,jumpReleased:false,duck:false,stumble:0,over:false,cue:null as Cue|null,popup:'',popupAge:0,
    items:first,nextRow:0,nextAt:620,previous:{left:false,right:false,jump:false,duck:false} as Input}
}
export type Run = ReturnType<typeof newRun>
export const intoxication = (run:Run)=>Math.min(1,run.beers/MAX_BEERS)
export const speed = (beers:number)=>205+Math.min(beers,2)*18+Math.min(Math.max(0,beers-2),22)*18
export const jumpHeight = (run:Run)=>run.jump
export const meters = (run:Run)=>Math.floor(run.distance/20)
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max))

export function stepFrame(accumulator:number,elapsed:number,step:()=>void) {
  accumulator+=Math.min(.1,Math.max(0,elapsed))
  while(accumulator+1e-9>=STEP) {
    step()
    accumulator-=STEP
  }
  return Math.max(0,accumulator)
}

export function tick(run:Run,input:Input) {
  run.cue=null
  if(run.over) return
  run.time+=STEP
  run.popupAge=Math.max(0,run.popupAge-STEP)
  run.drink=Math.max(0,run.drink-STEP)
  run.afterDrink=Math.max(0,run.afterDrink-STEP)
  run.invincible=Math.max(0,run.invincible-STEP)
  run.stumble=Math.max(0,run.stumble-STEP)

  const steer=Number(input.right&&!run.previous.right)-Number(input.left&&!run.previous.left)
  const jump=input.jump&&!run.previous.jump
  run.previous=input
  const unstable=clamp((run.beers-2)/10,0,1)
  run.turnDelay=Math.max(0,run.turnDelay-STEP)
  if(steer) {
    run.requestedLane=clamp(run.requestedLane+steer,0,2)
    const direction=Math.sign(run.requestedLane-run.x)
    if(direction*run.vx<-.65 && run.turnDelay===0) run.turnDelay=.15*unstable
    if(direction*run.vx>0) run.turnDelay=0
  }
  if(!run.turnDelay) run.lane=run.requestedLane
  const wobble=Math.sin(run.time*8)*unstable*.14+Math.sin(run.afterDrink*19)*run.afterDrink*unstable*.09
  const grip=(1-unstable*.29)*(run.stumble?.76:1)
  const acceleration=(run.lane+wobble-run.x)*300*grip-run.vx*(32-16*unstable)
  run.vx+=acceleration*STEP
  run.x=clamp(run.x+run.vx*STEP,-.20,2.20)
  run.duck=input.duck&&!run.jump
  if(jump&&!run.jump&&!run.duck) {
    run.jumpVelocity=JUMP_SPEED
    run.jumpAge=0
    run.jumpReleased=false
    run.cue='jump'
  }
  if(run.jump>0||run.jumpVelocity>0) {
    run.jumpAge+=STEP
    run.jumpReleased ||= !input.jump
    if(run.jumpReleased&&run.jumpAge>=MIN_JUMP_HOLD) run.jumpVelocity=Math.min(run.jumpVelocity,70)
    const boosting=!run.jumpReleased&&run.jumpAge>=MIN_JUMP_HOLD&&run.jumpAge<=MAX_JUMP_BOOST&&run.jumpVelocity>0
    run.jumpVelocity-=(boosting?HELD_JUMP_GRAVITY:JUMP_GRAVITY)*STEP
    run.jump=Math.max(0,run.jump+run.jumpVelocity*STEP)
    if(!run.jump) run.jumpVelocity=0
  }

  const previous=run.distance
  run.distance+=STEP*speed(run.beers)
  // Keep the next row visible just beyond the foreground sequence. Difficulty is
  // sampled as rows enter the world, never changed on an approaching obstacle.
  while(run.nextAt-run.distance<=LOOKAHEAD) {
    run.items.push(...pattern(run.nextRow++,run.beers,run.nextAt))
    run.nextAt+=Math.max(310,410-Math.max(0,run.beers-2)*11)
  }
  for(const item of run.items) {
    const radius=item.kind==='beer'?25: item.kind==='chair'||item.kind==='crate'?18:12
    if(item.resolved||previous>item.at+radius||run.distance<item.at-radius||Math.abs(run.x-item.lane)>.34) continue
    if(item.kind==='beer') {
      item.resolved=true
      run.beers++
      run.drink=.41
      run.afterDrink=.68
      run.popup=run.beers>=8?'HIC! HOLD IT TOGETHER':run.beers>=4?'HIC! TWO OF EVERYTHING':'+1 BEER!'
      run.popupAge=1.05
      run.cue='sip'
      continue
    }
    if(run.invincible || (item.kind==='banner'?run.duck:jumpHeight(run)>34)) continue
    item.resolved=true
    run.health--
    run.over=run.health===0
    run.invincible=1.15
    run.stumble=.31+unstable*.43
    run.cue=run.over?'over':'hit'
    run.popup='OOF!'
    run.popupAge=.78
    if(run.over) break
  }
  while(run.items.length&&run.distance-run.items[0].at>PASS_DISTANCE) run.items.shift()
}

