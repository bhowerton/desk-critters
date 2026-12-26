const {contextBridge,ipcRenderer}=require('electron')

contextBridge.exposeInMainWorld('desktop',{
  onCommand:fn=>ipcRenderer.on('command',(_,message)=>fn(message)),
  onMove:fn=>ipcRenderer.on('move',(_,x,y,moved,id)=>fn(x,y,moved,id)),
  edge:kind=>ipcRenderer.send('edge',kind),
  position:(id,lift)=>ipcRenderer.send('position',id,lift),
  report:view=>ipcRenderer.send('dog-status',view),
  drag:grip=>ipcRenderer.send('drag',grip),
  overDog:(hit,pressed)=>ipcRenderer.send('target',!!hit,!!pressed),
  contextMenu:()=>ipcRenderer.send('menu'),
  walkReply:choice=>ipcRenderer.send('walk-reply',choice),
  touched:zone=>ipcRenderer.send('touched',zone),
  tookBreak:()=>ipcRenderer.send('took-break'),
  ready:()=>ipcRenderer.send('ready'),
  failed:message=>ipcRenderer.send('failed',String(message).slice(0,260))
})
