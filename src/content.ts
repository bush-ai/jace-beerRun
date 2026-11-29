import {z} from 'zod'
import raw from './content/scenarios.json'

export const stat = z.enum(['budget','morale','fans','reputation','chaos'])
export const stats = z.record(stat,z.number().finite())
const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const label = z.string().min(1)
const conditions = z.array(z.discriminatedUnion('kind',[
  z.object({kind:z.literal('stat'),id:stat,min:z.number()}),
  z.object({kind:z.enum(['flag','member']),id,absent:z.boolean().default(false)}),
  z.object({kind:z.literal('relationship'),id,min:z.number()}),
])).default([])
const effect = z.object({
  stats:z.partialRecord(stat,z.number()).default({}),
  flags:z.array(id).default([]), clearFlags:z.array(id).default([]),
  relationships:z.record(id,z.number()).default({}),
  add:z.array(id).default([]), remove:z.array(id).default([]),
  followups:z.array(z.object({event:id,delay:z.number().int().positive()})).default([]),
  news:label.optional(),
})
const dialogue = z.object({title:label,dialogue:label})
const event = dialogue.extend({
  id,sender:id,day:z.number().int().positive(),conditions,
  priority:z.number().default(0),probability:z.number().min(0).max(1).default(1),
  repeatable:z.boolean().default(false),scheduledOnly:z.boolean().default(false),
  choices:z.array(z.object({id,label,effect,conditions})).min(1),
})
const catalog = z.object({
  classification:z.enum(['verified','lore','fictional']),
  sources:z.array(z.object({title:label,url:z.url(),note:z.string().optional()})),
  organizations:z.array(z.object({id,name:label})),
  characters:z.array(z.object({id,name:label,role:label,organization:id,salary:z.number().nonnegative(),contract:label,morale:z.number().min(0).max(100)})),
  relationships:z.array(z.object({character:id,score:z.number().min(0).max(100)})),
  events:z.array(event),
  news:z.array(z.object({id,title:label,day:z.number().int().positive()})),
  endings:z.array(dialogue.extend({id,conditions})),
})
export const content = catalog.parse(raw)
export type Condition = z.infer<typeof conditions>[number]
export type Stat = z.infer<typeof stat>
export type Event = typeof content.events[number]

for (const group of [content.events,content.characters,content.organizations,content.endings,...content.events.map(item=>item.choices)]) {
  if (new Set(group.map(item=>item.id)).size !== group.length) throw new Error('Duplicate content ID')
}
const characterIds = new Set(content.characters.map(item=>item.id))
const organizationIds = new Set(content.organizations.map(item=>item.id))
const eventIds = new Set(content.events.map(item=>item.id))
for (const character of content.characters) {
  if (!organizationIds.has(character.organization)) throw new Error('Unknown character organization')
}
for (const relationship of content.relationships) {
  if (!characterIds.has(relationship.character)) throw new Error('Unknown relationship character')
}
for (const item of content.events) {
  if (!characterIds.has(item.sender) && !organizationIds.has(item.sender)) throw new Error('Unknown sender')
  for (const choice of item.choices) {
    const {add,remove,relationships,followups} = choice.effect
    if ([...add,...remove,...Object.keys(relationships)].some(key=>!characterIds.has(key))) throw new Error('Unknown consequence character')
    if (followups.some(followup=>!eventIds.has(followup.event))) throw new Error('Unknown follow-up event')
  }
}
export function senderName(id:string) {
  return [...content.characters,...content.organizations].find(item=>item.id===id)?.name ?? id
}
