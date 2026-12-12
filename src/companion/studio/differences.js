// Each suggestion is additive. Never treat a missing proposal as a deletion.
export function difference(blocks, targets, proposal) {
  const p=proposal;
  const target=blocks.find(b=>b.id===targets.get(p.target)?.id);
  if (!target) throw new Error('stale');
  if (p.type==='cue'||p.type==='note') {
    const current=target[p.type];
    const addition=p.text.trim();
    const same=('\n'+current.trim()+'\n').includes('\n'+addition+'\n');
    const result=[current,addition].filter(Boolean).join('\n');
    const tooLong=result.length>(p.type==='cue'?500:2000);
    return {current,addition,state:same?'unchanged':tooLong?'tooLong':'added'};
  }
  if (p.type==='link') {
    const current=blocks.find(b=>b.id===target.link);
    const addition=targets.get(p.to);
    const same=current?.id===addition.id && target.relation===p.relation;
    return {current,addition,relation:target.relation,state:same?'unchanged':current?'incompatible':'added'};
  }
  const current=blocks.filter(b=>b.kind===p.type && b.movement===target.movement &&
    (p.type!=='phrase'||b.parent===target.id) && b.start<=p.end && b.end>=p.start);
  const same=current.some(b=>b.start===p.start && b.end===p.end && b.name===p.name.trim());
  return {current,addition:p,state:same?'unchanged':p.type==='phrase'&&current.length?'incompatible':'added'};
}

export function differenceMarkup(change,p,t,esc) {
  const span=b=>esc(b.name)+' · '+(b.start===b.end?b.start:b.start+'–'+b.end);
  const link=(b,relation)=>b ? esc(t[relation])+' → '+t.movement+' '+b.movement+' · '+span(b) : '';
  let {current,addition,state}=change;
  if (p.type==='link') {
    current=link(current,change.relation);
    addition=link(addition,p.relation);
  } else if (Array.isArray(current)) {
    current=current.map(span).join('<br>');
    addition=span(addition);
  } else {
    current=esc(current);
    addition=esc(addition);
  }
  return `<span class="st-diff"><small>${t.current}</small>${current||t.noneHere}</span>
    <span class="st-diff st-diff-next"><small>${t[state]}</small>${state==='unchanged'?'':addition}</span>`;
}
