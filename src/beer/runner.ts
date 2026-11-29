export const WIDTH = 960
export const HEIGHT = 440
export const STEP = 1/120
export const LOOKAHEAD = 1400
export const PASS_DISTANCE = 135
export const DIFFICULTY = {
  fullDrunkBeers:40,
  initialSpacing:410,
  spacingStartBeers:2,
  spacingPerBeer:11,
  baselineMinSpacing:310,
  lateSpacingReduction:10,
  safeTransitionSpacing:300,
  actionStart:.275,
  actionChance:.18,
  actionChanceRange:.45,
  actionGapLimitStart:.5,
  maxRowsWithoutAction:5,
  alternateActionChance:.65,
  laneChangeStart:.15,
  earlyLaneChangeChance:.2,
  openingForcedMoveUntil:6,
  openingForcedMoveEvery:2,
  laneChangeChance:.65,
  laneChangeChanceRange:.25,
  maxStillRows:3,
  actionCooldownRows:1,
  duckCooldownRows:2,
  postFullDistance:20000,
  postFullBonus:.1,
} as const
export const MAX_BEERS = DIFFICULTY.fullDrunkBeers
const JUMP_SPEED = 390
const JUMP_GRAVITY = 1180
const HELD_JUMP_GRAVITY = 540
const MAX_JUMP_BOOST = .34
const MIN_JUMP_HOLD = .10
export const DUCK_TIMING = {minimum:.45,maximum:.90} as const
export type Cue = 'jump'|'hit'|'sip'|'over'
export type Input = {left:boolean;right:boolean;jump:boolean;duck:boolean}
export type TrackItem = {at:number;lane:number;kind:'spill'|'crate'|'banner'|'chair'|'cable'|'beer';resolved?:boolean}
const kinds = ['cable','banner','crate','spill','chair'] as const

export type Course = {seed:number; state:number; safeLane:number; lastAt:number; stillRows:number; clearRows:number; rowsSinceAction:number; lastAction:'jump'|'duck'|null; fullAt:number|null}
export function createCourse(seed:number):Course {
  const value = seed >>> 0
  return {seed:value,state:value,safeLane:1,lastAt:0,stillRows:0,clearRows:0,rowsSinceAction:0,lastAction:null,fullAt:null}
}
function random(course:Course) {
  course.state=(course.state+0x6d2b79f5)>>>0
  let value=course.state
  value=Math.imul(value^(value>>>15),value|1)
  value^=value+Math.imul(value^(value>>>7),value|61)
  return ((value^(value>>>14))>>>0)/4294967296
}
export function pattern(course:Course,index:number,beers:number,at:number):TrackItem[] {
  const difficulty=courseDifficulty(course,beers,at)
  const canTransition=at-course.lastAt>=DIFFICULTY.safeTransitionSpacing
  const locked=course.clearRows>0
  const neighbors=[course.safeLane-1,course.safeLane+1].filter(lane=>lane>=0&&lane<=2)
  const actionRow=!locked&&canTransition&&difficulty>=DIFFICULTY.actionStart&&
    (difficulty>=DIFFICULTY.actionGapLimitStart&&course.rowsSinceAction>=DIFFICULTY.maxRowsWithoutAction ||
    random(course)<DIFFICULTY.actionChance+(difficulty-DIFFICULTY.actionStart)*DIFFICULTY.actionChanceRange)
  const openingMove=beers<DIFFICULTY.openingForcedMoveUntil&&index%DIFFICULTY.openingForcedMoveEvery===0&&canTransition&&!locked
  let safe=course.safeLane
  if(!locked&&!actionRow&&canTransition) {
    const change=openingMove || (difficulty>=DIFFICULTY.laneChangeStart
      ? course.stillRows>=DIFFICULTY.maxStillRows || random(course)<DIFFICULTY.laneChangeChance+difficulty*DIFFICULTY.laneChangeChanceRange
      : random(course)<DIFFICULTY.earlyLaneChangeChance)
    if(change) safe=neighbors[Math.floor(random(course)*neighbors.length)]
  }
  course.stillRows=safe===course.safeLane?course.stillRows+1:0
  const open = [0,1,2].filter(lane=>lane!==safe)
  const first=openingMove?open.indexOf(course.safeLane):Math.floor(random(course)*2)
  const row:TrackItem[] = [{at,lane:open[first],kind:kinds[Math.floor(random(course)*kinds.length)]}]
  if (beers>=3 && index%3!==0 || beers>=8) {
    row.push({at,lane:open[1-first],kind:kinds[Math.floor(random(course)*kinds.length)]})
  }
  // Action rows are isolated by a clear row on either side of the reserved
  // lane. Keeping that lane fixed avoids jump/duck or steering conflicts.
  if(actionRow) {
    const alternate=random(course)<DIFFICULTY.alternateActionChance
    const action=course.lastAction ? (alternate?(course.lastAction==='jump'?'duck':'jump'):course.lastAction) : random(course)<.5?'jump':'duck'
    row.push({at,lane:safe,kind:action==='duck'?'banner':kinds.filter(kind=>kind!=='banner')[Math.floor(random(course)*4)]})
    course.lastAction=action
    course.clearRows=action==='duck'?DIFFICULTY.duckCooldownRows:DIFFICULTY.actionCooldownRows
    course.rowsSinceAction=0
  } else {
    if(locked) course.clearRows--
    if(difficulty>=DIFFICULTY.actionStart) course.rowsSinceAction++
  }
  if (index%2===0) row.push({at,lane:safe,kind:'beer'})
  course.safeLane=safe
  course.lastAt=at
  return row
}
export function courseDifficulty(course:Course,beers:number,at:number) {
  if(beers>=MAX_BEERS&&course.fullAt===null) course.fullAt=at
  const progress=Math.min(1,beers/MAX_BEERS)
  const bonus=course.fullAt===null?0:Math.min(DIFFICULTY.postFullBonus,Math.max(0,at-course.fullAt)/DIFFICULTY.postFullDistance*DIFFICULTY.postFullBonus)
  return progress+bonus
}
export function rowSpacing(beers:number) {
  const baseline=Math.max(DIFFICULTY.baselineMinSpacing,DIFFICULTY.initialSpacing-Math.max(0,beers-DIFFICULTY.spacingStartBeers)*DIFFICULTY.spacingPerBeer)
  const late=Math.max(0,Math.min(1,(beers/MAX_BEERS-.5)*2))
  return baseline-DIFFICULTY.lateSpacingReduction*late
}

export function newRun(seed=Math.floor(Math.random()*4294967296)) {
  const first:TrackItem[]=[{at:245,lane:1,kind:'beer'}]
  return {x:1,lane:1,requestedLane:1,turnDelay:0,vx:0,distance:0,time:0,beers:0,health:3,invincible:0,missGrace:0,drink:0,afterDrink:0,
    jump:0,jumpVelocity:0,jumpAge:0,jumpReleased:false,jumpBuffer:0,duck:false,duckAge:0,duckReleased:false,stumble:0,over:false,cue:null as Cue|null,popup:'',popupAge:0,
    course:createCourse(seed),items:first,nextRow:0,nextAt:620,previous:{left:false,right:false,jump:false,duck:false} as Input}
}
export type Run = ReturnType<typeof newRun>
export const intoxication = (run:Run)=>Math.min(1,run.beers/MAX_BEERS)
export const speed = (beers:number)=>205+Math.min(beers,2)*18+Math.min(Math.max(0,beers-2),22)*18
export const jumpHeight = (run:Run)=>run.jump
export const meters = (run:Run)=>Math.floor(run.distance/20)
export function clearJumpBuffer(run:Run) {run.jumpBuffer=0}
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
  if(run.over) {run.jumpBuffer=0;return}
  run.time+=STEP
  run.popupAge=Math.max(0,run.popupAge-STEP)
  run.drink=Math.max(0,run.drink-STEP)
  run.afterDrink=Math.max(0,run.afterDrink-STEP)
  run.invincible=Math.max(0,run.invincible-STEP)
  run.missGrace=Math.max(0,run.missGrace-STEP)
  run.stumble=Math.max(0,run.stumble-STEP)

  const steer=Number(input.right&&!run.previous.right)-Number(input.left&&!run.previous.left)
  const jump=input.jump&&!run.previous.jump
  const duckPress=input.duck&&!run.previous.duck
  run.previous=input
  run.jumpBuffer=run.jumpBuffer<=STEP+1e-9?0:run.jumpBuffer-STEP
  if(jump&&(run.jump>0||run.jumpVelocity>0)&&!input.duck) run.jumpBuffer=.1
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
  if(run.duck) {
    run.duckAge+=STEP
    run.duckReleased ||= !input.duck
    if(run.duckAge+1e-9>=DUCK_TIMING.maximum ||
      run.duckReleased&&run.duckAge+1e-9>=DUCK_TIMING.minimum) run.duck=false
  }
  if(duckPress&&!run.duck&&!run.jump&&!run.jumpVelocity) {
    run.duck=true
    run.duckAge=0
    run.duckReleased=false
  }
  if(jump&&!run.jump&&!run.jumpVelocity&&!run.duck) {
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
    run.items.push(...pattern(run.course,run.nextRow++,run.beers,run.nextAt))
    run.nextAt+=rowSpacing(run.beers)
  }
  for(const item of run.items) {
    const radius=item.kind==='beer'?25: item.kind==='chair'||item.kind==='crate'?18:12
    if(item.kind==='beer'&&!item.resolved&&run.distance>item.at+radius) {
      item.resolved=true
      if(run.invincible) continue
      run.health--
      run.over=run.health===0
      run.missGrace=1.15
      run.jumpBuffer=0
      run.cue=run.over?'over':'hit'
      run.popup='MISSED BEER!'
      run.popupAge=1.05
      if(run.over) break
      continue
    }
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
    run.jumpBuffer=0
    if(!run.missGrace) run.health--
    run.missGrace=0
    run.over=run.health===0
    run.invincible=1.15
    run.stumble=.31+unstable*.43
    run.cue=run.over?'over':'hit'
    run.popup='OOF!'
    run.popupAge=.78
    if(run.over) break
  }
  if(run.jumpBuffer>0&&!run.jump&&!run.jumpVelocity&&!run.duck&&!run.over) {
    run.jumpBuffer=0
    run.jumpVelocity=JUMP_SPEED
    run.jumpAge=0
    run.jumpReleased=!input.jump
    run.cue='jump'
  }
  while(run.items.length&&run.distance-run.items[0].at>PASS_DISTANCE) run.items.shift()
}

