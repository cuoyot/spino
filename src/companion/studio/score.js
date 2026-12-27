import {digest} from '../library.js';
import {scoreRows} from './map.js';

const label = r => r.start === r.end ? String(r.start) : r.start + '–' + r.end;
const decode = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
// Endings on separate systems can share the boundary bar. Check for gaps
// directly so the overlap cannot mask a missing bar elsewhere in the block.
const complete = (rows,b) => rows[0]?.start === b.start && rows.at(-1).end === b.end &&
  rows.every((row,i) => !i || row.start <= rows[i-1].end+1);

// Render only the selected rectangle. The original PDF and its annotations are never changed.
export function studyScore({store,assetId,dialog,showDialog}, t) {
  let asset, serial = 0;
  async function localAsset(hash) {
    if (!assetId) throw new Error(t.unavailable);
    const file = await store.asset(assetId);
    if (!file?.base64 || (file.type !== 'application/pdf' && file.format !== 'pdf')) throw new Error(t.unavailable);
    if (asset?.base64 !== file.base64) asset = {base64:file.base64,hash:await digest(decode(file.base64))};
    if (hash && asset.hash !== hash) throw new Error(t.unavailable);
    return asset;
  }
  async function render(score, rows, visible = () => true) {
    const source = await localAsset(score.sha256);
    const {loadPDF} = await import('../pdf-document.js');
    const task = loadPDF(source.base64);
    try {
      const pdf = await task.promise;
      for (const {row,canvas} of rows) {
        if (!visible()) return;
        const page = await pdf.getPage(row.page);
        const size = page.getViewport({scale:1});
        const viewport = page.getViewport({scale:Math.min(1900/size.width,3000/size.height)});
        const left = row.cuts[0]*viewport.width, top = row.top*viewport.height;
        canvas.width = Math.max(1,Math.round(row.cuts.at(-1)*viewport.width-left));
        canvas.height = Math.max(1,Math.round(row.bottom*viewport.height-top));
        await page.render({canvasContext:canvas.getContext('2d'),viewport,transform:[1,0,0,1,-left,-top]}).promise;
        canvas.hidden = false;
      }
    } finally { await task.destroy(); }
  }
  function markup(map,b,large=false) {
    if (!map.score) return '';
    const rows = scoreRows(map.score,b);
    const missing = !complete(rows,b);
    return `<div class="st-score" data-block="${b.id}">
      ${!large && rows.length ? `<button type="button" class="quiet" data-expand>${t.expand}</button>` : ''}
      ${rows.map((r,i)=>`<figure data-system="${i}">
        <figcaption>${t.bars} ${label(r)} · ${t.page} ${r.page}</figcaption>
        <div class="st-paper" style="max-width:${Math.min(100,(r.cuts.at(-1)-r.cuts[0])*180)}%">
          <div class="st-numbers">${r.numbers.map((number,j)=>`<span style="width:${100*(r.cuts[j+1]-r.cuts[j])/(r.cuts.at(-1)-r.cuts[0])}%">${number}</span>`).join('')}</div>
          <canvas hidden aria-label="${t.bars} ${label(r)}"></canvas>
        </div></figure>`).join('')}
      ${missing ? `<p class="muted">${t.unmapped}</p>` : ''}</div>`;
  }
  async function paint(root,map) {
    const id = ++serial;
    const queue = [];
    for (const holder of root.querySelectorAll('.st-score')) {
      const b = map.blocks.find(block=>block.id===holder.dataset.block);
      const rows = scoreRows(map.score,b);
      const expand = holder.querySelector('[data-expand]');
      if (expand) expand.onclick = () => {
        showDialog(b.name+' · '+t.bars+' '+label(b),`<div class="st-zoom">${markup(map,b,true)}</div>`);
        const target = dialog.querySelector('.st-zoom');
        const copies = [...target.querySelectorAll('canvas')].map((canvas,i)=>({row:rows[i],canvas}));
        render(map.score,copies,()=>target.isConnected && dialog.open).catch(()=>{target.textContent=t.unavailable;});
      };
      holder.querySelectorAll('canvas').forEach((canvas,i)=>queue.push({row:rows[i],canvas}));
    }
    if (!queue.length) return;
    try { await render(map.score,queue,()=>root.isConnected && serial===id); }
    catch {
      if (id===serial) root.querySelectorAll('.st-score').forEach(el=>{el.textContent=t.unavailable;});
    }
  }
  async function excerpt(score,b) {
    const rows = scoreRows(score,b);
    if (rows.length>32 || !complete(rows,b)) throw new Error(t.unmapped);
    const figures = rows.map(row=>({row,canvas:document.createElement('canvas')}));
    const {PDFDocument} = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    await render(score,figures);
    let page,y=0;
    for (const {row,canvas} of figures) {
      const image = await pdf.embedPng(canvas.toDataURL('image/png'));
      const scale = Math.min(540/image.width,730/image.height,0.44);
      const width=image.width*scale,height=image.height*scale;
      if (y<height+62) { page=pdf.addPage([600,840]); y=810; }
      page.drawText('m. '+label(row).replace('–','-')+'    |    p. '+row.page,{x:30,y:y-12,size:12});
      page.drawImage(image,{x:30,y:y-22-height,width,height});
      y-=height+40;
    }
    return new Blob([await pdf.save()],{type:'application/pdf'});
  }
  return {markup,paint,excerpt,localAsset};
}
