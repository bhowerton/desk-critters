// Render the local build on a deterministic clock. Use a system Chrome so
// checking a pose doesn't require an additional browser download or a server.
import { chromium } from 'playwright-core'
import { parseArgs } from 'node:util'
import { mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { clips } from '../src/clips.js'
import { playClip } from '../src/play.js'
import { catClips, loafClip, loungeClip, yarnGame } from '../src/cat/scenes.js'
import roster from '../desktop/roster.cjs'

const {values:args} = parseArgs({options:{
  width:{type:'string',default:'1120'},height:{type:'string',default:'800'},
  scene:{type:'string',default:'stare'}, times:{type:'string',default:'0'},
  fps:{type:'string',default:'30'},duration:{type:'string'},
  from:{type:'string',default:'0'},out:{type:'string',default:'review'},
  view:{type:'string',default:'studio'},angle:{type:'string',default:'0'},
  dpr:{type:'string',default:'1'}, dog:{type:'string'}, software:{type:'boolean'}, file:{type:'string'}
}})
const catClip=id=>catClips.find(c=>c.id===id)
if(roster.isCat(args.scene)||['lady','dutch','ziggy'].includes(args.scene))args.dog=args.scene
if(args.scene==='walk'&&!roster.ids.includes(args.dog))args.dog='clementine'
if(args.scene==='loaf')args.dog='clio'
if(args.scene==='lounge')args.dog='blueboy'
if(args.scene==='yarn')args.dog='cats'
if(args.scene==='belly')args.dog='lady'
if(args.scene==='grin')args.dog='dutch'
if(args.scene==='tilt')args.dog='ziggy'
const reel=args.scene==='ziggy'?[
  clips.find(c=>c.id==='tilt'),{id:'welcome',duration:6.6},
  {id:'nap',from:3.21,duration:6.4},{id:'together',from:1.3,duration:4.9}
]:args.scene==='dutch'?[
  clips.find(c=>c.id==='grin'),{id:'welcome',duration:6.6},
  {id:'nap',from:3.54,duration:6.25},{id:'together',from:1.3,duration:4.9}
]:args.scene==='lady'?[
  {id:'welcome',duration:6.6},{id:'wiggle',duration:4.6},
  clips.find(c=>c.id==='belly'),{id:'nap',from:2.26,duration:7.7},
  {id:'together',from:1.3,duration:4.9}
]:['blueboy','clio'].includes(args.scene)?[
  {id:'blink',duration:4.42},args.scene==='blueboy'?loungeClip:loafClip,{id:'walk',duration:10.45},
  {id:'yarn',duration:yarnGame.duration},args.scene==='blueboy'?catClip('stretch'):{id:'groom',duration:4.26},
  {id:'nap',from:1.38,duration:6.4},{id:'together',from:1.3,duration:4.9}
]:args.scene==='clementine'?[
  {id:'blink',duration:4.45},{id:'walk',duration:9.96},catClip('pounce'),
  {id:'swat',duration:2.86},{id:'groom',duration:4.1},
  catClip('stretch'),catClip('knead'),{id:'nap',from:2,duration:6.5},
  {id:'together',from:1.3,duration:4.9}
]:args.scene==='companions'?[clips.find(c=>c.id==='point'),playClip]:
  args.scene==='extras'?clips.slice(4).filter(c=>!c.dog):args.scene==='reel'?
  ['welcome','stare','outside','nap'].map(id=>clips.find(c=>c.id===id)):null
if(reel)args.duration=reel.reduce((a,b)=>a+b.duration,0)

export async function review(){
  await mkdir(args.out,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:args.software?['--enable-unsafe-swiftshader']:['--enable-gpu','--ignore-gpu-blocklist']})
  let error
  try {
    const page=await browser.newPage({viewport:{width:+args.width,height:+args.height},deviceScaleFactor:+args.dpr})
    page.on('console',msg=>{ if(msg.type()==='error') error=new Error(msg.text())
      if(!['debug','verbose'].includes(msg.type())) console.log(msg.text()) })
    page.on('pageerror',err=>{error=err; console.error(err)})
    const url=new URL('../index.html',import.meta.url)
    url.search=new URLSearchParams({review:args.view,dog:args.dog||'stella'})
    await page.goto(url.href)
    if(error) throw error
    const draw=async time=>{
      let scene=args.scene
      if(reel) {
        for(const clip of reel){
          scene=clip.id
          if(time<clip.duration){
            time+=clip.from??0
            break
          }
          time-=clip.duration
        }
        if(args.scene==='companions'&&scene==='point'&&time>=7.88)scene='portrait'
      }
      const data=await page.evaluate(({scene,time,angle,movie})=>{
        window.still(scene,time,angle)
        if(movie) return document.querySelector('canvas').toDataURL('image/jpeg',.98).split(',')[1]
      },{scene,time,angle:+args.angle,movie:!!args.duration})
      if(error) throw error
      return data
    }
    if(args.duration){
      const frames=Math.round(+args.fps * +args.duration)
      const file=args.out+'/'+(args.file||args.scene)+'.mp4'
      const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe',
        '-framerate',args.fps,'-vcodec','mjpeg','-i','-','-vcodec','libx264','-preset','fast',
        '-vf','scale='+Number(args.width)+':'+Number(args.height)+':flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-crf','15',
        '-metadata','title=Desk Critters · '+(args.scene==='companions'?'Stella & Molly':args.dog==='all'?'All pets':
          args.scene==='swat'?'A little space':roster.label(roster.selection(args.dog||'stella'))),
        '-metadata',args.dog==='cats'||roster.isCat(args.dog)&&!reel&&!['swat','together'].includes(args.scene)?'comment=Original 3D animation from Desk Critters':
          'comment=Adapted dog motion capture by Lei Han et al. https://doi.org/10.6084/m9.figshare.24968946.v1 CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ — retimed and retargeted.',
        '-movflags','+faststart',file],{stdio:['pipe','inherit','inherit']})
      const done=once(encoder,'exit')
      try {
        for(let i=0;i<frames;i++){
          const data=await draw(+args.from+i/+args.fps)
          if(!encoder.stdin.write(Buffer.from(data,'base64'))) await once(encoder.stdin,'drain')
          if(i%100===0) console.log(i+'/'+frames)
        }
      } finally { encoder.stdin.end() }
      if((await done)[0]!==0) throw Error('ffmpeg encoding failed')
      console.log(file)
    } else for(const time of args.times.split(',')){
      await draw(+time)
      const path=args.out+'/'+args.scene+'-'+time+'.png'
      await page.screenshot({path})
      console.log(path)
    }
    if(error) throw error
  } finally { await browser.close() }
}
await review()
