import {HEIGHT,LOOKAHEAD,PASS_DISTANCE,intoxication,type Run} from './runner'

const horizon=88
export const playerY=348
const eyeDepth=305
const ink='#211126'
const bannerLevels = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>()

function bannerLevel(image:HTMLImageElement, targetWidth:number) {
  let levels = bannerLevels.get(image)
  if (!levels) {
    const base = document.createElement('canvas')
    base.width = 860
    base.height = 940
    const baseContext = base.getContext('2d')
    if (!baseContext) return null
    baseContext.drawImage(image,294,78,860,940,0,0,860,940)
    levels = [base]
    while (levels[levels.length-1].width > 25) {
      const previous = levels[levels.length-1]
      const next = document.createElement('canvas')
      next.width = Math.ceil(previous.width/2)
      next.height = Math.ceil(previous.height/2)
      const context = next.getContext('2d')
      if (!context) break
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(previous,0,0,next.width,next.height)
      levels.push(next)
    }
    bannerLevels.set(image,levels)
  }
  return levels.reduce((best,level)=>level.width>=targetWidth ? level : best,levels[0])
}

export function project(width:number,center:number,lane:number,gap:number) {
  const scale=eyeDepth/(eyeDepth+gap)
  return {x:center+(lane-1)*width*.235*scale,y:horizon+(playerY-horizon)*scale,scale}
}

export function drawRoad(ctx:CanvasRenderingContext2D,run:Run,art:HTMLImageElement,banner:HTMLImageElement,obstacles:Record<string,HTMLImageElement>,reduce:boolean) {
  const width=ctx.canvas.width
  const wobble=reduce?0:Math.min(1,Math.max(0,(run.beers-2)/10))
  const roadSway=(Math.sin(run.time*2)*13+(Math.sin(run.time*1.35)*width*.035+Math.sin(run.time*2.7)*width*.012)*intoxication(run))*wobble
  const center=width/2+roadSway+Math.sin(run.stumble*35)*run.stumble*wobble*9
  const point=(lane:number,gap:number)=>project(width,center,lane,gap)
  ctx.fillStyle='#10132c'
  ctx.fillRect(0,0,width,HEIGHT)
  if(art.complete&&art.naturalWidth) ctx.drawImage(art,0,0,width,HEIGHT)
  ctx.fillStyle='#100c294d'
  ctx.fillRect(0,0,width,HEIGHT)

  function polygon(points:{x:number;y:number}[],fill:string) {
    ctx.beginPath()
    points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.closePath()
    ctx.fillStyle=fill
    ctx.fill()
  }
  for(let lane=0;lane<3;lane++) {
    polygon([point(lane-.5,4000),point(lane+.5,4000),point(lane+.5,-PASS_DISTANCE),point(lane-.5,-PASS_DISTANCE)],
      lane===1?'#292450':'#1a1b3d')
  }
  for(const edge of [-.5,.5,1.5,2.5]) {
    const outside=edge<0||edge>2
    for(let offset=-80;offset<LOOKAHEAD;offset+=105) {
      const gap=offset-run.distance%105
      if(gap< -PASS_DISTANCE) continue
      const a=point(edge,gap),b=point(edge,gap+42)
      ctx.beginPath()
      ctx.moveTo(a.x,a.y)
      ctx.lineTo(b.x,b.y)
      ctx.strokeStyle=outside?'#ff50d4':'#54caec'
      ctx.lineWidth=Math.max(1,a.scale*(outside?5:3))
      ctx.stroke()
    }
  }

  for(let i=run.items.length-1;i>=0;i--) {
    const item=run.items[i]
    if(item.resolved&&item.kind==='beer') continue
    const gap=item.at-run.distance
    if(gap>LOOKAHEAD||gap< -PASS_DISTANCE) continue
    const {x,y,scale}=point(item.lane,gap)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    const box=(x:number,y:number,w:number,h:number,fill:string,r=5)=>{
      ctx.beginPath();ctx.roundRect(x,y,w,h,r)
      ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke()
    }
    const oval=(x:number,y:number,rx:number,ry:number,fill:string)=>{
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()
    }
    oval(0,-1,item.kind==='banner'?49:35,7,'#200f2a8c')
    const obstacle = obstacles[item.kind]
    if (obstacle?.complete && obstacle.naturalWidth) {
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(obstacle,-48,-63,96,63)
      ctx.restore()
      continue
    }
    switch(item.kind) {
      case 'beer': {
        const bob=reduce?0:Math.sin(run.time*7)*5
        ctx.translate(0,bob)
        oval(0,-31,26,32,'#59edff55')
        box(-12,-50,24,37,'#f75bd2')
        box(-11,-52,22,6,'#faf2d2',2)
        polygon([{x:0,y:-43},{x:8,y:-24},{x:-8,y:-24}],'#66f5ff')
        break
      }
      case 'cable':
        ctx.beginPath();ctx.moveTo(-38,-4);ctx.bezierCurveTo(-12,-32,-4,9,13,-8);ctx.quadraticCurveTo(23,-21,36,-7)
        ctx.strokeStyle=ink;ctx.lineWidth=9;ctx.stroke();ctx.strokeStyle='#ff62d8';ctx.lineWidth=4;ctx.stroke()
        box(29,-13,13,10,'#6bf4ff',2)
        break
      case 'spill':
        oval(0,-4,40,10,'#ff73b6');oval(-11,-5,19,3,'#ffc3dd')
        box(20,-15,22,12,'#a5faff',3)
        break
      case 'crate':
        box(-37,-47,74,44,'#73519c',5)
        box(-32,-42,64,13,'#e17ad1',2)
        box(-17,-26,34,16,'#624278',3)
        break
      case 'chair':
        box(-25,-67,39,37,'#a67ce4',8)
        box(-26,-41,56,16,'#cca8ff',6)
        box(-4,-26,9,17,'#624182',3)
        oval(-19,-6,7,6,ink);oval(19,-6,7,6,ink)
        box(-19,-13,38,6,'#837093',2)
        break
      case 'banner':
        if(banner.complete&&banner.naturalWidth) {
          const pixelWidth = 106*scale*ctx.canvas.clientWidth/ctx.canvas.width*(window.devicePixelRatio||1)
          const image = bannerLevel(banner,pixelWidth)
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          if (image) ctx.drawImage(image,-53,-129,106,129)
        } else {
          box(-50,-129,5,129,'#81718f',1)
          box(45,-129,5,129,'#81718f',1)
          box(-53,-112,106,69,'#e68855')
        }
        break
    }
    ctx.restore()
  }
  return point(run.x,0)
}

