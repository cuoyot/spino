// Estimate bar boundaries on a clean, paired piano staff. This does not read notes or infer form.
function clusters(indices,gap) {
  const groups=[];
  for (const x of indices) {
    if (!groups.length || x-groups.at(-1).at(-1)>gap) groups.push([]);
    groups.at(-1).push(x);
  }
  return groups;
}
export function findSystems({width:w,height:h,data},page,start) {
  const dark=new Uint8Array(w*h), peaks=[], density=new Float32Array(h);
  for (let y=0;y<h;y++) {
    let count=0;
    for (let x=0;x<w;x++) {
      const i=y*w+x;
      if (data[i*4]+data[i*4+1]+data[i*4+2]<480) { dark[i]=1; count++; }
    }
    density[y]=count/w;
    if (count>w*.53) peaks.push(y);
  }
  const lines=clusters(peaks,1).map(group=>group.reduce((a,b)=>density[a]>density[b]?a:b));
  const staves=[];
  for (let i=0;i+4<lines.length;) {
    const d=(lines[i+4]-lines[i])/4;
    if (d>=4 && d<w*.03 && lines.slice(i,i+5).every((v,k)=>Math.abs(v-lines[i]-k*d)<=Math.max(1.6,d*.13))) {
      staves.push({top:lines[i],bottom:lines[i+4],d});
      i+=5;
    } else i++;
  }
  if (!staves.length || staves.length%2) return [];
  const systems=[];
  for (let k=0;k<staves.length;k+=2) {
    const a=staves[k],b=staves[k+1],d=a.d;
    if (b.top-a.bottom>14*d || b.top-a.bottom<2*d || Math.abs(d-b.d)>d*.25) return [];
    const columns=[];
    for (let x=0;x<w;x++) {
      let ink=0,gap=0;
      for (let y=a.top;y<=b.bottom;y++) {
        if (!dark[y*w+x]) continue;
        ink++;
        if (y>a.bottom && y<b.top) gap++;
      }
      if (ink>.86*(b.bottom-a.top) && gap>.9*(b.top-a.bottom-1)) columns.push(x);
    }
    const bars=clusters(columns,d*1.6).map(group=>Math.round((group[0]+group.at(-1))/2));
    if (bars.length<2 || bars.length>25 || bars[0]>.25*w || bars.at(-1)<.75*w ||
        bars.some((x,i)=>i && x-bars[i-1]<d*4)) return [];
    bars[0]=Math.max(0,bars[0]-d*2.2);
    bars[bars.length-1]=Math.min(w,bars.at(-1)+d*.8);
    const top=Math.max(0,a.top-8*d,k?(staves[k-1].bottom+a.top)/2-d:0);
    const bottom=Math.min(h,b.bottom+5*d,k+2<staves.length?(b.bottom+staves[k+2].top)/2:h);
    systems.push({movement:1,page,start,top:top/h,bottom:bottom/h,cuts:bars.map(x=>x/w)});
    start+=bars.length-1;
  }
  return systems;
}

export async function locateBars(base64,sha256,active) {
  const {loadPDF}=await import('../pdf-document.js');
  const task=loadPDF(base64);
  try {
    const doc=await task.promise, systems=[];
    if (doc.numPages>16) return;
    let start=1;
    for(let i=1;i<=doc.numPages;i++) {
      if (!active()) return;
      const page=await doc.getPage(i);
      const size=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:Math.min(1900/size.width,2640/size.height)});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);
      canvas.height=Math.ceil(viewport.height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      await page.render({canvasContext:ctx,viewport}).promise;
      const found=findSystems(ctx.getImageData(0,0,canvas.width,canvas.height),i,start);
      canvas.width=canvas.height=0;
      if (!found.length) return;
      systems.push(...found);
      start=found.at(-1).start+found.at(-1).cuts.length-1;
      page.cleanup();
    }
    return {sha256,systems};
  } finally { await task.destroy(); }
}
