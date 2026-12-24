// No account, device, email, IP address or Turnstile token is stored.
const pageSize = 20;
const json = (body,status=200) => Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex',
}});
const failure = status => json({error:status},status);

async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json' ||
      Number(request.headers.get('content-length')) > 16384 || !request.body) return null;
  const reader = request.body.getReader();
  const data = new Uint8Array(16384);
  let length = 0;
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    if (length + value.length > data.length) { void reader.cancel(); return null; }
    data.set(value,length);
    length += value.length;
  }
  try {
    const item = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,length)));
    return item && typeof item === 'object' && !Array.isArray(item) ? item : null;
  } catch { return null; }
}

const valid = (value,max) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value);

async function verify(token,secret,hostname) {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST', body:new URLSearchParams({response:token,secret}), signal:AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error('Verification unavailable');
  const result = await response.json();
  return result.success === true && result.hostname === hostname && result.action === 'journal_comment';
}

async function admin(request,env,url,equal) {
  const key = env.JOURNAL_ADMIN_TOKEN;
  const auth = request.headers.get('authorization') || '';
  if (!key || key.length < 32 || auth.length !== key.length+7) return failure(401);
  const bytes = text => new TextEncoder().encode(text);
  const expected = bytes('Bearer '+key), received = bytes(auth);
  if (expected.length !== received.length || !equal(expected,received)) return failure(401);
  const db = env.JOURNAL_DB;
  if (request.method === 'GET') {
    const status = url.searchParams.get('status') || 'pending';
    if (!['pending','published','hidden'].includes(status)) return failure(400);
    return list(db,url,status);
  }
  const input = await readJson(request);
  if (!input || !Number.isSafeInteger(input.id) || !Number.isSafeInteger(input.revision)) return failure(400);
  const {id,revision,action,reply} = input;
  let query;
  if (action === 'delete') {
    query = db.prepare('DELETE FROM journal_comments WHERE id=? AND revision=?').bind(id,revision);
  } else if (action === 'hide') {
    query = db.prepare("UPDATE journal_comments SET status='hidden',revision=revision+1 WHERE id=? AND revision=?").bind(id,revision);
  } else if (action === 'publish' && (reply === '' || valid(reply,1500))) {
    query = db.prepare("UPDATE journal_comments SET status='published',reply=?,revision=revision+1 WHERE id=? AND revision=?")
      .bind(reply.trim() || null,id,revision);
  } else return failure(400);
  return (await query.run()).meta.changes === 1 ? json({ok:true}) : failure(409);
}

async function list(db,url,status,entry,siteKey) {
  const cursor = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(cursor) || cursor <= 0) return failure(400);
  const fields = 'id,alias,message,language,submitted_at,reply';
  const query = entry
    ? db.prepare('SELECT '+fields+' FROM journal_comments WHERE entry=? AND status=? AND id<? ORDER BY id DESC LIMIT ?')
      .bind(entry,status,cursor,pageSize+1)
    : db.prepare('SELECT '+fields+',entry,revision FROM journal_comments WHERE status=? AND id<? ORDER BY id DESC LIMIT ?')
      .bind(status,cursor,pageSize+1);
  const {results}=await query.all();
  const items=results.slice(0,pageSize);
  return json({items,before:results.length>pageSize ? items.at(-1).id : null,siteKey});
}

// Only allowlisted metadata leaves the moderation queue. Never use the request host for links.
async function notifyModerator(mail,entry,language) {
  const notice = {
    from:'diario@spinoapp.com',
    to:'support@spinoapp.com',
    subject:'SPino · Nuevo comentario pendiente de moderación',
    text:`Tienes un comentario pendiente en el diario de SPino.\n\nEntrada: ${entry}\nIdioma: ${language.toUpperCase()}\n\nRevisar comentarios pendientes\nhttps://spinoapp.com/journal-admin/`,
  };
  for (let attempt=0;attempt<2;attempt++) {
    try {
      await mail.send(notice);
      return;
    } catch (error) {
      const code = error?.code;
      if (attempt===0 && ['E_RATE_LIMIT_EXCEEDED','E_INTERNAL_SERVER_ERROR'].includes(code)) {
        await new Promise(resolve=>setTimeout(resolve,2000));
        continue;
      }
      console.error('Journal moderation email failed',/^E_[A-Z_]{1,60}$/.test(code) ? code : 'UNKNOWN');
      return;
    }
  }
}

export function createJournalApi(entries, {verifyToken=verify, equal=(a,b)=>crypto.subtle.timingSafeEqual(a,b)}={}) {
  const known = new Set(entries);
  return async function journalApi(request,env,ctx) {
    const url = new URL(request.url);
    const match = /^\/api\/journal\/comments\/([a-z0-9-]+)$/.exec(url.pathname);
    const entry = match?.[1];
    const isAdmin = url.pathname === '/api/journal/moderation';
    if (!isAdmin && !known.has(entry)) return failure(404);
    if (!['GET','POST'].includes(request.method)) return failure(405);
    if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return failure(403);
    if (!env.JOURNAL_DB) return failure(503);
    try {
      if (isAdmin) return await admin(request,env,url,equal);
      const ready = env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY && env.JOURNAL_ADMIN_TOKEN?.length >= 32;
      if (request.method === 'GET') return await list(env.JOURNAL_DB,url,'published',entry,ready ? env.TURNSTILE_SITE_KEY : null);
      if (!ready) return failure(503);
      const input = await readJson(request);
      if (!input) return failure(400);
      const {alias='',message,language,token} = input;
      if (!valid(message,1500) || (alias!=='' && (!valid(alias,40) || /[\r\n]/.test(alias))) ||
          !['es','en','ca','de','hu'].includes(language) || !valid(token,2048)) return failure(400);
      if (!await verifyToken(token,env.TURNSTILE_SECRET_KEY,url.hostname)) return failure(403);
      await env.JOURNAL_DB.prepare('INSERT INTO journal_comments(entry,language,alias,message,submitted_at) VALUES (?,?,?,?,?)')
        .bind(entry,language,alias.trim(),message.trim(),Date.now()).run();
      if (env.JOURNAL_MAIL) {
        const notification = notifyModerator(env.JOURNAL_MAIL,entry,language);
        try {
          if (ctx) ctx.waitUntil(notification);
          else await notification;
        } catch {
          // A committed comment must never prompt a duplicate submission.
          console.error('Could not schedule journal moderation email');
        }
      }
      return json({status:'pending'},202);
    } catch { return failure(503); }
  };
}
