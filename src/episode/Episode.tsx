import {useEffect,useRef,useState} from 'react'
import {Character,Dialogue,Phone,Stage} from './Scene'
import {playCue,type Cue} from './audio'
import {offerCost,offerMax,offerMin,offerStep,originalBudget,resolveOffer,story,type Outcome} from './story'
import './arcade.css'

const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})

export default function Episode({onOffice,onBeer}:{onOffice:()=>void;onBeer:()=>void}) {
  const [phase,setPhase] = useState<'ring'|'call'|'negotiate'|'reaction'|'payoff'|'ending'>('ring')
  const [outcome,setOutcome] = useState<Outcome|null>(null)
  const [amount,setAmount] = useState(1500)
  const [travel,setTravel] = useState(false)
  const [contacted,setContacted] = useState(false)
  const [muted,setMuted] = useState(true)
  const [skip,setSkip] = useState(false)
  const audio = useRef<AudioContext|null>(null)
  const actionArea = useRef<HTMLDivElement>(null)
  const result = outcome ? story.outcomes[outcome] : null
  const reaction = outcome==='deal'&&!travel ? story.dealWithoutTravel : result?.reaction
  const progress = phase==='ring'||phase==='call' ? 0 : phase==='negotiate' ? 1 : 2
  const balance = originalBudget-offerCost(amount,travel)
  const committed = outcome==='deal'||outcome==='overpay'
  const mood = outcome==='deal'?'happy':outcome==='overpay'?'shock':outcome==='low'||outcome==='bluff'?'stern':'calm'

  function sound(cue:Cue) {
    if (!muted && audio.current) playCue(audio.current,cue)
  }

  function toggleSound() {
    if (!muted) {
      void audio.current?.suspend().catch(()=>{})
      setMuted(true)
    } else if (typeof AudioContext!=='undefined') {
      try {
        audio.current ??= new AudioContext()
        setMuted(false)
        playCue(audio.current,phase==='ring'?'ring':'pick')
      } catch {
        setMuted(true)
      }
    }
  }

  useEffect(()=>{
    if (phase!=='ring'||muted) return
    const timer = window.setInterval(()=>{if (audio.current) playCue(audio.current,'ring')},3100)
    return ()=>window.clearInterval(timer)
  },[phase,muted])

  useEffect(()=>()=>{void audio.current?.close().catch(()=>{});audio.current=null},[])
  useEffect(()=>{
    if(phase!=='ring') actionArea.current?.focus()
  },[phase])

  function finish(next:Outcome) {
    sound(next)
    setOutcome(next)
    setPhase('reaction')
  }

  function restart() {
    setOutcome(null)
    setAmount(1500)
    setTravel(false)
    setContacted(false)
    setPhase('ring')
    sound('ring')
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.arc-phone .answer')?.focus())
  }

  return <main className={`arcade ${skip?'arcade--skip':''}`}>
    <header className="arc-header"><div className="arc-brand"><span aria-hidden="true">▲</span><div>JACE <b>SIMULATOR</b><small>TELLURIDE BUSH · GM STORY</small></div></div>
      <div className="arc-settings"><button className="arc-btn primary" onClick={onBeer}>Play Beer Run</button><button onClick={toggleSound} aria-pressed={!muted}>{muted?'Sound off':'Sound on'}</button><button onClick={()=>setSkip(value=>!value)} aria-pressed={skip}>{skip?'Motion off':'Skip animations'}</button><button onClick={onOffice}>Front office</button></div>
    </header>
    <div className="arc-shell">
      <div className="arc-title"><div><span className="arc-kicker">EPISODE 01 <i/> BUSH HQ</span><h1>{story.title}</h1></div>
        <div className="arc-budget"><span>BUSH CASH</span><strong>{currency.format(committed?balance:originalBudget)}</strong></div>
      </div>
      <Stage mode={outcome??phase}>
        <div className="stage-location">▲ &nbsp; BUSH HQ <span>·</span> AFTER HOURS</div>
        <div className="stage-jace"><Character person="jace" mood={phase==='ring'?'shock':committed?'happy':outcome?'shock':'calm'}/><span className="nameplate">JACE / GM</span></div>
        {phase==='ring'&&<><span className="comic-effect ring-effect" aria-hidden="true">BRRING!</span><Phone ringing onAnswer={()=>{sound('pick');setPhase('call')}}/></>}
        {phase==='call'&&<Phone ringing={false} onAnswer={()=>{}}/>}
        {phase==='negotiate'&&<div className="stage-mook"><Character person={contacted?'moss':'mook'} mood={contacted?'calm':'stern'}/><span className="nameplate">{contacted?'MOSS / TEAM MANAGER':'MOOK / ON THE LINE'}</span></div>}
        {result&&<><span key={outcome} className="comic-effect outcome-effect">{result.effect}</span>
          {(outcome==='deal'||outcome==='low'||outcome==='overpay')&&<div className="stage-mook"><Character person="mook" mood={mood}/></div>}
          {outcome==='bluff'&&<div className="prop receipt"><b>DIRECT MESSAGE</b><p>“hey is your gm single”</p><small>SEEN ✓✓</small></div>}
          {outcome==='ignore'&&<div className="prop viral"><b>LIVE FEED</b><p>@BushChair is typing…</p><small>99+ notifications</small></div>}
          {outcome==='overpay'&&phase!=='reaction'&&<div className="prop auction"><b>CHAIR AUCTION</b><p>Starting bid &nbsp; $4</p></div>}
          {outcome==='deal'&&phase!=='reaction'&&<div className="prop signed"><b>CONTRACT SIGNED</b><p>Mook stays with the Bush.</p></div>}
          {outcome==='low'&&phase!=='reaction'&&<div className="prop signed"><b>ARCADE ATHLETIC</b><p>Welcome, Mook*</p><small>* Photo pending</small></div>}
        </>}
      </Stage>
      <div className="arc-action" ref={actionArea} tabIndex={-1}>
        {phase==='ring'&&<><Dialogue speaker="jace" mood="shock">{story.opening}</Dialogue><button className="arc-subtle" onClick={()=>finish('ignore')}>Let it ring</button></>}
        {phase==='call'&&<><Dialogue speaker="mook" mood="stern">{story.call}</Dialogue><button className="arc-btn primary" onClick={()=>{sound('pick');setPhase('negotiate')}}>Open negotiations</button></>}
        {phase==='negotiate'&&<>
          <Dialogue speaker={contacted?'moss':'mook'} mood={contacted?'calm':'stern'}>{contacted?story.contact:story.ask}</Dialogue>
          <div className="negotiation">
            <div className="offer-control">
              <label htmlFor="offer">BASE OFFER <output htmlFor="offer">{currency.format(amount)}</output></label>
              <div className="slider"><button className="arc-btn" aria-label="Decrease offer" disabled={amount===offerMin} onClick={()=>setAmount(value=>Math.max(offerMin,value-offerStep))}>−</button>
                <input id="offer" type="range" min={offerMin} max={offerMax} step={offerStep} value={amount} aria-valuetext={currency.format(amount)} onChange={event=>setAmount(Number(event.target.value))}/>
                <button className="arc-btn" aria-label="Increase offer" disabled={amount===offerMax} onClick={()=>setAmount(value=>Math.min(offerMax,value+offerStep))}>+</button></div>
              <div className="offer-info"><label><input type="checkbox" checked={travel} onChange={event=>{setTravel(event.target.checked);sound('pick')}}/> Cover travel (+$200)</label>
                <span className={balance<650?'cash-warning':''}>{currency.format(balance)} left {balance<650&&'· tight budget'}</span></div>
            </div>
            <div className="offer-actions"><button className="arc-btn primary" disabled={balance<0} onClick={()=>finish(resolveOffer(amount,travel,contacted))}>Send {currency.format(offerCost(amount,travel))} offer</button>
              <button className="arc-btn" disabled={contacted} onClick={()=>{sound('offer');setContacted(true)}}>{contacted?'Moss called back':'Call Moss for intel'}</button>
              <button className="arc-subtle" onClick={()=>finish('bluff')}>Bluff about the rival offer</button>
              <button className="arc-subtle" onClick={()=>finish('ignore')}>Hang up</button></div>
          </div>
        </>}
        {phase==='reaction'&&result&&<><Dialogue speaker={outcome==='ignore'?'feed':'mook'} mood={mood}>{reaction}</Dialogue><button className="arc-btn primary" onClick={()=>{sound('pick');setPhase('payoff')}}>{outcome==='ignore'?'Open the feed':outcome==='bluff'?'Read the screenshot':outcome==='overpay'?'Check the budget':'See what happened'}</button></>}
        {phase==='payoff'&&result&&<><Dialogue speaker={outcome==='ignore'?'feed':'jace'} mood={mood}>{result.payoff}</Dialogue><button className="arc-btn primary" onClick={()=>{sound('pick');setPhase('ending')}}>Roll credits</button></>}
        {phase==='ending'&&result&&<div className="arc-ending"><span className="arc-kicker">EPISODE COMPLETE</span><h2>{result.title}</h2><p>{result.last}</p><button className="arc-btn primary" onClick={restart}>Restart episode</button></div>}
      </div>
      <footer className="arc-footer"><ol aria-label="Episode progress">{['The Call','The Offer','The Fallout'].map((label,index)=><li key={label} aria-current={index===progress?'step':undefined}><span>{index+1}</span>{label}</li>)}</ol><span>Fictional scenario · Placeholder characters</span></footer>
    </div>
  </main>
}
