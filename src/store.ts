import {create} from 'zustand'
import {advance,choose,restore,serialize,start,type Game} from './engine'

const key = 'jace-simulator.save.v1'
type Store = {
  game:Game
  notice:string
  next:()=>void
  decide:(event:string,choice:string)=>void
  save:()=>void
  load:()=>void
  reset:()=>void
}
export const useGame = create<Store>((set,get)=>({
  game:start(),notice:'',
  next:()=>set(state=>({game:advance(state.game)})),
  decide:(event,choice)=>set(state=>({game:choose(state.game,event,choice)})),
  save:()=>{
    try {
      localStorage.setItem(key,serialize(get().game))
      set({notice:'Game saved on this browser.'})
    } catch {
      set({notice:'Browser storage is unavailable.'})
    }
  },
  load:()=>{
    try {
      const save = localStorage.getItem(key)
      const game = save && restore(save)
      if (game) set({game,notice:'Saved game loaded.'})
      else set({notice:save?'This save could not be restored.':'No saved game found.'})
    } catch {
      set({notice:'Browser storage is unavailable.'})
    }
  },
  reset:()=>{
    try {
      localStorage.removeItem(key)
      set({game:start(),notice:'New game started.'})
    } catch {
      set({game:start(),notice:'New game started. Browser storage could not be cleared.'})
    }
  },
}))
