import jaceUrl from './art/jace.png'
import logoUrl from './art/logo.jpg'
import {useState} from 'react'
import {clearScores,loadScores} from './beer/scores'
import './home.css'

export default function Home({onPlay}:{onPlay:()=>void}) {
  const [scores,setScores] = useState(loadScores)
  const [clearError,setClearError] = useState(false)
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
      <section className="home-scores" aria-labelledby="scores-title">
        <div className="home-scores-heading"><div><h2 id="scores-title">Your best runs</h2><p>Ranked by beers, then distance. Saved on this browser.</p></div>
          {scores.length>0&&<button onClick={()=>{if(clearScores()){setScores([]);setClearError(false)}else setClearError(true)}}>Clear scores</button>}
        </div>
        {scores.length ? <ol>{scores.map((score,index)=><li key={index}><span>{score.beers} {score.beers===1?'beer':'beers'}</span><span>{score.distance} m</span></li>)}</ol>
          : <p>Finish a run to see your top five here.</p>}
        {clearError&&<p role="alert">Scores could not be cleared. Check your browser storage settings.</p>}
      </section>
    </div>
  </main>
}
