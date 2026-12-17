// Display geometry uses screen points, including negative origins. A spot
// identifies the centre of the body horizontally and the ground below it.
// Save fractions so a changed resolution doesn't strand Stella off screen.
const limit=(x,low,high)=>Math.max(low,Math.min(high,x))

function strip(area,lift){
  const height=Math.min(360,area.height)
  const offset=limit(Math.round(lift),0,area.height-height)
  return {x:area.x,y:area.y+area.height-height-offset,width:area.width,height}
}

function maxLift(area,size){
  return Math.max(0,area.height-Math.ceil(116*size))
}

function fit(area,x,lift,{size,bottomOnly}){
  const margin=Math.min(area.width/2,68*size)
  return {x:limit(x,margin,area.width-margin),
    lift:bottomOnly?0:Math.round(limit(lift,0,maxLift(area,size)))}
}

function dragSpot(area,pointer,grip,options){
  return fit(area,pointer.x-area.x-grip.x,area.y+area.height-pointer.y+grip.y,options)
}

function saveSpot(area,point){
  return {display:area.id,x:point.x/area.width,lift:point.lift/area.height}
}

function restoreSpot(area,spot,options){
  return fit(area,area.width*spot.x,area.height*spot.lift,options)
}

// Prefer the screen the person has moved to. Otherwise visit each screen in
// spatial order, reversing at the ends instead of jumping past a neighbour.
function neighbor(areas,id,cursor,previous){
  if(areas.length<2)return
  const order=[...areas].sort((a,b)=>a.x-b.x||a.y-b.y)
  const i=order.findIndex(a=>a.id===id)
  const target=order.findIndex(a=>a.id===cursor)
  const step=target>=0&&target!==i?Math.sign(target-i):order[i+1]?.id===previous?-1:1
  return order[i+step]||order[i-step]
}

// Plan one continuous stride across two work areas. Coordinates here are
// in the rig's units. Change the origin only while the last paw has cleared
// the edge, so one WebGL window suffices even on displays with different DPI.
function crossing(from,to,size,bottomOnly,origin){
  const width=from.width/size,next=to.width/size
  const dx=to.x+to.width/2-from.x-from.width/2
  const dy=to.y+to.height/2-from.y-from.height/2
  const stacked=Math.abs(dx)<(from.width+to.width)*.5&&Math.abs(dy)>Math.abs(dx)
  if(stacked&&!bottomOnly){
    const sign=Math.sign(dy)
    const at=sign>0?116:-from.height/size
    const entry=sign>0?-to.height/size:116
    const zShift=entry-at
    const xShift=limit(origin.x/width*next,-Math.max(0,next/2-78),Math.max(0,next/2-78))-origin.x
    return {axis:'z',sign,at,xShift,zShift,x:origin.x,
      depth:-maxLift(to,size)/size*(sign>0?.54:.28)-zShift}
  }
  // In bottom mode even vertically stacked displays use the side exits.
  const sign=(stacked?dy:dx)>=0?1:-1
  const at=sign*(width/2+68)
  const xShift=-sign*(width/2+next/2+136)
  const depth=bottomOnly?0:origin.z
  const zShift=Math.max(-maxLift(to,size)/size,depth)-depth
  return {axis:'x',sign,at,xShift,zShift,x:-sign*next*.22-xShift,depth}
}

module.exports={strip,maxLift,dragSpot,saveSpot,restoreSpot,neighbor,crossing}
