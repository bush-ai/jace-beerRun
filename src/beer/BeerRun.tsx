import {useEffect,useRef,useState} from 'react'
import jaceUrl from '../art/jace.png'
import logoUrl from '../art/logo.jpg'
import {playCue,type Cue as AudioCue} from '../episode/audio'
import {HEIGHT,WIDTH,clearJumpBuffer,intoxication,jumpHeight,meters,newRun,stepFrame,tick,type Cue,type Input} from './runner'
import {drawRoad} from './road'
import {createDialogueDeck} from './dialogue'
import {saveScore} from './scores'
import backdropUrl from '../art/miami-background.png?url'
import bannerUrl from '../art/bush-banner-simple.png?url'
import endingUrl from '../art/jace-ending.mov?url'
import musicUrl from '../art/music.mp3?url'
import milkUrl from '../art/obstacles/milk-crates.svg?url'
import chairUrl from '../art/obstacles/gaming-chair.svg?url'
import merchUrl from '../art/obstacles/merch-boxes.svg?url'
import cablesUrl from '../art/obstacles/gaming-cables.svg?url'
import './beer.css'

const keys:Record<string,keyof Input> = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'duck',KeyS:'duck'}
const sounds:Record<Cue,AudioCue> = {jump:'pick',hit:'low',sip:'deal',over:'bluff'}
const snapshot = (run:ReturnType<typeof newRun>)=>({beers:run.beers,distance:meters(run),drunk:Math.round(intoxication(run)*100),health:run.health,over:run.over})
const soundPreferenceKey = 'jace-beer-run.sound'
const volumePreferenceKey = 'jace-beer-run.volume'
function savedSoundEnabled() {
  try { return localStorage.getItem(soundPreferenceKey)!=='off' }
  catch { return true }
}
function savedVolume() {
  try {
    const value=Number(sessionStorage.getItem(volumePreferenceKey))
    return Number.isFinite(value)?Math.max(0,Math.min(1,value)):1
  } catch { return 1 }
}

export default function BeerRun({onBack}:{onBack:()=>void}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const sprite = useRef<HTMLDivElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const run = useRef(newRun())
  const keyboard = useRef(new Set<string>())
  const queuedJump = useRef(false)
  const audio = useRef<AudioContext|null>(null)
  const effectVolume = useRef<GainNode|null>(null)
  const music = useRef<HTMLAudioElement>(null)
  const dialogueDeck = useRef(createDialogueDeck())
  const dialogueTimer = useRef<number | undefined>(undefined)
  const [line,setLine] = useState('')
  const [started,setStarted] = useState(false)
  const [muted,setMuted] = useState(()=>!savedSoundEnabled())
  const [volume,setVolume] = useState(savedVolume)
  const [hud,setHud] = useState(()=>snapshot(run.current))
  const [endingFinished,setEndingFinished] = useState(false)
  const endingVideo = useRef<HTMLVideoElement>(null)
  const soundEnabled = useRef(!muted)
  const mutedForShare = useRef(false)

  function getAudioContext() {
    if (typeof AudioContext==='undefined') return null
    if (!audio.current) {
      audio.current=new AudioContext()
      effectVolume.current=audio.current.createGain()
      effectVolume.current.gain.value=volume
      effectVolume.current.connect(audio.current.destination)
    }
    return audio.current
  }

  useEffect(()=>{
    const node = canvas.current
    const context = node?.getContext('2d')
    if (!node||!context) return
    const backdrop = new Image()
    backdrop.src = backdropUrl
    const banner = new Image()
    banner.src = bannerUrl
    const obstacles = Object.fromEntries(
      Object.entries({spill:milkUrl,chair:chairUrl,crate:merchUrl,cable:cablesUrl}).map(([kind,url])=>{
        const image = new Image()
        image.src = url
        return [kind,image]
      })
    )
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobile = window.matchMedia('(max-width: 620px)')
    let previous = 0
    let accumulator = 0
    let frame = 0
    let oldHud = snapshot(run.current)
    const clearInput = () => {keyboard.current.clear();queuedJump.current=false;clearJumpBuffer(run.current);accumulator=0;previous=0}
    const handleDown = (event:KeyboardEvent) => {
      if (!started||run.current.over||!keys[event.code]||event.altKey||event.ctrlKey||event.metaKey) return
      if (event.code==='Space'&&event.target instanceof HTMLButtonElement) return
      event.preventDefault()
      keyboard.current.add(event.code)
      if (keys[event.code]==='jump'&&!event.repeat) queuedJump.current=true
    }
    const handleUp = (event:KeyboardEvent) => {keyboard.current.delete(event.code)}
    function animate(now:number) {
      const viewWidth = mobile.matches ? 640 : WIDTH
      if (context!.canvas.width!==viewWidth) context!.canvas.width=viewWidth
      const elapsed = previous&&started ? (now-previous)/1000 : 0
      previous = now
      const game = run.current
      const input = {left:false,right:false,jump:false,duck:false}
      for(const code of keyboard.current) input[keys[code]]=true
      accumulator = stepFrame(accumulator,elapsed,()=>{
        const beersBefore = game.beers
        const wasOver = game.over
        tick(game,{...input,jump:input.jump||queuedJump.current})
        if (!wasOver&&game.over) saveScore({beers:game.beers,distance:meters(game)})
        if(game.beers>beersBefore) {
          setLine(dialogueDeck.current())
          window.clearTimeout(dialogueTimer.current)
          dialogueTimer.current=window.setTimeout(()=>setLine(''),1800)
        }
        queuedJump.current=false
        if(game.cue&&soundEnabled.current&&audio.current) playCue(audio.current,sounds[game.cue],effectVolume.current??audio.current.destination)
      })
      const next = snapshot(game)
      if(next.beers!==oldHud.beers||next.distance!==oldHud.distance||next.health!==oldHud.health||next.over!==oldHud.over) {
        oldHud=next
        setHud(next)
      }
      const position = drawRoad(context!,game,backdrop,banner,obstacles,motion.matches)
      if(sprite.current) {
        const form = game.over?'crash':game.jump?'jump':game.duck?'duck':game.drink?'drink':game.stumble?'stumble':started?'run':'sit'
        sprite.current.dataset.form=form
        sprite.current.dataset.buzz=String(game.afterDrink>0)
        sprite.current.dataset.ghost=String(!motion.matches&&(game.beers>=5&&(game.afterDrink>.28||Math.sin(game.time*2.7)>.78)))
        sprite.current.style.left=`${position.x/viewWidth*100}%`
        sprite.current.style.top=`${(position.y-jumpHeight(game))/HEIGHT*100}%`
        const sway=intoxication(game)
        sprite.current.style.setProperty('--tilt',`${motion.matches?0:Math.max(-15,Math.min(15,game.vx*2))+(Math.sin(game.time*5)*26+Math.sin(game.time*8)*6)*sway+Math.sin(game.afterDrink*19)*game.afterDrink*18}deg`)
        sprite.current.style.setProperty('--sway',`${motion.matches?0:Math.sin(game.time*5)*sway*5}%`)
        sprite.current.style.setProperty('--flicker',String(!motion.matches&&game.invincible>.1&&!game.over&&Math.floor(game.time*15)%2 ? .48 : 1))
      }
      if(popup.current) {
        popup.current.textContent=!game.over&&(game.popup==='OOF!'||game.popup==='MISSED BEER!')?game.popup:''
        popup.current.style.opacity=String(Math.min(1,game.popupAge*4))
        popup.current.style.left=`${Math.max(15,Math.min(85,position.x/viewWidth*100))}%`
        popup.current.style.top=`${(position.y-jumpHeight(game)-86-Math.max(0,1.1-game.popupAge)*20)/HEIGHT*100}%`
      }
      frame=requestAnimationFrame(animate)
    }
    window.addEventListener('keydown',handleDown)
    window.addEventListener('keyup',handleUp)
    window.addEventListener('blur',clearInput)
    document.addEventListener('visibilitychange',clearInput)
    frame=requestAnimationFrame(animate)
    return ()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown',handleDown)
      window.removeEventListener('keyup',handleUp)
      window.removeEventListener('blur',clearInput)
      document.removeEventListener('visibilitychange',clearInput)
      clearInput()
    }
  },[started])

  useEffect(()=>()=>{window.clearTimeout(dialogueTimer.current);void audio.current?.close().catch(()=>{});audio.current=null},[])
  const restartButton = useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(hud.over&&endingFinished) restartButton.current?.focus()},[hud.over,endingFinished])
  useEffect(()=>{
    if (!hud.over || endingFinished) return
    const video = endingVideo.current
    if (!video) return
    let active = true
    video.muted = muted
    video.play().catch(()=>{
      if (!active) return
      video.muted = true
      video.play().catch(()=>{if(active) setEndingFinished(true)})
    })
    return ()=>{active=false;video.pause()}
  },[hud.over,endingFinished])
  useEffect(()=>{
    if (endingVideo.current) endingVideo.current.muted=muted
    if (music.current) music.current.muted=muted
  },[muted])
  useEffect(()=>{
    if (music.current) music.current.volume=volume
    if (endingVideo.current) endingVideo.current.volume=volume
    if (effectVolume.current&&audio.current) effectVolume.current.gain.setTargetAtTime(volume,audio.current.currentTime,.015)
    try { sessionStorage.setItem(volumePreferenceKey,String(volume)) } catch {}
  },[volume])
  function restart() {
    if (mutedForShare.current) {
      mutedForShare.current=false
      soundEnabled.current=true
      setMuted(false)
    }
    keyboard.current.clear()
    queuedJump.current=false
    window.clearTimeout(dialogueTimer.current)
    setLine('')
    run.current=newRun()
    setEndingFinished(false)
    setHud(snapshot(run.current))
    setStarted(true)
    if (music.current) {
      music.current.currentTime=0
      music.current.muted=!soundEnabled.current
      void music.current.play().catch(()=>{})
    }
    if (soundEnabled.current&&typeof AudioContext!=='undefined') {
      try {
        const context=getAudioContext()
        void context?.resume().catch(()=>{})
      } catch {
        // Music can still play when synthesized effects are unavailable.
      }
    }
    viewport.current?.focus()
  }

  function toggleSound() {
    mutedForShare.current=false
    if(soundEnabled.current) {
      soundEnabled.current=false
      void audio.current?.suspend().catch(()=>{})
      setMuted(true)
      try { localStorage.setItem(soundPreferenceKey,'off') } catch {}
    } else {
      try { localStorage.setItem(soundPreferenceKey,'on') } catch {}
      try {
        const context=getAudioContext()
        soundEnabled.current=true
        setMuted(false)
        if (context) playCue(context,'pick',effectVolume.current??context.destination)
      } catch {
        soundEnabled.current=true
        setMuted(false)
      }
    }
  }

  const shareText = `Jace Beer Run\n\n🍺 ${hud.beers} ${hud.beers===1?'Beer':'Beers'} | 🏃 ${hud.distance} ${hud.distance===1?'Meter':'Meters'}\n\nPlay here: https://bush-ai.github.io/jace-beerRun/\n\n#JaceBeerRun`
  const shareUrl = `https://twitter.com/intent/tweet?${new URLSearchParams({text:shareText})}`

  return <main className="arcade beer-page">
    <audio ref={music} src={musicUrl} loop preload="auto"/>
    <header className="arc-header"><button className="arc-brand" onClick={onBack} aria-label="BushAi home"><img className="brand-logo" src={logoUrl} alt=""/><span className="brand-name">Bush<b>Ai</b></span></button>
      <div className="arc-settings"><label className="beer-volume-control" htmlFor="beer-volume"><span>Volume</span><input id="beer-volume" type="range" min="0" max="100" step="1" value={Math.round(volume*100)} aria-valuetext={`${Math.round(volume*100)} percent`} onChange={event=>setVolume(Number(event.target.value)/100)}/><output htmlFor="beer-volume">{Math.round(volume*100)}%</output></label><button onClick={event=>{toggleSound();if(event.detail>0&&started&&!hud.over) viewport.current?.focus()}} aria-pressed={!muted}>{muted?'Sound off':'Sound on'}</button><button onClick={onBack}>Home</button></div></header>
    <div className="arc-shell">
      <div className="arc-title"><div><h1>Jace Beer Run</h1></div></div>
      <div className="beer-hud">
        <div><span>Beers</span><strong>{hud.beers}</strong></div>
        <div><span>Distance</span><strong>{hud.distance} m</strong></div>
        <div><span>Recoveries</span><strong>{hud.health} / 3</strong></div>
        <div className="beer-meter"><label htmlFor="drunk">Drunk level {hud.drunk}%</label><meter id="drunk" min={0} max={100} value={hud.drunk} /></div>
      </div>
      <div className="beer-dialogue-slot" aria-live="polite" aria-atomic="true">
        {line&&!hud.over&&<div className="beer-dialogue">{line}</div>}
      </div>
      <div className={`beer-viewport ${!started?'beer-viewport--intro':''}`} ref={viewport} tabIndex={-1} aria-label="Beer Run playfield">
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true"/>
        <div className="beer-sprite" ref={sprite} aria-hidden="true"><div className="beer-actor">
          <img className="beer-jace" src={jaceUrl} alt="" draggable={false}/>
          <span className="beer-can">▲</span>
        </div></div>
        <div className="beer-popup" ref={popup} aria-hidden="true"/>
        {hud.over&&!endingFinished&&<div className="beer-ending">
          <video ref={endingVideo} className="beer-ending-video" src={endingUrl} playsInline preload="auto"
            onEnded={()=>setEndingFinished(true)} onError={()=>setEndingFinished(true)}
            aria-label="Jace falls after drinking too much"/>
          <button className="arc-btn beer-skip" onClick={()=>setEndingFinished(true)}>Skip video</button>
        </div>}
        {(!started||(hud.over&&endingFinished))&&<div className={`beer-overlay ${hud.over?'beer-overlay--crash':''}`}>
          <div className={`beer-card ${!started?'beer-card--intro':''}`}>{hud.over&&<span className="arc-kicker">RUN OVER</span>}
            <h2>{hud.over?'WASTED':'One more beer?'}</h2>
            {hud.over?<p>{`${hud.beers} beers · ${hud.distance} m · The hallway wins.`}</p>:<section className="beer-guide" aria-label="How to play">
        <h2>How to play</h2>
        <p>Jace runs automatically. Collect beers and dodge obstacles—three missed beers or hits combined end the run.</p>
        <div className="beer-guide-items">
          <div><span className="beer-guide-art"><svg viewBox="0 0 48 64" aria-hidden="true"><rect x="12" y="9" width="24" height="44" rx="5" fill="#f75bd2" stroke="#211126" strokeWidth="3"/><rect x="13" y="7" width="22" height="7" rx="2" fill="#faf2d2"/><path d="M24 19 32 39H16Z" fill="#66f5ff"/></svg></span><strong>Collect</strong><span>Run into beers</span></div>
          <div><span className="beer-guide-art beer-guide-obstacles"><img src={milkUrl} alt=""/><img src={merchUrl} alt=""/><img src={chairUrl} alt=""/><img src={cablesUrl} alt=""/></span><strong>Jump over</strong><span>Milk crates, boxes, chairs and cables</span></div>
          <div><span className="beer-guide-art"><img src={bannerUrl} alt=""/></span><strong>Duck under</strong><span>Bush banners</span></div>
        </div>
        <p>Use <b>← / →</b> or <b>A / D</b> to change lanes. Press <b>Space, ↑ or W</b> to jump; hold it to jump longer. Tap or hold <b>↓ or S</b> to duck; release and press again after a long duck.</p>
      </section>}
            <button ref={restartButton} className="arc-btn primary" onClick={restart}>{hud.over?'Play Again':'Start run'}</button>
            {hud.over&&<a className="arc-btn beer-share" href={shareUrl} target="_blank" rel="noopener noreferrer" onClick={()=>{if(soundEnabled.current) {soundEnabled.current=false;mutedForShare.current=true;void audio.current?.suspend().catch(()=>{});setMuted(true)}}}>Share on X</a>}
            {hud.over&&<button className="arc-btn beer-home" onClick={onBack}>Home</button>}
          </div>
        </div>}
      </div>
      <p className="beer-keys"><kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> Switch lanes <span>·</span> Tap <kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Space</kbd> to hop, hold to jump longer <span>·</span> Tap or hold <kbd>↓</kbd> or <kbd>S</kbd> to duck; release before ducking again</p>
    </div>
  </main>
}
