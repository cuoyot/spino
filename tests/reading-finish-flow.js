// Exercise the real session editor and notebook in a disposable browser profile.
// The same flow runs in the responsive review and the compiled-app regression.
export async function readingFinishFlow(doc, {check = true, next = 'repertoire', prompt = false} = {}) {
  const one = selector => doc.querySelector(selector);
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const expect = (ok, message) => { if (!ok) throw Error(message); };
  async function wait(selector) {
    for (let i=0; i<300; i++) {
      const el=one(selector);
      if (el && !el.disabled && el.getClientRects().length) return el;
      await delay(20);
    }
    throw Error('Missing ' + selector);
  }
  async function click(selector) {
    (await wait(selector)).click();
    await delay(0);
  }
  const action = key => click('[data-rp="'+key+'"]');
  const clock = () => one('.rp-timer .pdf-time').textContent;
  const score = () => one('.rp-sheet svg').getAttribute('aria-label');
  const running = value => wait('.rp-timer[data-running="'+value+'"]');
  const seconds = value => value.split(':').reduce((n,v)=>60*n+Number(v),0);
  const menu = async () => { if (one('#rp-nav').hidden) await action('map'); };
  await running(true);
  if (check) {
    await delay(1050);
    await action('timer');
    await running(false);
    const preparation=clock();
    expect(preparation!=='0:00','Missing preparation time');
    await delay(1050);
    expect(clock()===preparation,'Paused preparation accrued time');
    await action('timer');
  }
  await menu();
  await action('level:3');
  await action('prepare');
  await action('plus');
  await action('done');
  const original=score();
  await action('play');
  await wait('[data-rp=play].is-playing');
  await action('timer');
  await running(false);
  expect(!one('[data-rp=play].is-playing'),'Timer left the take running');
  const before=clock();
  await menu();
  await action('session');
  await wait('.cp-session-card [data-block-clock]');
  expect(one('.cp-session-card [data-block-clock]').textContent===before,'Session and reading disagree');
  if (next) {
    await click('[data-action=session-add-block]');
    const type=await wait('#session-add-form [name=type]');
    type.value=next;
    type.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));
    type.form.requestSubmit();
    await wait('.cp-session-block:nth-child(2)');
  }
  await click('[data-action=open-reader]');
  await wait('.rp-sheet svg');
  await running(true);
  expect(score()===original,'Different score after session return');
  if (!check) {
    if (prompt) await action('exit');
    return;
  }
  expect(one('.rp-exit').textContent==='Terminar','Unexpected Finish label');
  await action('exit');
  await running(false);
  const labels=[...doc.querySelectorAll('.rp-leave>button')].map(el=>el.textContent);
  const expected=next?'Volver a la sesión|Siguiente bloque: Repertorio':'Continuar más tarde|Terminar y valorar';
  expect(labels.join('|')===expected,labels.join('|'));
  expect(!one('.rp-leave [data-rp=stay]').textContent.trim(),'Extra action');
  if(next)expect(!one('.rp-leave [data-rp=later]'),'Unexpected defer action');
  else expect(!one('.rp-leave [data-rp=nextBlock],.rp-leave [data-rp=session]'),'Unexpected block navigation');
  const paused=clock();
  await delay(1100);
  expect(clock()===paused,'Confirmation accrued time');
  await action('stay');
  await running(true);
  expect(!one('.rp-leave') && score()===original,'Close lost the score');
  await delay(1100);
  expect(clock()!==paused,'Close failed to restart the clock');
  await action('timer');
  await action('exit');
  await action('stay');
  await running(false);
  await action('exit');
  if(next)await click('.rp-leave [data-rp=session]');
  else {
    await click('.rp-leave [data-rp=later]');
    await wait('.cp-page[data-view=home]');
    await click('[data-action=resume-session]');
  }
  await wait('.cp-session-card [data-session-state=paused]');
  await click('[data-action=open-reader]');
  await wait('.rp-sheet svg');
  await action('prepare');
  expect(Number(one('[data-tempo]').value)===64,'Lost the selected tempo');
  await action('done');
  await action('exit');
  const suspended=clock();
  if(!next){
    expect(score()===original,'Resuming lost the reading');
    await click('.rp-leave [data-rp=finish]');
    await wait('#finish-form');
    return {before, paused, suspended, labels};
  }
  await action('nextBlock');
  await wait('.cp-session-block:nth-child(2).is-current');
  expect(!one('.rp[open]') && !one('#finish-form'),'Next ended the practice');
  await click('.cp-session-block:first-child [data-action=session-select-block]');
  await wait('.rp-sheet svg');
  expect(score()===original && Math.abs(seconds(clock())-seconds(suspended))<=1,'Returning from repertoire lost the reading block');
  await action('exit');
  await click('.rp-leave [data-rp=session]');
  await click('.cp-session-block:first-child [data-session-options]');
  await click('.cp-session-block:first-child [data-action=session-block-down]');
  await wait('.cp-session-block:nth-child(2).is-current');
  await click('[data-action=open-reader]');
  await wait('.rp-sheet svg');
  await action('exit');
  expect(!one('.rp-leave [data-rp=nextBlock],.rp-leave [data-rp=later]'),'Unexpected last-block action');
  await click('.rp-leave [data-rp=finish]');
  await wait('#finish-form');
  return {before, paused, suspended, labels};
}
