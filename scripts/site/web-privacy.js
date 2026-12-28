(() => {
  'use strict';
  const id = 'G-44BVEM8BB7';
  if (!/^G-[A-Z0-9]+$/.test(id)) return;
  const preference = 'spino.web.statistics.v1';
  const lifetime = 180 * 86400;
  const lang = location.hash==='#web-cookies' && location.pathname==='/privacy/' ? 'es' : document.documentElement.lang.split('-')[0];
  const copy = {
    es: ['Cookies de estadísticas','Si aceptas, usamos cookies de Google Analytics solo para medir las visitas a la web y los clics hacia las tiendas. No vendemos nada, tampoco tus datos. Nunca los usaremos para publicidad ni marketing.','Más información','Rechazar','Aceptar','Cambiar la elección de cookies','Has aceptado las cookies de estadísticas.','Has rechazado las cookies de estadísticas.'],
    ca: ['Galetes d’estadística','Si ho acceptes, fem servir galetes de Google Analytics només per mesurar les visites al web i els clics cap a les botigues. No venem res, tampoc les teves dades. Mai no les farem servir per a publicitat o màrqueting.','Més informació','Rebutja','Accepta','Canvia la tria de galetes','Has acceptat les galetes d’estadística.','Has rebutjat les galetes d’estadística.'],
    en: ['Analytics cookies','If you accept, we use Google Analytics cookies only to measure website visits and clicks to the app stores. We sell nothing, including your data. We will never use your data for advertising or marketing.','Learn more','Decline','Accept','Change cookie preferences','You accepted analytics cookies.','You declined analytics cookies.'],
    de: ['Statistik-Cookies','Wenn du zustimmst, messen wir mit Google Analytics nur Websitebesuche und Klicks auf die App-Stores. Wir verkaufen nichts, auch keine Daten. Wir werden deine Daten niemals für Werbung oder Marketing nutzen.','Mehr erfahren','Ablehnen','Akzeptieren','Cookie-Einstellungen ändern','Du hast Statistik-Cookies zugestimmt.','Du hast Statistik-Cookies abgelehnt.'],
    hu: ['Statisztikai sütik','Ha elfogadod, a Google Analytics sütijeivel csak a webhely látogatásait és az alkalmazásboltokra mutató kattintásokat mérjük. Semmit sem adunk el, az adataidat sem. Soha nem használjuk őket reklámra vagy marketingre.','További információ','Elutasítom','Elfogadom','Sütibeállítások módosítása','Elfogadtad a statisztikai sütiket.','Elutasítottad a statisztikai sütiket.'],
  };
  const [title,description,more,decline,accept,manage,yes,no] = copy[lang] || copy.en;
  const read = () => {
    try {
      const item = JSON.parse(localStorage.getItem(preference));
      if (typeof item?.allowed==='boolean' && item.expires>Date.now()) return item.allowed;
    } catch { /* Treat unavailable storage as undecided. */ }
    return null;
  };
  let allowed = read();
  let active = false;
  const disabled = 'ga-disable-'+id;
  const adsOff = {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  const repositoryPage = location.pathname === '/go/github/';
  function openRepository(){
    location.replace('https://github.com/cuoyot/spino');
  }
  function tag(){ window.dataLayer.push(arguments); }
  function forget(){
    for(const entry of document.cookie.split(';')){
      const key=entry.split('=')[0].trim();
      if(!/^_ga(?:_[A-Za-z0-9]+)?$/.test(key)) continue;
      for(const domain of ['', '; Domain=spinoapp.com']){
        document.cookie=key+'=; Max-Age=0; Path=/; Secure; SameSite=Lax'+domain;
      }
    }
  }
  function storeClick(e) {
    if(!active || !e.isTrusted || (e.type==='auxclick' && e.button!==1)) return;
    const link=e.target.closest?.('a[href]');
    if(!link) return;
    const u=new URL(link.href,location.href);
    const store=u.hostname==='play.google.com'?'google_play':u.hostname==='apps.apple.com'?'app_store':null;
    if(!store || u.protocol!=='https:') return;
    const arcade=u.searchParams.get('id')==='com.miguecoll.spino.sightreadergame' || location.pathname.startsWith('/arcade/');
    tag('event','store_click',{send_to:id,store,app:arcade?'spino_arcade':'spino',page_path:location.pathname});
  }
  // Keep the landing URL clean. Forward only known SPino campaign values after opt-in.
  function socialCampaign(search){
    const params=new URLSearchParams(search);
    const source=params.get('utm_source');
    if(!['instagram','youtube','linkedin'].includes(source) || params.get('utm_medium')!=='social' ||
        params.get('utm_campaign')!=='spino_social') return {};
    const content=params.get('utm_content');
    const campaign={campaign_source:source,campaign_medium:'social',campaign_name:'spino_social'};
    if(source==='linkedin'){
      const web=location.pathname==='/en/' && content==='personal_20261228_web';
      const github=repositoryPage && content==='personal_20261228_github';
      return web || github ? {...campaign,campaign_content:content} : {};
    }
    const placements=source==='instagram'
      ? ['bio','reel_6_consejos','reel_que_es_spino']
      : ['channel','video_7_consejos','short_6_consejos','short_que_es_spino'];
    if(placements.includes(content)) campaign.campaign_content=content;
    return campaign;
  }
  function start(){
    if(active || allowed!==true || location.origin!=='https://spinoapp.com') return;
    active=true;
    window[disabled]=false;
    window.dataLayer=window.dataLayer||[];
    tag('consent','default',{...adsOff,analytics_storage:'denied'});
    tag('consent','update',{...adsOff,analytics_storage:'granted'});
    const referrer=/^https?:/.test(document.referrer) ? new URL(document.referrer).origin : '';
    const campaign=socialCampaign(location.search);
    // The Google tag can send its first hit at initialization. Apply the URL
    // filter before 'js' and let the handoff event be the only hit on that route.
    const settings={
      ...campaign,
      send_page_view:!repositoryPage,
      allow_google_signals:false,allow_ad_personalization_signals:false,
      cookie_expires:lifetime,cookie_update:false,cookie_domain:'spinoapp.com',cookie_flags:'SameSite=Lax;Secure',
      page_location:location.origin+location.pathname,page_referrer:referrer,
    };
    tag('set',settings);
    tag('js',new Date());
    tag('config',id,settings);
    // Count each arrival even when both links open during a single Analytics session.
    const navigation=window.performance?.getEntriesByType('navigation')[0];
    if(campaign.campaign_source==='linkedin' && (!navigation || navigation.type==='navigate')){
      const event={send_to:id};
      if(repositoryPage){
        event.event_callback=openRepository;
        event.event_timeout=900;
        setTimeout(openRepository,1200); // Keep the link working if the tag is blocked.
      }
      tag('event',repositoryPage?'linkedin_github':'linkedin_web',event);
    }else if(repositoryPage){
      openRepository();
    }
    const loader=document.createElement('script');
    loader.async=true;
    loader.referrerPolicy='no-referrer';
    loader.src='https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.append(loader);
    document.addEventListener('click',storeClick,true);
    document.addEventListener('auxclick',storeClick,true);
  }

  const host=document.createElement('div');
  host.id='spino-privacy';
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    :host{display:block;color-scheme:light dark;font:15px/1.48 system-ui,sans-serif;letter-spacing:normal;text-align:center;padding:14px 0 24px}
    *{box-sizing:border-box}
    button,a{font:inherit;cursor:pointer;text-underline-offset:3px}
    button{min-height:44px;background:transparent;color:inherit;border:0}
    button:focus-visible,a:focus-visible{outline:3px solid #5395ff;outline-offset:3px}
    #manage{text-decoration:underline;text-underline-offset:3px;padding:8px 18px;font-size:14px;color:inherit}
    aside{position:fixed;z-index:2147483645;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));width:min(720px,calc(100% - 24px));max-height:calc(100dvh - 40px);overflow:auto;border-radius:20px;padding:22px 24px;color:#192437;background:#fff;border:1px solid #d5dce7;box-shadow:0 6px 40px #0e1e3c33;text-align:left}
    :host([data-inline]) aside{position:static;transform:none;margin:auto;max-height:none}
    :host([data-inline]) #manage[aria-expanded="true"]{display:none}
    h2{font:650 19px/1.25 system-ui;margin:0 0 8px;letter-spacing:-.4px}
    p{margin:0 0 14px}small{display:block;margin-bottom:12px}small:empty{display:none}
    nav{display:flex;align-items:center;gap:12px}
    a{margin-right:auto;color:#164eac;font-weight:500;display:inline-flex;align-items:center;min-height:44px}
    nav button{border-radius:11px;width:132px;background:#163e83;color:#fff;font-weight:600}
    nav button:hover{background:#2455a3}
    @media(prefers-color-scheme:dark){aside{background:#161c28;border-color:#404859;color:#f5f7fb}a{color:#9fc4ff}nav button{background:#b3cffd;color:#10294d}nav button:hover{background:#d0e3ff}}
    @media(max-width:560px){aside{padding:17px;font-size:14px;border-radius:16px}nav{display:grid;grid-template-columns:1fr 1fr;gap:9px}nav button{width:100%}a{grid-column:1/-1}p{margin:0}small{margin:6px 0 0}}
  </style>
  <button id="manage" aria-expanded="false" aria-controls="choices">Cookies</button>
  <aside id="choices" aria-labelledby="cookie-title" hidden>
    <h2 id="cookie-title" tabindex="-1"></h2><p></p><small></small>
    <nav><a href="/privacy/#web-cookies"></a><button id="decline"></button><button id="accept"></button></nav>
  </aside>`;
  const el=sel=>root.querySelector(sel);
  const panel=el('aside'), settings=el('#manage');
  if(repositoryPage) host.setAttribute('data-inline','');
  settings.title=manage;
  el('h2').textContent=title;
  el('p').textContent=description;
  el('a').textContent=more;
  if (lang==='en') el('a').href='/privacy/#web-cookies-en';
  el('#decline').textContent=decline;
  el('#accept').textContent=accept;
  function show(visible){
    panel.hidden=!visible;
    settings.setAttribute('aria-expanded',String(visible));
    el('small').textContent=allowed===null?'':allowed?yes:no;
  }
  function choose(value){
    allowed=value;
    try{localStorage.setItem(preference,JSON.stringify({allowed,expires:Date.now()+lifetime*1000}));}catch{}
    show(false);
    if(value) start();
    else {
      window[disabled]=true;
      forget();
      if(repositoryPage) return openRepository();
      if(active) location.reload();
    }
  }
  settings.onclick=()=>{show(panel.hidden);if(!panel.hidden)el('h2').focus({preventScroll:true});};
  el('#accept').onclick=()=>choose(true);
  el('#decline').onclick=()=>choose(false);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);settings.focus({preventScroll:true});}});
  document.body.append(host);
  show(allowed===null && !location.pathname.endsWith('/privacy/'));
  if(allowed) start(); else forget();
  if(repositoryPage && allowed===false) openRepository();
  window.addEventListener('storage',e=>{if((e.key===preference||e.key===null)&&read()!==allowed)location.reload();});
  window.addEventListener('pageshow',e=>{if(e.persisted && read()!==allowed)location.reload();});
})();
