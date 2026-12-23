const {execFile,spawn}=require('node:child_process')
const {constants}=require('node:fs')
const {access,lstat,mkdir,mkdtemp,realpath,rm,rmdir}=require('node:fs/promises')
const {dirname,join,resolve}=require('node:path')
const {promisify}=require('node:util')
const {setTimeout:delay}=require('node:timers/promises')
const {versionParts,newer}=require('./update-feed.cjs')
const run=promisify(execFile)
const name='Desk Critters.app'

function installed(path,home){
  return ['/Applications',join(home,'Applications')].some(folder=>path.startsWith(folder+'/'))
}

// Prefer an existing, verified installation over creating another copy.
// A conflicting or unreadable bundle is never a replacement candidate.
function destination(version,copies){
  const known=copies.filter(copy=>copy.version)
  const latest=known.reduce((best,copy)=>!best||newer(copy.version,best.version)?copy:best,null)
  if(latest&&!newer(version,latest.version))return {...latest,action:'open'}
  const target=known.find(copy=>copy.writable)||copies.find(copy=>copy.writable&&!copy.occupied)
  return target&&{...target,action:target.version?'replace':'install'}
}

function createMacInstall({app,dialog,shell}){
  const home=app.getPath('home')
  const system=join('/Applications',name),personal=join(home,'Applications',name)
  const version=app.getVersion()
  const helper=join(process.resourcesPath,'critter-install')
  const command=async (...args)=>(await run(helper,args,{timeout:30000})).stdout.trim()
  let path=resolve(process.execPath,'../../..')
  let busy=false,enabled=false

  async function verified(file){
    try{
      const value=await command('version',file)
      versionParts(value)
      return value
    }catch{return null}
  }

  async function inspect(file){
    const folder=dirname(file)
    let writable=false
    try{
      if(await realpath(folder)===folder){
        await access(folder,constants.W_OK|constants.X_OK)
        writable=true
      }
    }catch(error){
      if(error.code==='ENOENT'&&file===personal)writable=true
    }
    try{
      await lstat(file)
      return {path:file,occupied:true,writable,version:await verified(file)}
    }catch(error){
      return {path:file,occupied:error.code!=='ENOENT',writable}
    }
  }

  async function running(){
    // The old app can hold Electron's lock before Launch Services lists it.
    for(let tries=0;tries<11;tries++){
      const others=JSON.parse(await command('running'))
      if(others.length>1)throw Error('Cannot identify the active copy')
      if(others.length){
        const other=others[0]
        const value=await verified(other.path)
        return value?{...other,version:value}:null
      }
      await delay(400)
    }
    throw Error('The active copy is still starting')
  }

  function login(){
    try{return app.getLoginItemSettings()}catch{return {}}
  }
  function status(){
    if(!enabled)return
    const ready=installed(path,home)
    const {openAtLogin,status}=ready?login():{}
    return {path,installed:ready,busy,login:!!openAtLogin,approval:status==='requires-approval'}
  }
  function setLogin(value){
    if(!enabled||typeof value!=='boolean'||!installed(path,home))return
    try{
      app.setLoginItemSettings({openAtLogin:value})
      const state=login()
      if(state.openAtLogin===value||state.status==='requires-approval')return
    }catch{}
    dialog.showMessageBox({type:'warning',message:'Check Login Items in System Settings',
      detail:'macOS couldn’t change this setting. Open System Settings → General → Login Items to review Desk Critters.'})
  }

  async function place(target,other){
    const folder=dirname(target.path)
    if(target.path===personal)await mkdir(folder,{recursive:true,mode:0o755})
    if(await realpath(folder)!==folder)throw Error('Unexpected Applications folder')
    const stage=await mkdtemp(join(folder,'.desk-critters-'))
    const copy=join(stage,name)
    let cleanup=true
    try{
      await run('/usr/bin/ditto',[path,copy])
      if(other)await command('quit',String(other.pid),other.path)
      // Recheck both signatures and versions at the point of replacement.
      // If the helper is interrupted after the swap, keep the previous app.
      cleanup=!target.version
      await command('commit',copy,target.path,version,target.version||'')
      if(target.version)await shell.trashItem(copy).catch(()=>shell.showItemInFolder(copy))
    }catch(error){
      if(!cleanup)cleanup=await verified(copy)===version
      throw error
    }finally{
      if(cleanup)await rm(copy,{recursive:true,force:true}).catch(()=>{})
      await rmdir(stage).catch(()=>{})
    }
  }

  async function handoff(target,move){
    // Older versions have no install helper. Use this signed helper for
    // those handoffs, otherwise launch from the installed copy for ejection.
    const tool=join(target,'Contents','Resources','critter-install')
    const executable=await access(tool,constants.X_OK).then(()=>tool,()=>helper)
    const child=spawn(executable,['reopen',String(process.pid),target,path,move?'1':'0'],
      {detached:true,stdio:'ignore',cwd:'/'})
    await new Promise((done,fail)=>{child.once('spawn',done);child.once('error',fail)})
    child.unref()
    app.quit()
  }

  const ask=async (message,detail,button,cancel='Not Now')=>
    (await dialog.showMessageBox({type:'question',message,detail,
      buttons:[button,cancel],defaultId:0,cancelId:1,noLink:true})).response===0
  async function offer(primary=true){
    if(!enabled||busy)return false
    busy=true
    try{
      const other=primary?null:await running()
      if(!primary&&!other)return false
      const here=installed(path,home)
      const target=here?{action:'here',path,version}:
        destination(version,await Promise.all([inspect(system),inspect(personal)]))
      if(!target){
        await dialog.showMessageBox({type:'warning',message:'Choose an Applications folder in Finder',
          detail:'Desk Critters couldn’t find a safe place to install. Check for another app with the same name or ask your Mac administrator for help.'})
        shell.showItemInFolder(path)
        return false
      }
      const copying=target.action==='install'||target.action==='replace'
      const next=copying?version:target.version
      if(other&&(!copying&&other.path===target.path||newer(other.version,next)))return false
      const move=copying&&['Downloads','Desktop'].some(dir=>dirname(path)===join(home,dir))
      const action=target.action==='replace'?'Replace':move?'Move':'Install'
      const folder=target.path===personal?'your personal Applications folder':'Applications'
      if(copying||other){
        const heading=target.action==='replace'?'Replace Desk Critters '+target.version+' with '+version+'?':
          copying?action+' Desk Critters '+(move?'to ':'in ')+folder+'?':'Switch to the installed Desk Critters?'
        const detail=[
          other?'Desk Critters '+other.version+' is running. It will quit before the installed copy opens.':'',
          'Version '+next+' will open from '+folder+'. Your pets and settings will stay the same.',
          copying?'You can then install updates and choose to open at login.':'',
          move?'The original app will go to the Trash after the new copy opens.':''
        ].filter(Boolean).join(' ')
        if(!await ask(heading,detail,other?(copying?'Quit and Install':'Quit and Open'):action==='Move'?'Move to Applications':action,
          other?'Cancel':'Not Now'))return false
      }
      if(copying)await place(target,other)
      else if(other)await command('quit',String(other.pid),other.path)
      await handoff(target.path,move)
      return true
    }catch{
      await dialog.showMessageBox({type:'warning',message:'Couldn’t switch to Applications',
        detail:'Quit any other copy from the paw menu. In Finder, drag Desk Critters into Applications, then open it there. Your settings are safe.'})
      return false
    }finally{busy=false}
  }

  async function start(primary){
    path=await realpath(path)
    enabled=await verified(path)===version
    if(!enabled||primary&&(installed(path,home)||process.argv.includes('--after-install')))return primary
    const switching=await offer(primary)
    return primary&&!switching
  }
  return {start,offer,status,setLogin,get needsInstall(){return enabled&&!installed(path,home)},
    show(){if(enabled)shell.showItemInFolder(path)}}
}

module.exports={createMacInstall,installed,destination}
