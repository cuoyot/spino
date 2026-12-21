const $=selector=>document.querySelector(selector);
const form=$('form'), queue=$('.queue'), filter=$('select'), list=$('ol'), status=$('[role=status]'), more=$('.more');
let key='',before;

function signOut(){
  key='';
  list.replaceChildren();
  form.reset();
  queue.hidden=more.hidden=true;
  form.hidden=false;
  status.textContent='';
}
$('.sign-out').onclick=signOut;
window.addEventListener('pagehide',signOut);

async function request(path='',body){
  const auth=key;
  const response=await fetch('/api/journal/moderation'+path,{
    method:body?'POST':'GET',headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},
    body:body && JSON.stringify(body),signal:AbortSignal.timeout(12000),
  });
  const result=await response.json();
  if (key!==auth) throw Error('Signed out.');
  if(response.status===401){signOut();throw Error('Check the moderator key.');}
  if(response.status===409)throw Error('This comment changed. Refresh before trying again.');
  if(!response.ok)throw Error('Could not complete the request. Please try again.');
  return result;
}

function add(parent,tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}

function render(item){
  const row=add(list,'li','');
  const by=add(row,'div',item.alias || 'Anonymous');
  const link=add(by,'a',item.entry+' · '+item.language.toUpperCase());
  link.href=(item.language==='es'?'':'/'+item.language)+'/journal/'+item.entry+'/#comments';
  link.target='_blank';
  link.rel='noopener noreferrer';
  add(by,'time',new Date(item.submitted_at).toLocaleString());
  add(row,'p',item.message).dir='auto';
  const reply=add(add(row,'label','Reply as Miguel Coll (optional)'),'textarea','');
  reply.value=item.reply || '';
  reply.maxLength=1500;
  reply.rows=2;
  const buttons=add(row,'div','');
  const actions=[['publish',filter.value==='published'?'Save reply':'Publish']];
  if(filter.value!=='hidden')actions.push(['hide',filter.value==='pending'?'Reject':'Hide']);
  actions.push(['delete','Delete']);
  for(const [action,label] of actions){
    const button=add(buttons,'button',label);
    if(action==='publish')button.className='send';
    button.onclick=async()=>{
      if(action==='delete' && !confirm('Permanently delete this comment and its reply?'))return;
      lock(true);
      try {
        await request('',{action,id:item.id,revision:item.revision,reply:reply.value.trim()});
        if(action==='publish' && filter.value==='published')item.revision++;
        else row.remove();
        status.textContent=action==='publish'?'Published.':action==='hide'?'Hidden.':'Deleted.';
      } catch(error){status.textContent=error.message;}
      finally {lock(false);}
    };
  }
}

function lock(value){
  for(const field of document.querySelectorAll('button,textarea,select,input'))field.disabled=value;
}

async function load(append=false){
  lock(true);
  try{
    const page=await request('?status='+filter.value+(append?'&before='+before:''));
    if(!append)list.replaceChildren();
    form.hidden=true;
    queue.hidden=false;
    page.items.forEach(render);
    status.textContent=list.children.length?'':'No comments in this queue.';
    before=page.before;
    more.hidden=!before;
  }catch(error){status.textContent=error.message;}
  finally{lock(false);}
}

form.onsubmit=event=>{
  event.preventDefault();
  key=form.querySelector('input').value.trim();
  form.reset();
  load();
};
filter.onchange=()=>{list.replaceChildren();more.hidden=true;load();};
$('.refresh').onclick=()=>load();
more.onclick=()=>load(true);
