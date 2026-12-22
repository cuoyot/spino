const esc = v=>String(v??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));

// The two readers share the same icons, sizes, grouping and accessible labels.
export function engravingControls(t, settings, attribute='data-rp') {
  const visual=(action,label,selected,svg)=>`<button type="button" ${attribute}="${action}"
    aria-pressed="${selected}" aria-label="${esc(label)}" title="${esc(label)}">${svg}</button>`;
  const note=height=>`<svg width="${height/2}" height="${height}" viewBox="0 0 16 32" aria-hidden="true">
    <path d="M14 1v24" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="8" cy="26.4" rx="7.4" ry="4.9" transform="rotate(-20 8 26.4)" fill="currentColor"/></svg>`;
  const measure=width=>`<svg width="${width}" height="22" viewBox="0 0 ${width} 22" fill="none" stroke="currentColor" aria-hidden="true">
    <path opacity=".46" d="M1 3h${width-2}M1 7h${width-2}M1 11h${width-2}M1 15h${width-2}M1 19h${width-2}"/>
    <path stroke-width="2" d="M1 2v18M${width-1} 2v18"/>
    <g fill="currentColor" stroke="none">
      <ellipse cx="${width*.28}" cy="13" rx="2.7" ry="2"/><ellipse cx="${width*.7}" cy="11" rx="2.7" ry="2"/>
    </g>
    <path stroke-width="1.25" d="M${width*.28+2} 13V4M${width*.7+2} 11V2"/></svg>`;
  return `<div class="rp-engraving">
    <div class="rp-size" role="group" aria-label="${esc(t.size)}">
      ${[10,12,14].map((n,i)=>visual('size:'+n,[t.standard,t.comfortable,t.large][i],n===settings.size,note(18+i*7))).join('')}
    </div>
    <div class="rp-spacing" role="group" aria-label="${esc(t.spacing)}">
      ${visual('wide:0',t.standard,!settings.wide,measure(25))}
      ${visual('wide:1',t.wide,settings.wide,measure(42))}
    </div>
  </div>`;
}
