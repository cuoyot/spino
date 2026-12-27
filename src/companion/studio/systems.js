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
    // A long beam can create one extra peak between staff lines. Still require
    // five actual lines at uniform spacing, preferring consecutive peaks.
    let matched = false;
    for (const span of [4,5]) {
      const top=lines[i], bottom=lines[i+span], d=(bottom-top)/4;
      if (!(d>=4 && d<w*.03)) continue;
      const inner=lines.slice(i+1,i+span);
      if (![1,2,3].every(k=>inner.some(y=>Math.abs(y-top-k*d)<=Math.max(1.6,d*.13)))) continue;
      staves.push({top,bottom,d});
      i+=span+1;
      matched = true;
      break;
    }
    if (!matched) i++;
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

// Count an opening pickup as bar zero only when multiple printed system
// numbers agree. A lone page number or fingering must not shift the score.
export function startsWithPickup(rows,labels) {
  let matches=0;
  for (const row of rows.slice(1)) {
    const near=labels.filter(l=>Math.abs(l.x-row.cuts[0])<.035 &&
      l.y>=row.top && l.y<row.top+(row.bottom-row.top)*.42);
    if (near.some(l=>l.number===row.start)) return false;
    if (near.some(l=>l.number===row.start-1)) matches++;
  }
  return matches>=2;
}

async function printedNumbers(page,viewport) {
  const {items}=await page.getTextContent();
  return items.flatMap(item=>{
    if (!/^\d{1,4}$/.test(item.str?.trim())) return [];
    const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]);
    return [{number:Number(item.str),x:x/viewport.width,y:y/viewport.height}];
  });
}

export async function locateBars(base64,sha256,active,onFailure = () => {}) {
  const {loadPDF}=await import('../pdf-document.js');
  const task=loadPDF(base64);
  try {
    const doc=await task.promise, systems=[];
    if (doc.numPages>16) { onFailure(null); return; }
    let start=1;
    for(let i=1;i<=doc.numPages;i++) {
      if (!active()) return;
      const page=await doc.getPage(i);
      const size=page.getViewport({scale:1});
      const canvas=document.createElement('canvas');
      try {
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        let found;
        // A second pixel grid can recover fine lines lost to antialiasing.
        // Never skip an unreadable page: that would renumber all later bars.
        for (const factor of [1,1.25]) {
          if (!active()) return;
          const viewport=page.getViewport({scale:factor*Math.min(1900/size.width,2640/size.height)});
          canvas.width=Math.ceil(viewport.width);
          canvas.height=Math.ceil(viewport.height);
          await page.render({canvasContext:ctx,viewport}).promise;
          if (!active()) return;
          found=findSystems(ctx.getImageData(0,0,canvas.width,canvas.height),i,start);
          if (found.length) break;
        }
        if (!found.length) { onFailure(i); return; }
        if (i===1 && found.length>=3) {
          const labels=await printedNumbers(page,size).catch(()=>[]);
          if (startsWithPickup(found,labels)) for (const row of found) row.start--;
        }
        systems.push(...found);
        start=found.at(-1).start+found.at(-1).cuts.length-1;
      } finally {
        canvas.width=canvas.height=0;
        page.cleanup();
      }
    }
    return {sha256,systems};
  } finally { await task.destroy(); }
}
