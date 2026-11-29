import {z} from 'zod'
import {content,stats,type Condition} from './content'

const ticket = z.object({event:z.string(),day:z.number().int().positive()})
const entry = z.object({day:z.number().int().positive(),event:z.string(),choice:z.string(),news:z.string().optional(),budget:z.number()})
const stateSchema = z.object({
  version:z.literal(1), seed:z.number().int().nonnegative().max(0xffffffff), rng:z.number().int().nonnegative().max(0xffffffff),
  day:z.number().int().positive(), stats, roster:z.array(z.string()), relationships:z.record(z.string(),z.number()),
  flags:z.array(z.string()), pending:z.array(z.string()), scheduled:z.array(ticket),
  seen:z.array(z.string()), history:z.array(entry), ending:z.string().nullable(),
})
export type Game = z.infer<typeof stateSchema>
const clamp = (value:number) => Math.max(0,Math.min(100,value))

export function meets(game:Game, conditions:Condition[]) {
  return conditions.every(condition=>{
    switch(condition.kind) {
      case 'stat': return game.stats[condition.id]>=condition.min
      case 'flag': return game.flags.includes(condition.id)!==condition.absent
      case 'member': return game.roster.includes(condition.id)!==condition.absent
      case 'relationship': return (game.relationships[condition.id]??50)>=condition.min
    }
  })
}

function roll(rng:number) {
  return (Math.imul(rng,1664525)+1013904223)>>>0
}

function schedule(game:Game):Game {
  const due = new Set(game.scheduled.filter(ticket=>ticket.day<=game.day).map(ticket=>ticket.event))
  const pending = [...game.pending]
  const seen = new Set(game.seen)
  let rng = game.rng
  for (const event of [...content.events].sort((a,b)=>b.priority-a.priority)) {
    if (pending.includes(event.id) || (!event.repeatable && seen.has(event.id))) continue
    if ((!due.has(event.id) && (event.scheduledOnly || event.day>game.day)) || !meets(game,event.conditions)) continue
    rng = roll(rng)
    if (rng/0x100000000>=event.probability) continue
    pending.push(event.id)
    seen.add(event.id)
  }
  return {...game,pending,seen:[...seen],rng,scheduled:game.scheduled.filter(ticket=>ticket.day>game.day)}
}

export function start(seed=24017):Game {
  seed = seed>>>0
  return schedule({version:1,seed,rng:seed,day:1,stats:{budget:8400,morale:72,fans:64,reputation:58,chaos:24},
    roster:content.characters.filter(character=>character.salary>0).map(character=>character.id),
    relationships:Object.fromEntries(content.relationships.map(item=>[item.character,item.score])),
    flags:[],pending:[],scheduled:[],seen:[],history:[],ending:null})
}

export function advance(game:Game):Game {
  return game.ending ? game : schedule({...game,day:game.day+1})
}

export function choose(game:Game,eventId:string,choiceId:string):Game {
  if (game.ending || !game.pending.includes(eventId)) return game
  const event = content.events.find(item=>item.id===eventId)
  const choice = event?.choices.find(item=>item.id===choiceId)
  if (!event || !choice || !meets(game,[...event.conditions,...choice.conditions])) return game
  const effect = choice.effect
  const updatedStats = {...game.stats}
  for (const key of Object.keys(updatedStats) as (keyof Game['stats'])[]) {
    const value = updatedStats[key]+(effect.stats[key]??0)
    updatedStats[key] = key==='budget' ? value : clamp(value)
  }
  const relationships = {...game.relationships}
  for (const [id,delta] of Object.entries(effect.relationships)) relationships[id] = clamp((relationships[id]??50)+delta)
  const next:Game = {...game,stats:updatedStats,relationships,
    roster:[...new Set([...game.roster,...effect.add])].filter(id=>!effect.remove.includes(id)),
    flags:[...new Set([...game.flags,...effect.flags])].filter(id=>!effect.clearFlags.includes(id)),
    pending:game.pending.filter(id=>id!==eventId),
    scheduled:[...game.scheduled,...effect.followups.map(item=>({event:item.event,day:game.day+item.delay}))],
    history:[...game.history,{day:game.day,event:eventId,choice:choiceId,news:effect.news,budget:effect.stats.budget??0}],
  }
  return {...next,ending:content.endings.find(item=>meets(next,item.conditions))?.id??null}
}

export function serialize(game:Game) {
  return JSON.stringify(game)
}

export function restore(save:string):Game|null {
  try {
    const game = stateSchema.parse(JSON.parse(save))
    const events = new Map(content.events.map(item=>[item.id,item]))
    if ([...game.pending,...game.seen,...game.scheduled.map(item=>item.event)].some(id=>!events.has(id))) return null
    if (game.history.some(entry=>!events.get(entry.event)?.choices.some(choice=>choice.id===entry.choice))) return null
    if (game.roster.some(id=>!content.characters.some(item=>item.id===id))) return null
    if (game.ending && !content.endings.some(item=>item.id===game.ending)) return null
    return game
  } catch {
    return null
  }
}
