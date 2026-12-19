const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH});
 try{
 const p=await browser.newPage({viewport:{width:768,height:1024}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const url=process.env.FIXTURE_URL;
 await p.goto(url+'?test');
 await p.waitForFunction(()=>window.journey);
 const click=key=>p.locator('[data-rp="'+key+'"]').last().click({timeout:2500});
 const take=wrong=>p.evaluate(w=>journey.perform(w),wrong);
 const pedal=()=>p.evaluate(()=>journey.pedal());
 const current=()=>p.locator('dialog').getAttribute('data-screen');
 const shot=async label=>{
   console.log(label,await current(),await p.locator('.rp-header').innerText(),await p.locator('.rp-dock').allInnerTexts());
   for(const [width,height] of [[390,844],[844,390],[1024,768],[768,1024]]){
     await p.setViewportSize({width,height});await p.waitForTimeout(140);
     assert.ok(await p.evaluate(()=>document.querySelector('dialog').scrollWidth<=innerWidth+1));
     await p.screenshot({path:path.join(__dirname,label+'-'+width+'.png')});
   }
 };
 const status=async()=>console.log(await p.locator('.rp-progress').allInnerTexts());
 const totals=async expected=>assert.deepEqual(await p.evaluate(()=>journey.totals()),[expected,expected]);
 await p.evaluate(()=>{journey.advance(15000);journey.hide(true);journey.advance(60000);journey.hide(false);journey.advance(5000)});
 await totals(20000);
 await click('session');
 await p.evaluate(()=>journey.advance(30000));await totals(20000);
 await p.evaluate(()=>{journey.reset();journey.advance(10000);journey.hide(true);journey.advance(50000);journey.hide(false)});
 await pedal();await totals(11200);
 await p.evaluate(()=>journey.advance(25000));await totals(36200);
 await click('play');await p.evaluate(()=>journey.advance(100));await click('play');
 await p.evaluate(()=>{journey.advance(7000);journey.hide(true);journey.hide(false);journey.advance(3000)});await totals(36300);
 await click('map');await p.evaluate(()=>journey.advance(5000));await totals(41300);
 await click('session');await p.goto(url+'?test');await p.waitForFunction(()=>window.journey);
 console.log('Clock PASS');
 await shot('initial');
 await pedal();await shot('guided');await take(false);await shot('practice');
 await click('map');await shot('done');
 await click('checkLevel');await shot('check');
 await take(true);await shot('failed');await status();
 await pedal();await take(false);await shot('one');await status();
 await pedal();await take(false);await shot('two');await status();
 assert.match(await p.locator('.rp-progress').innerText(),/otro día/);
 assert.equal(await p.locator('[data-rp=advance]').count(),0);
 await click('previewLevel');assert.match(await p.locator('.rp-detail').innerText(),/NIVEL 2/i);
 await click('level:1');
 await click('session');
 await p.evaluate(()=>journey.reopen());await shot('day2');
 assert.doesNotMatch(await p.locator('.rp-progress').innerText(),/otro día/);
 await pedal();await take(false);await shot('confirmed');await status();
 assert.ok(await p.locator('[data-rp=advance]').count());
 await pedal();await shot('level2');
 const b=await p.evaluate(()=>journey.state());
 assert.equal(b.readingPath.level,2);
 assert.deepEqual(b.readingAttempts.map(a=>[a.eligible,a.passed]),[[false,false],[true,false],[true,true],[true,true],[true,true]]);
 await click('map');await shot('return');
 await click('resume');assert.equal(await current(),'play');
 assert.equal((await p.evaluate(()=>journey.state())).readingResume.seed,b.readingResume.seed);
 await click('map');await click('level:1');await shot('review');
 await click('advance');assert.equal((await p.evaluate(()=>journey.state())).readingPath.level,2);
 assert.deepEqual(errors,[]);
 console.log('PASS');
 }finally{await browser.close()}
})();
