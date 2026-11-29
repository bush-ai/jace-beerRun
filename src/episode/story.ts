import {z} from 'zod'
import raw from './content.json'

const outcome = z.object({title:z.string(),effect:z.string(),reaction:z.string(),payoff:z.string(),last:z.string()})
export const story = z.object({
  classification:z.literal('fictional'),title:z.string(),opening:z.string(),call:z.string(),ask:z.string(),contact:z.string(),dealWithoutTravel:z.string(),
  outcomes:z.object({deal:outcome,overpay:outcome,low:outcome,bluff:outcome,ignore:outcome}),
}).parse(raw)
export type Outcome = keyof typeof story.outcomes
export const originalBudget = 3000
export const offerMin = 800
export const offerMax = 3000
export const offerStep = 100
export function resolveOffer(amount:number,travel:boolean,contacted:boolean):Outcome {
  const cost = offerCost(amount,travel)
  const minimum = travel ? (contacted ? 1600 : 1800) : 2000
  if (amount<minimum) return 'low'
  return originalBudget-cost<650 ? 'overpay' : 'deal'
}
export function offerCost(amount:number,travel:boolean) {
  return amount+(travel?200:0)
}
