const names={stella:'Stella',molly:'Molly',clementine:'Clementine',lady:'Lady',clio:'Clio',blueboy:'Blue Boy'}
const ids=Object.keys(names)
const lineup=['stella','clementine','lady','blueboy','clio','molly']
const isCat=id=>['clementine','clio','blueboy'].includes(id)
const isDog=id=>Object.hasOwn(names,id)&&!isCat(id)
const spotKey=id=>id==='stella'?'spot':id+'Spot'

// The old menu stored "all", "both", a name or a hyphenated pair.
// Save explicit choices in a stable order, including an intentional empty set.
function selection(value){
  if(value==='all')return [...ids]
  if(value==='both')return ['stella','molly']
  if(value==='dogs')return ids.filter(isDog)
  if(value==='cats')return ids.filter(isCat)
  if(typeof value==='string')value=value.split('-')
  if(!Array.isArray(value))return [...ids]
  const selected=ids.filter(id=>value.includes(id))
  return value.length&&!selected.length?[...ids]:selected
}
const label=ids=>ids.map(id=>names[id]).join(' & ')

module.exports={names,ids,lineup,isCat,isDog,spotKey,selection,label}
