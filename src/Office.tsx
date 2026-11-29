import {useState} from 'react'
import {content,senderName,type Stat} from './content'
import {meets,type Game} from './engine'
import {useGame} from './store'
import './style.css'

const sections = [['Dashboard','▦'],['Inbox','✉'],['Roster','♙'],['Finances','◈'],['News Feed','≋'],['History','◷']] as const
type Section = typeof sections[number][0]
const metrics:[Stat,string,string][] = [['budget','Budget','◈'],['morale','Team morale','♡'],['fans','Fan support','✳'],['reputation','Reputation','◇'],['chaos','Chaos','ϟ']]
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const day = (value:number)=>String(value).padStart(2,'0')
const byId = new Map(content.events.map(item=>[item.id,item]))
const pendingEvents = (game:Game)=>game.pending.flatMap(id=>byId.get(id)??[])

function Inbox({game,selected}:{game:Game;selected:string|null}) {
  const decide = useGame(state=>state.decide)
  const events = pendingEvents(game)
  const reviewed = events.find(event=>event.id===selected)
  const ordered = reviewed ? [reviewed,...events.filter(event=>event!==reviewed)] : events
  return <div className="stack">{ordered.map(event=><article className="panel message" key={event.id}>
    <span className="meta">{senderName(event.sender)}</span><h2>{event.title}</h2><p>{event.dialogue}</p>
    <div className="flex flex-wrap gap-2">{event.choices.map(choice=><button type="button" className="button" key={choice.id}
      disabled={Boolean(game.ending)||!meets(game,[...event.conditions,...choice.conditions])}
      onClick={()=>decide(event.id,choice.id)}>{choice.label}</button>)}</div>
  </article>)}{!game.pending.length&&<p className="panel empty">Inbox clear. Advance the day to check for new messages.</p>}</div>
}

function Ledger({game,financial=false}:{game:Game;financial?:boolean}) {
  const entries = [...game.history].reverse().filter(entry=>!financial||entry.budget)
  return entries.length ? <ul className="rows">{entries.map((entry,index)=><li key={index}>
    <span className="tile" aria-hidden="true">{financial?'◈':'◷'}</span><div><strong>{byId.get(entry.event)?.title}</strong><small>{byId.get(entry.event)?.choices.find(choice=>choice.id===entry.choice)?.label}</small>{!financial&&entry.news&&<small>{entry.news}</small>}</div>
    <span className="meta">{financial?money.format(entry.budget):'DAY '+day(entry.day)}</span>
  </li>)}</ul> : <p className="empty">{financial?'No transactions yet.':'Decisions and their consequences will appear here.'}</p>
}

function Feed({game}:{game:Game}) {
  return <ul className="rows">{[...game.history].reverse().filter(entry=>entry.news).map((entry,index)=><li key={index}><span className="tile" aria-hidden="true">≋</span><div><strong>{entry.news}</strong><small>Challengers Wire · Day {day(entry.day)}</small></div></li>)}
    {content.news.filter(post=>post.day<=game.day).map(post=><li key={post.id}><span className="tile" aria-hidden="true">≋</span><div><strong>{post.title}</strong><small>Challengers Wire · Day {day(post.day)}</small></div></li>)}</ul>
}

export default function Office() {
  const {game,notice,next,save,load,reset} = useGame()
  const [section,setSection] = useState<Section>('Dashboard')
  const [selected,setSelected] = useState<string|null>(null)
  const ending = content.endings.find(item=>item.id===game.ending)
  const roster = content.characters.filter(item=>game.roster.includes(item.id))
  const inbox = pendingEvents(game)
  const subtitles:Record<Section,string> = {Dashboard:'Your front office at a glance.',Inbox:'Incoming messages and decisions for the front office.',Roster:'Active players, contracts, and relationships.',Finances:'Cash on hand, payroll commitments, and transactions.','News Feed':'Dispatches and reactions from around the league.',History:'Your decisions in reverse chronological order.'}

  return <div className="layout"><aside className="sidebar">
    <div className="brand"><span className="crest" aria-hidden="true">▲</span><div><strong>BUSH HQ</strong><small>GM OPERATIONS</small></div></div>
    <nav aria-label="Front office">{sections.map(([name,icon])=><button key={name} aria-current={section===name?'page':undefined} onClick={()=>setSection(name)}><span aria-hidden="true">{icon}</span>{name}{name==='Inbox'&&!!game.pending.length&&<b className="count">{game.pending.length}</b>}</button>)}</nav>
    <div className="sidebar-footer"><div className="profile"><span className="tile" aria-hidden="true">J</span><div><strong>Jace</strong><small>General Manager</small></div></div><div className="controls"><button onClick={save}>Save</button><button onClick={load}>Load</button><button onClick={()=>{if(window.confirm('Start over and delete the saved game on this browser?')){reset();setSection('Dashboard')}}}>Reset</button></div></div>
  </aside>
  <main><header className="topbar"><span>Telluride Bush <span className="slash">/</span> Front Office</span><span className="fiction">Fictional scenario</span></header>
  <div className="workspace"><div className="page-head"><div><h1>{section}</h1><p>{subtitles[section]}</p></div><button className="button primary" disabled={Boolean(ending)} onClick={next}>Advance day <span aria-hidden="true">·</span> {day(game.day)}</button></div>
  <div role="status" className="notice">{notice}</div>
  {ending&&<section className="panel ending"><span className="meta">SEASON PROLOGUE COMPLETE</span><h2>{ending.title}</h2><p>{ending.dialogue}</p></section>}
  {section==='Dashboard'&&<>
    <section className="hero"><div className="mountains" aria-hidden="true"/><div className="hero-content"><span className="meta"><i/> {ending?'PROLOGUE COMPLETE':'SEASON PROLOGUE'}</span><h2>Day {day(game.day)}</h2><p>Telluride Bush <span> / </span> Team operations</p></div></section>
    <div className="metrics">{metrics.map(([key,label,icon])=><article className="panel metric" key={key}><div><span aria-hidden="true">{icon}</span> {label}</div><strong>{key==='budget'?money.format(game.stats[key]):game.stats[key]}{key!=='budget'&&<small> / 100</small>}</strong>{key!=='budget'&&<div className={'bar '+key}><span style={{width:game.stats[key]+'%'}}/></div>}</article>)}</div>
    <div className="columns"><section className="panel"><div className="panel-head"><h2>Pending decisions <span className="count">{inbox.length}</span></h2><button className="text-button" onClick={()=>setSection('Inbox')}>Open inbox</button></div>
      {inbox.length?<ul className="rows">{inbox.slice(0,4).map(item=><li key={item.id}><span className="tile" aria-hidden="true">✉</span><div><strong>{item.title}</strong><small>{senderName(item.sender)}</small></div><button className="button compact" onClick={()=>{setSelected(item.id);setSection('Inbox')}}>Review</button></li>)}</ul>:<p className="empty">No pending decisions.</p>}
    </section><section className="panel"><div className="panel-head"><h2>Recent developments</h2><button className="text-button" onClick={()=>setSection('News Feed')}>View feed</button></div><Feed game={game}/></section></div>
  </>}
  {section==='Inbox'&&<Inbox game={game} selected={selected}/>}
  {section==='Roster'&&<section className="panel"><div className="panel-head"><h2>Active roster</h2><span className="meta">{roster.length} players</span></div><ul className="rows roster">{roster.map(player=><li key={player.id}><span className="tile" aria-hidden="true">{player.name[0]}</span><div><strong>{player.name}</strong><small>{player.role} · {player.contract}</small></div><div><small>Contract pay</small><strong>{money.format(player.salary)}</strong></div><div><small>Morale</small><strong>{Math.min(100,Math.max(0,player.morale+game.stats.morale-72))}/100</strong></div><div><small>Relationship</small><strong>{game.relationships[player.id]??50}/100</strong></div></li>)}</ul></section>}
  {section==='Finances'&&<><div className="columns finance"><article className="panel metric"><div>Cash on hand</div><strong>{money.format(game.stats.budget)}</strong></article><article className="panel metric"><div>Active contract commitments</div><strong>{money.format(roster.reduce((sum,player)=>sum+player.salary,0))}</strong></article><article className="panel metric"><div>Shelf Stable Energy</div><strong>{game.flags.includes('sponsored')?'Signed':'Unsigned'}</strong></article></div><section className="panel"><div className="panel-head"><h2>Transactions</h2><button className="text-button" onClick={()=>setSection('Inbox')}>Open inbox</button></div><Ledger game={game} financial/></section></>}
  {section==='News Feed'&&<section className="panel"><div className="panel-head"><h2>Challengers Wire</h2></div><Feed game={game}/></section>}
  {section==='History'&&<section className="panel"><div className="panel-head"><h2>Decision timeline</h2></div><Ledger game={game}/></section>}
  <footer>JACE SIMULATOR <span>PHASE 01 · FICTIONAL GAMEPLAY</span></footer></div></main></div>
}

