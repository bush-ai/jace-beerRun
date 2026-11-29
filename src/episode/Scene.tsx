import type {ReactNode} from 'react'

type Person = 'jace'|'mook'|'moss'
export function Character({person,mood='calm',portrait=false}:{person:Person;mood?:string;portrait?:boolean}) {
  return <div aria-hidden="true" className={`toon toon--${person} mood--${mood} ${portrait?'toon--portrait':''}`}>
    <div className="toon-body"><i/><b/><span>▲</span></div>
    <div className="toon-head"><div className="toon-hair"/><div className="toon-ear"/><div className="toon-face"><i/><i/><b/><em/></div><div className="toon-hat"/></div>
  </div>
}
export function Dialogue({speaker,mood,children}:{speaker:Person|'feed';mood?:string;children:ReactNode}) {
  return <div className="dialogue" aria-live="polite">
    <div className="portrait">{speaker==='feed'?<span aria-hidden="true">#</span>:<Character person={speaker} mood={mood} portrait/>}</div>
    <div><strong>{speaker==='feed'?'CHALLENGERS WIRE':speaker}</strong><p>{children}</p></div>
  </div>
}
export function Phone({ringing,onAnswer}:{ringing:boolean;onAnswer:()=>void}) {
  return <div className={`arc-phone ${ringing?'arc-phone--ringing':''}`}>
    <span className="phone-slit" aria-hidden="true"/>
    <span className="phone-label">{ringing?'INCOMING CALL':'ON THE LINE'}</span>
    <div className="phone-avatar"><Character person="mook" mood="stern" portrait/></div>
    <strong>MOOK</strong>
    {ringing?<button className="answer" onClick={onAnswer}><span aria-hidden="true">☎</span> Pick up</button>:<span className="phone-label connected">● CONNECTED</span>}
  </div>
}
export function Stage({mode,children}:{mode:string;children:ReactNode}) {
  return <section className={`arc-stage scene--${mode}`} aria-label="Bush headquarters">
    <div className="arc-room" aria-hidden="true"/>
    {children}
  </section>
}
