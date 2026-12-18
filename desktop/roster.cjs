const names={stella:'Stella',molly:'Molly',clementine:'Clementine',lady:'Lady'}
const ids=Object.keys(names)
const isDog=id=>id!=='clementine'&&Object.hasOwn(names,id)

// The old menu stored "all", "both", a name or a hyphenated pair.
// Save explicit choices in a stable order, including an intentional empty set.
function selection(value){
  if(value==='all')return [...ids]
  if(value==='both')return ['stella','molly']
  if(value==='dogs')return ids.filter(isDog)
  if(typeof value==='string')value=value.split('-')
  if(!Array.isArray(value))return [...ids]
  const selected=ids.filter(id=>value.includes(id))
  return value.length&&!selected.length?[...ids]:selected
}
const label=ids=>ids.map(id=>names[id]).join(' & ')

module.exports={names,ids,isDog,selection,label}
