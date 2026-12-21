const root = document.querySelector('#comments');
const form = root.querySelector('form');
const status = root.querySelector('.comment-status');
const submission = root.querySelector('.submission');
const more = root.querySelector('.more'), retry = root.querySelector('.retry');
const thread = root.querySelector('.thread');
const lang = document.documentElement.lang;
const t = root.dataset;
const endpoint = '/api/journal/comments/' + t.entry;
const date = new Intl.DateTimeFormat(lang,{dateStyle:'medium'});
let siteKey, before, widget;

function append(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}

function render(comment) {
  const row=append(thread,'li','');
  const by=append(row,'div',comment.alias || t.anonymous);
  const stamp=new Date(comment.submitted_at);
  append(by,'time',date.format(stamp)).dateTime=stamp.toISOString();
  append(row,'p',comment.message).dir='auto';
  if (comment.reply) {
    const reply=append(row,'blockquote','');
    append(reply,'div','Miguel Coll · '+t.author);
    append(reply,'p',comment.reply).dir='auto';
  }
}

async function load() {
  more.hidden=retry.hidden=true;
  status.textContent='';
  try {
    const response=await fetch(endpoint+(before?'?before='+before:''),{signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error();
    const data=await response.json();
    siteKey=data.siteKey;
    form.hidden=!siteKey;
    for (const comment of data.items) render(comment);
    before=data.before;
    more.hidden=!before;
    if (!thread.children.length) status.textContent=siteKey?t.empty:t.unavailable;
  } catch {
    retry.hidden=false;
    status.textContent=t.unavailable;
  }
}
more.onclick=retry.onclick=load;
load();

// Contact Turnstile only when the reader submits, never on a normal page view.
async function proof() {
  if (!window.turnstile) {
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      const failed=()=>{clearTimeout(timer);script.remove();reject(Error('Verification unavailable'));};
      const timer=setTimeout(failed,12000);
      script.onload=()=>{clearTimeout(timer);resolve();};
      script.onerror=failed;
      document.head.append(script);
    });
  }
  let deadline;
  return new Promise((resolve,reject)=>{
    deadline=setTimeout(reject,120000);
    widget=window.turnstile.render(root.querySelector('.verification'),{
      sitekey:siteKey, action:'journal_comment', theme:'auto', size:'flexible', appearance:'interaction-only',
      callback:resolve,'error-callback':reject,'expired-callback':reject,'timeout-callback':reject,
    });
  }).finally(()=>clearTimeout(deadline));
}

form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  if (button.disabled || !siteKey) return;
  const message=form.elements.message.value.trim();
  if (!message) return form.elements.message.focus();
  const alias=form.elements.alias.value.trim();
  button.disabled=true;
  form.elements.message.readOnly=form.elements.alias.readOnly=true;
  submission.textContent=t.verifying;
  try {
    const token=await proof();
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({alias,message,language:lang,token}),signal:AbortSignal.timeout(15000)});
    if (response.status!==202) throw Error();
    form.reset();
    submission.textContent=t.thanks;
    status.textContent='';
  } catch {
    submission.textContent=t.error;
  } finally {
    if (widget!=null) window.turnstile.remove(widget);
    widget=null;
    button.disabled=false;
    form.elements.message.readOnly=form.elements.alias.readOnly=false;
  }
};
