import jaceUrl from './art/jace.png'
import logoUrl from './art/logo.jpg'
import './home.css'

export default function Home({onPlay}:{onPlay:()=>void}) {
  return <main className="arcade bush-home">
    <header className="arc-header">
      <a className="arc-brand" href="./" aria-label="BushAi home"><img className="brand-logo" src={logoUrl} alt=""/><span className="brand-name">Bush<b>Ai</b></span></a>
    </header>
    <div className="arc-shell">
      <button className="home-game" onClick={onPlay} aria-label="Play Jace Beer Run">
        <span className="home-art" aria-hidden="true"/>
        <span className="home-character" aria-hidden="true"><img src={jaceUrl} alt="" draggable={false}/></span>
        <span className="home-copy">
          <h1>Jace<br/>Beer Run</h1>
          <span className="home-description">Grab beers, dodge the furniture, and try to stay upright.</span>
          <span className="home-play"><span aria-hidden="true">▶</span> Play Beer Run</span>
        </span>
      </button>
    </div>
  </main>
}
