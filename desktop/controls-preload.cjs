const {contextBridge,ipcRenderer}=require('electron')

contextBridge.exposeInMainWorld('controls',{
  onState:callback=>ipcRenderer.on('state',(_,state,page)=>callback(state,page)),
  fit:height=>ipcRenderer.send('fit-panel',height),
  change:(key,value)=>ipcRenderer.send('change-setting',key,value),
  perform:action=>ipcRenderer.send('perform',action)
})
