import {Capacitor,registerPlugin} from '@capacitor/core';

const cameraPlugin=registerPlugin('MediaCamera');
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// A trim gets a different take ID, and a prepared file has its own identity.
export function nativeVideoToken(record,format='original') {
  if(record.kind!=='video'||record.blob?.type!=='video/mp4')return undefined;
  const token=format==='original'?(record.mediaTakeId||record.id):(record.nativeVideoToken||record.fileId);
  return uuid.test(token)?token:undefined;
}
export const hasNativeCamera=()=>Capacitor.getPlatform()==='android'&&Capacitor.isPluginAvailable('MediaCamera');

export async function readNativeVideo(file) {
  const response=await fetch(Capacitor.convertFileSrc(file.path));
  if(!response.ok)throw Error('Could not read the recorded video.');
  const bytes=await response.blob();
  if(!bytes.size||bytes.size!==file.bytes)throw Error('The recorded video is incomplete.');
  return new Blob([bytes],{type:'video/mp4'});
}

export function createNativeCamera({onFinalized,onLevel,onError}) {
  let listeners,target=null,scheduled=0,grid=false,lastLayout='';
  function updateLayout() {
    scheduled=0;
    const rect=target?.getBoundingClientRect();
    const modal=target?.closest('dialog');
    const onTop=!modal||[...document.querySelectorAll('dialog[open]')].at(-1)===modal;
    const visible=onTop&&!document.hidden&&rect?.width>1&&rect.height>1
      && rect.top>=-1&&rect.bottom<=innerHeight+1;
    let layout={width:0,height:0};
    if(visible){
      const controls=[];
      for(const element of target.querySelectorAll('[data-camera-overlay]')){
        const box=element.getBoundingClientRect();
        if(box.width&&box.height)controls.push([box.left-rect.left,box.top-rect.top,box.width,box.height,element.dataset.cameraOverlay==='panel']);
      }
      layout={left:rect.left,top:rect.top,width:rect.width,height:rect.height,viewport:innerWidth,grid,controls};
    }
    const current=JSON.stringify(layout);
    if(current!==lastLayout){lastLayout=current;void cameraPlugin.layout(layout).catch(()=>{});}
    if(target)scheduled=requestAnimationFrame(updateLayout);
  }
  return {
    async open() {
      listeners??=Promise.all([
        cameraPlugin.addListener('finalized',onFinalized),
        cameraPlugin.addListener('level',onLevel),
        cameraPlugin.addListener('cameraError',onError)
      ]).catch(error=>{listeners=null;throw error;});
      await listeners;
      lastLayout='';
      return cameraPlugin.open();
    },
    place(element,showGrid) {
      target=element;
      grid=showGrid;
      if(scheduled)cancelAnimationFrame(scheduled);
      updateLayout();
    },
    flip:()=>cameraPlugin.flip(),
    zoom:ratio=>cameraPlugin.zoom({ratio}),
    exposure:index=>cameraPlugin.exposure({index}),
    start:take=>cameraPlugin.start(take),
    pause:paused=>cameraPlugin.pause({paused}),
    stop:()=>cameraPlugin.stop(),
    close() {
      target=null;
      if(scheduled)cancelAnimationFrame(scheduled);
      scheduled=0;
      lastLayout='';
      return cameraPlugin.close();
    }
  };
}
