const {ids}=require('./roster.cjs')
const zones=['left','right','head','chest','back']

// Recent visits count a little more, so a pet can change its mind in about
// ten visits however long the old habit lasted.
function remember(scores={},zone){
  const next={}
  for(const key of zones){
    const score=(scores[key]??0)*.92+(key===zone?1:0)
    if(score>.05)next[key]=Math.round(score*1000)/1000
  }
  return next
}
// Three visits to one spot are enough, as long as it clearly stands out.
function favorite(scores={}){
  const [best,second]=zones.map(key=>[scores[key]??0,key]).sort((a,b)=>b[0]-a[0])
  return best[0]>=2.5&&best[0]-second[0]>=.8?best[1]:null
}
function savedAffection(raw){
  const result={}
  for(const id of ids){
    const scores=Object.fromEntries(zones.map(key=>[key,raw?.[id]?.[key]])
      .filter(([,n])=>Number.isFinite(n)&&n>0&&n<=13))
    if(Object.keys(scores).length)result[id]=scores
  }
  return result
}
module.exports={zones,remember,favorite,savedAffection}
