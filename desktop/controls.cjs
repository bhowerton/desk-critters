const {BrowserWindow,ipcMain,screen,nativeTheme}=require('electron')
const {join}=require('node:path')

// Only create a renderer while the user is changing settings or picking a trick.
function createControls({smoke,state,changeSetting,perform,onClose}){
  let panel,page,loaded=false
  function sync(select){
    if(loaded)panel.webContents.send('state',state(),select)
  }

  async function open(select){
    page=select
    if(panel){
      sync(page)
      if(!smoke)panel.focus()
      return panel
    }
    const welcomeWidth=Math.min(1010,screen.getPrimaryDisplay().workArea.width-32)
    const current=panel=new BrowserWindow({
      title:'Desk Critters',width:select==='welcome'?welcomeWidth:414,height:370,useContentSize:true,show:false,
      resizable:false,minimizable:false,maximizable:false,fullscreenable:false,
      autoHideMenuBar:true,alwaysOnTop:true,
      backgroundColor:nativeTheme.shouldUseDarkColors?'#242426':'#f5f5f7',
      webPreferences:{preload:join(__dirname,'controls-preload.cjs'),
        sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false,
        backgroundThrottling:!smoke}
    })
    current.setMenu(null)
    current.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    current.webContents.on('will-navigate',event=>event.preventDefault())
    current.once('closed',()=>{panel=null;loaded=false;onClose()})
    await current.loadFile(join(__dirname,'controls.html'))
    if(current!==panel)return
    loaded=true
    sync(page)
    return current
  }

  ipcMain.on('fit-panel',(event,height)=>{
    if(event.sender!==panel?.webContents||!Number.isFinite(height))return
    const {y,height:available}=screen.getDisplayMatching(panel.getBounds()).workArea
    const [w,h]=panel.getContentSize()
    const target=Math.max(200,Math.min(Math.ceil(height),available-64))
    if(h!==target)panel.setContentSize(w,target)
    if(!panel.isVisible())panel.center()
    else {
      const rect=panel.getBounds()
      if(rect.y+rect.height>y+available)
        panel.setPosition(rect.x,Math.max(y,y+available-rect.height))
    }
    if(!smoke&&!panel.isVisible())panel.show()
  })
  ipcMain.on('change-setting',(event,key,value)=>{
    if(event.sender===panel?.webContents)changeSetting(key,value)
  })
  ipcMain.on('perform',(event,action)=>{
    if(event.sender===panel?.webContents)perform(action)
  })
  return {open,sync,close:()=>panel?.close(),get isOpen(){return !!panel}}
}
module.exports={createControls}
