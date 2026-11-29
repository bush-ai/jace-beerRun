import {StrictMode,lazy,Suspense,useState} from 'react'
import {createRoot} from 'react-dom/client'
import Home from './Home'
import './style.css'
import './episode/arcade.css'

const BeerRun = lazy(()=>import('./beer/BeerRun'))

function App() {
  const [playing,setPlaying] = useState(false)
  if(!playing) return <Home onPlay={()=>setPlaying(true)}/>
  return <Suspense fallback={<p>Opening Beer Run…</p>}>
    <BeerRun onBack={()=>setPlaying(false)}/>
  </Suspense>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)
