import {useEffect,useRef,useState} from 'react'
import jaceUrl from '../art/jace.png'
import logoUrl from '../art/logo.jpg'
import {playCue,type Cue as AudioCue} from '../episode/audio'
import {HEIGHT,WIDTH,intoxication,jumpHeight,meters,newRun,stepFrame,tick,type Cue,type Input} from './runner'
import {drawRoad} from './road'
import {createDialogueDeck} from './dialogue'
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
function savedSoundEnabled() {
  try { return localStorage.getItem(soundPreferenceKey)!=='off' }
  catch { return true }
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
  const music = useRef<HTMLAudioElement>(null)
  const dialogueDeck = useRef(createDialogueDeck())
  const dialogueTimer = useRef<number | undefined>(undefined)
  const [line,setLine] = useState('')
  const [started,setStarted] = useState(false)
  const [muted,setMuted] = useState(()=>!savedSoundEnabled())
  const [hud,setHud] = useState(()=>snapshot(run.current))
  const [endingFinished,setEndingFinished] = useState(false)
  const endingVideo = useRef<HTMLVideoElement>(null)
  const soundEnabled = useRef(!muted)
  const mutedForShare = useRef(false)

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
    const clearInput = () => {keyboard.current.clear();queuedJump.current=false;accumulator=0;previous=0}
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
        tick(game,{...input,jump:input.jump||queuedJump.current})
        if(game.beers>beersBefore) {
          setLine(dialogueDeck.current())
          window.clearTimeout(dialogueTimer.current)
          dialogueTimer.current=window.setTimeout(()=>setLine(''),1800)
        }
        queuedJump.current=false
        if(game.cue&&soundEnabled.current&&audio.current) playCue(audio.current,sounds[game.cue])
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
        sprite.current.style.setProperty('--tilt',`${motion.matches?0:Math.max(-15,Math.min(15,game.vx*2))+(Math.sin(game.time*8)*30+Math.sin(game.time*13)*8)*intoxication(game)+Math.sin(game.afterDrink*19)*game.afterDrink*18}deg`)
        sprite.current.style.setProperty('--flicker',String(!motion.matches&&game.invincible>.1&&!game.over&&Math.floor(game.time*15)%2 ? .48 : 1))
      }
      if(popup.current) {
        popup.current.textContent=!game.over&&game.popup==='OOF!'?game.popup:''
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
        audio.current??=new AudioContext()
        void audio.current.resume().catch(()=>{})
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
        if (typeof AudioContext!=='undefined') audio.current??=new AudioContext()
        soundEnabled.current=true
        setMuted(false)
        if (audio.current) playCue(audio.current,'pick')
      } catch {
        soundEnabled.current=true
        setMuted(false)
      }
    }
  }

  const siteUrl = new URL('.', window.location.href).href
  const shareText = `🍺 ${hud.beers} ${hud.beers===1?'beer':'beers'}, ${hud.distance}m in Jace Beer Run!\nCan you beat my score?\n\nPlay here: ${siteUrl}\n#JaceBeerRun`
  const shareUrl = `https://twitter.com/intent/tweet?${new URLSearchParams({text:shareText})}`

  return <main className="arcade beer-page">
    <audio ref={music} src={musicUrl} loop preload="auto"/>
    <header className="arc-header"><button className="arc-brand" onClick={onBack} aria-label="BushAi home"><img className="brand-logo" src={logoUrl} alt=""/><span className="brand-name">Bush<b>Ai</b></span></button>
      <div className="arc-settings"><button onClick={event=>{toggleSound();if(event.detail>0&&started&&!hud.over) viewport.current?.focus()}} aria-pressed={!muted}>{muted?'Sound off':'Sound on'}</button><button onClick={onBack}>Home</button></div></header>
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
      <div className="beer-viewport" ref={viewport} tabIndex={-1} aria-label="Beer Run playfield">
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
          <div className="beer-card">{hud.over&&<span className="arc-kicker">RUN OVER</span>}
            <h2>{hud.over?'WASTED':'One more beer?'}</h2>
            <p>{hud.over?`${hud.beers} beers · ${hud.distance} m · The hallway wins.`:'Grab beers, dodge the furniture, and see how far you can get.'}</p>
            <button ref={restartButton} className="arc-btn primary" onClick={restart}>{hud.over?'Play Again':'Start run'}</button>
            {hud.over&&<a className="arc-btn beer-share" href={shareUrl} target="_blank" rel="noopener noreferrer" onClick={()=>{if(soundEnabled.current) {soundEnabled.current=false;mutedForShare.current=true;void audio.current?.suspend().catch(()=>{});setMuted(true)}}}>Share on X</a>}
          </div>
        </div>}
      </div>
      <p className="beer-keys"><kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> Switch lanes <span>·</span> Tap <kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Space</kbd> to hop, hold to jump longer <span>·</span> Hold <kbd>↓</kbd> or <kbd>S</kbd> to duck</p>
    </div>
  </main>
}
