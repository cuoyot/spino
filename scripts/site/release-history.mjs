import {readFile,readdir} from 'node:fs/promises';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const section=(text,title)=>text.split(title)[1]?.split(/\n## /)[0]?.trim();
const inline=text=>esc(text.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
const markup=text=>text.split(/\n\s*\n/).filter(Boolean).map(p=>{
  const feature=p.match(/^• ([^\n]+)\n([^•\n]+)$/);
  if(feature)return `<p><strong>${inline(feature[1])}</strong><br>${inline(feature[2])}</p>`;
  if(p.startsWith('• ') && p.split('\n').every(line=>line.startsWith('• ')))return `<ul>${p.split('\n').map(line=>`<li>${inline(line.slice(2))}</li>`).join('')}</ul>`;
  if(p.startsWith('- '))return `<ul>${p.split('\n').filter(l=>l.startsWith('- ')).map(l=>`<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
  return `<p>${inline(p.replace(/\n/g,' '))}</p>`;
}).join('');
const modern=await Promise.all((await readdir(new URL('../../docs/releases/',import.meta.url))).filter(n=>/^\d+\.\d+\.\d+(?:-(?:beta\.)?\d+)?\.md$/.test(n)).map(async name=>{
  const text=await readFile(new URL('../../docs/releases/'+name,import.meta.url),'utf8');
  const body=text.replace(/^# .+\n+/,'');
  const notes=section(text,'## Release notes\n')||section(text,'## Changes\n')||body.split(/\n## /)[0].split(/\n\s*\n/).filter(p=>! /^(?:Evidence|Production build|The signed production APK|The original JKS|The regression suite|Google Play preparation|Published|Android:|iOS:)/.test(p)).slice(0,name==='6.0.0.md'?1:2).join('\n\n');
  return {version:name.slice(0,-3),title:text.split('\n')[0].replace(/^# SPino /,''),notes:{en:notes,es:notes,ca:notes},source:'docs/releases/'+name};
}));
const older=await Promise.all((await readdir(new URL('../../docs/play-store/',import.meta.url))).filter(n=>/^release-\d+\.\d+\.\d+\.md$/.test(n)).map(async name=>{
  const text=await readFile(new URL('../../docs/play-store/'+name,import.meta.url),'utf8');
  const notes=Object.fromEntries([['en','English'],['es','Spanish'],['ca','Catalan']].map(([lang,label])=>[lang,section(text,`## Release notes (${label})`)||section(text,`## Play release notes (${label})`)||section(text,'## Release notes (English)')||'No detailed release notes were archived.']));
  return {version:name.slice(8,-3),title:name.slice(8,-3),notes,source:'docs/play-store/'+name};
}));
// Keep the legacy archive text unchanged when the current store notes advance.
const listing=await readFile(new URL('../../docs/releases/6.2.0-release-notes.txt',import.meta.url),'utf8');
const legacy=[['5.1.1',listing.split('<en-US>')[1]?.split('</en-US>')[0]?.trim()],['5.1.0',listing.split('<es-ES>')[1]?.split('</es-ES>')[0]?.trim()],['5.0.0','First SPino notebook candidate: planning, practice history, repertoire and local scores. Detailed release notes were not archived.'],['4.0','Earlier application version. Detailed release notes were not archived.']].map(([version,notes])=>({version,title:version,notes:{en:notes,es:notes,ca:notes},source:'docs/play-store/listing.md'}));
// Earlier candidates with the same version name use their Android build number.
const order=version=>{
  const [base,suffix]=version.split('-');
  const rank=!suffix?2:suffix.startsWith('beta.')?0:1;
  return [...base.split('.').map(Number),rank,Number(suffix?.replace('beta.','')||0)];
};
export const releases=[...modern,...older,...legacy].sort((a,b)=>{const x=order(a.version),y=order(b.version);for(let i=0;i<x.length;i++)if((x[i]||0)!==(y[i]||0))return (y[i]||0)-(x[i]||0);return 0;});
const syncResumeBeta=releases.find(r=>r.version==='6.2.4-beta.5');
if(syncResumeBeta){const text=await readFile(new URL('../../docs/releases/6.2.4-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))syncResumeBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}
const syncRecoveryBeta=releases.find(r=>r.version==='6.2.4-beta.4');
if(syncRecoveryBeta){const text=await readFile(new URL('../../docs/releases/6.2.4-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))syncRecoveryBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}
const storageBeta=releases.find(r=>r.version==='6.1.5-beta.1');
if(storageBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.1-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))storageBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}
const latest=releases.find(r=>r.version==='6.1.0-beta.1');
latest.notes.es='Graba audio o vídeo mientras practicas una obra del repertorio. Revisa, nombra y guarda cada toma, y reprodúcela desde la obra o Biblioteca → Multimedia. Las grabaciones permanecen en este dispositivo; las copias JSON y la sincronización del cuaderno no incluyen los archivos multimedia. Las copias en la nube y compartir quedan para más adelante.\n\nEl botón flotante de grabación se convierte en Detener. Al detenerla se abre la revisión. Pausar conserva la partitura visible; el lápiz se sustituye por un check al editar. El reloj pausado sigue visible, desactivado, y la barra mantiene su posición.\n\nProgreso incorpora una gráfica de las últimas 12 semanas y rangos detallados con filtros combinables por actividad y obra. Compara el periodo anterior de igual duración y permite consultar los valores exactos.';
latest.notes.ca='Grava àudio o vídeo mentre practiques una obra del repertori. Revisa, posa nom i desa cada presa, i reprodueix-la des de l’obra o Biblioteca → Multimèdia. Les gravacions romanen en aquest dispositiu; les còpies JSON i la sincronització del quadern no inclouen els fitxers multimèdia. Les còpies al núvol i compartir queden per a més endavant.\n\nEl botó flotant de gravació es converteix en Aturar. En aturar-la s’obre la revisió. Pausar conserva la partitura visible; el llapis se substitueix per un check quan edites. El rellotge pausat continua visible, desactivat, i la barra manté la posició.\n\nProgrés incorpora una gràfica de les darreres 12 setmanes i intervals detallats amb filtres combinables per activitat i obra. Compara el període anterior de la mateixa durada i permet consultar els valors exactes.';

const beta2=releases.find(r=>r.version==='6.1.0-beta.2');
if(beta2){
 beta2.notes.es='El atril usa tarjetas del mismo tamaño en una fila con desplazamiento horizontal. La obra seleccionada se resalta con color y una marca, y su título completo aparece debajo. Otras piezas reúne la búsqueda de todo el repertorio y el acceso al catálogo, conservando los ajustes de la práctica.\n\nCorregida la grabación en Android tras aceptar permisos: se añade el permiso de audio requerido por el WebView y la petición continúa aunque el diálogo oculte temporalmente la app. Los errores aparecen dentro del panel de grabación.\n\nVerificados audio y vídeo en el emulador Android y el flujo PDF en navegador. La comprobación sobre PDF en un móvil físico sigue pendiente. Las grabaciones se guardan solo en este dispositivo.';
 beta2.notes.ca='El faristol fa servir targetes de la mateixa mida en una fila amb desplaçament horitzontal. L’obra seleccionada es ressalta amb color i una marca, i el títol complet apareix a sota. Altres peces reuneix la cerca de tot el repertori i l’accés al catàleg, conservant els ajustos de la pràctica.\n\nCorregida la gravació a Android després d’acceptar permisos: s’afegeix el permís d’àudio requerit pel WebView i la petició continua encara que el diàleg amagui temporalment l’app. Els errors apareixen dins del panell de gravació.\n\nVerificats àudio i vídeo a l’emulador Android i el flux PDF al navegador. La comprovació sobre PDF en un mòbil físic continua pendent. Les gravacions es desen només en aquest dispositiu.';
}

const beta3=releases.find(r=>r.version==='6.1.0-beta.3');
if(beta3){
 beta3.notes.es='Progreso muestra horas y minutos a partir de una hora: 139 min → 2 hr 19 min, 90 min → 1 hr 30 min y 120 min → 2 hr. Por debajo de una hora se mantienen los minutos.\n\nEl formato se aplica al tiempo y objetivo semanal, totales y etiquetas de las gráficas, valores detallados, repertorio, escalas e historial de Progreso. Las etiquetas más largas tienen espacio propio. Se conserva el redondeo al minuto; los tiempos guardados, filtros y porcentajes no cambian.';
 beta3.notes.ca='Progrés mostra hores i minuts a partir d’una hora: 139 min → 2 hr 19 min, 90 min → 1 hr 30 min i 120 min → 2 hr. Per sota d’una hora es mantenen els minuts.\n\nEl format s’aplica al temps i objectiu setmanal, totals i etiquetes de les gràfiques, valors detallats, repertori, escales i historial de Progrés. Les etiquetes més llargues tenen espai propi. Es conserva l’arrodoniment al minut; els temps desats, filtres i percentatges no canvien.';
}

const beta4=releases.find(r=>r.version==='6.1.0-beta.4');
if(beta4){
 beta4.notes.es='Toca dos veces los seis puntos para minimizar la barra flotante de práctica y dejar solo los puntos y el reloj. Repite para recuperar todos los controles. Funciona en PDF y MusicXML; puedes seguir arrastrando la barra y usar Intro o Espacio con el asa enfocada.\n\nLa barra desplegada es 10 px más baja. En móviles estrechos conserva el asa visible y los controles en una sola fila. Minimizar o desplegar conserva el estado de práctica, edición y grabación; el segundo toque no activa accidentalmente el reloj al cambiar el tamaño de la barra.';
 beta4.notes.ca='Toca dos cops els sis punts per minimitzar la barra flotant de pràctica i deixar només els punts i el rellotge. Repeteix per recuperar tots els controls. Funciona en PDF i MusicXML; pots continuar arrossegant la barra i fer servir Retorn o Espai amb la nansa enfocada.\n\nLa barra desplegada és 10 px més baixa. En mòbils estrets conserva la nansa visible i els controls en una sola fila. Minimitzar o desplegar conserva l’estat de pràctica, edició i gravació; el segon toc no activa accidentalment el rellotge quan canvia la mida de la barra.';
}

const beta5=releases.find(r=>r.version==='6.1.0-beta.5');
if(beta5){
 beta5.notes.es='Las teclas negras del piano conservan su acabado oscuro en modo claro. Antes heredaban el fondo blanco de los controles generales. Se corrigen las teclas en reposo, pulsadas, con guía roja y los fragmentos decorativos de los extremos, también en el teclado pequeño de las escalas.\n\nLas posiciones, la correspondencia MIDI, el rango, el zoom y los resultados de práctica se conservan. Las capturas de la web se han renovado en español, inglés y catalán para mostrar el teclado corregido.';
 beta5.notes.ca='Les tecles negres del piano conserven l’acabat fosc en mode clar. Abans heretaven el fons blanc dels controls generals. Es corregeixen les tecles en repòs, premudes, amb guia vermella i els fragments decoratius dels extrems, també al teclat petit de les escales.\n\nLes posicions, la correspondència MIDI, el rang, el zoom i els resultats de pràctica es conserven. Les captures del web s’han renovat en català, castellà i anglès per mostrar el teclat corregit.';
}

const beta6=releases.find(r=>r.version==='6.1.0-beta.6');
if(beta6){
 beta6.notes.es='Corrige el rechazo de un cuaderno válido como no compatible al sincronizar o restaurar cuando los ajustes de lectura usan el catalán. El lector lo admitía, pero la validación de las copias tenía una lista de idiomas antigua. Ahora ambos usan la misma lista.\n\nActualiza los dos dispositivos y pulsa Reintentar en la conexión existente. Se conservan el formato, los identificadores, el historial, las partituras y sus anotaciones. Los idiomas desconocidos, formatos futuros y datos mal formados siguen rechazándose antes de aplicar cambios. Conectar otro dispositivo ofrece Escanear QR o Seleccionar archivo. El QR del cuaderno conectado está en Copia y sincronización → Gestionar. Para conectar otro cuaderno hay que desconectar antes el actual, incluso si está en pausa; recuperar acceso al mismo archivo sigue disponible. Los errores al establecer la conexión quedan visibles. También se traducen al catalán el aviso de actualización fallida y la explicación de las actualizaciones automáticas.';
 beta6.notes.ca='Corregeix el rebuig d’un quadern vàlid com a no compatible en sincronitzar o restaurar quan els ajustos de lectura fan servir el català. El lector l’admetia, però la validació de les còpies tenia una llista d’idiomes antiga. Ara tots dos fan servir la mateixa llista.\n\nActualitza tots dos dispositius i toca Tornar-ho a provar a la connexió existent. Es conserven el format, els identificadors, l’historial, les partitures i les anotacions. Els idiomes desconeguts, formats futurs i dades mal formades es continuen rebutjant abans d’aplicar canvis. Connectar un altre dispositiu ofereix Escanejar QR o Seleccionar fitxer. El QR del quadern connectat és a Còpia i sincronització → Gestionar. Per connectar un altre quadern cal desconnectar abans l’actual, encara que estigui en pausa; recuperar accés al mateix fitxer continua disponible. Els errors en establir la connexió queden visibles. També es tradueixen al català l’avís d’actualització fallida i l’explicació de les actualitzacions automàtiques.';
}

const beta10=releases.find(r=>r.version==='6.1.0-beta.10');
if(beta10){
 beta10.notes.es='Sincroniza el cuaderno directamente con tu cuenta de Google Drive. En Perfil → Copia y sincronización, conecta Google y usa este cuaderno en Drive en el primer dispositivo. En el segundo, conecta la misma cuenta y elige el cuaderno. Una conexión anterior puede trasladarse desde Gestionar; se conserva su archivo y la identidad del cuaderno. Se combinan los cambios independientes y se revisan los coincidentes.\n\nEl guardado local, la práctica sin conexión, las copias JSON y la recuperación siguen disponibles. El tema y las preferencias de red se mantienen en cada dispositivo. Las grabaciones personales no se suben con el cuaderno. Las actualizaciones funcionan con SPino abierto; los cambios recibidos esperan a terminar la práctica y la edición. La nueva sincronización del cuaderno requiere comprobación en los dispositivos físicos.';
 beta10.notes.ca='Sincronitza el quadern directament amb el teu compte de Google Drive. A Perfil → Còpia i sincronització, connecta Google i fes servir aquest quadern a Drive al primer dispositiu. Al segon, connecta el mateix compte i tria el quadern. Una connexió anterior es pot traslladar des de Gestiona; es conserven el fitxer i la identitat del quadern. Es combinen els canvis independents i es revisen els coincidents.\n\nEl desament local, la pràctica sense connexió, les còpies JSON i la recuperació continuen disponibles. El tema i les preferències de xarxa es mantenen a cada dispositiu. Les gravacions personals no es pugen amb el quadern. Les actualitzacions funcionen amb SPino obert; els canvis rebuts esperen a acabar la pràctica i l’edició. La nova sincronització del quadern requereix comprovació als dispositius físics.';
}

const beta9=releases.find(r=>r.version==='6.1.0-beta.9');
if(beta9){
 beta9.notes.es='Corrige el mensaje de permiso no concedido en la prueba de Google Drive después de aceptar el acceso. Actualiza ambos dispositivos, abre Perfil → Prueba de transferencia con Google Drive y conecta la misma cuenta de Google. Sube la grabación sintética en uno y búscala, descárgala, verifícala y reprodúcela en el otro. Las cuentas deben estar registradas como usuarios de prueba mientras OAuth siga en pruebas. La sincronización de grabaciones personales todavía no está habilitada.';
 beta9.notes.ca='Corregeix el missatge de permís no concedit a la prova de Google Drive després d’acceptar l’accés. Actualitza els dos dispositius, obre Perfil → Prova de transferència amb Google Drive i connecta el mateix compte de Google. Puja la gravació sintètica en un i cerca-la, descarrega-la, verifica-la i reprodueix-la a l’altre. Els comptes han d’estar registrats com a usuaris de prova mentre OAuth continuï en proves. La sincronització de gravacions personals encara no està habilitada.';
}

const beta8=releases.find(r=>r.version==='6.1.0-beta.8');
if(beta8){
 beta8.notes.es='Corrige la opción de prueba de transferencia con Google Drive que no aparecía en Perfil en Android. Actualiza ambos dispositivos, abre Perfil desde el avatar y selecciona Prueba de transferencia con Google Drive. Se mantienen las mejoras de reproducción y edición del título de beta7. La prueba utiliza una grabación sintética; la sincronización automática de grabaciones personales todavía no está habilitada.';
 beta8.notes.ca='Corregeix l’opció de prova de transferència amb Google Drive que no apareixia a Perfil a Android. Actualitza els dos dispositius, obre Perfil des de l’avatar i selecciona la prova de transferència amb Google Drive. Es mantenen les millores de reproducció i edició del títol de beta7. La prova utilitza una gravació sintètica; la sincronització automàtica de gravacions personals encara no està habilitada.';
}
const beta7=releases.find(r=>r.version==='6.1.0-beta.7');
if(beta7){
 beta7.notes.es='Perfil incorpora una prueba aislada de transferencia con Google Drive. Conecta tu propia cuenta de prueba, sube una grabación sintética de dos minutos y búscala, descárgala y reprodúcela en el otro dispositivo con la misma cuenta y código de prueba. Se verifica la integridad del archivo. La sincronización automática de grabaciones personales todavía no está habilitada.\n\nSe corrige la barra de reproducción que avanzaba demasiado deprisa por falta de información de duración. El visor de grabaciones guardadas muestra Eliminar como enlace rojo y Cerrar; el lápiz permite editar el título y el check lo guarda sin reiniciar la reproducción. Las tomas nuevas conservan Guardar/Descartar.';
 beta7.notes.ca='Perfil incorpora una prova aïllada de transferència amb Google Drive. Connecta el teu compte de prova, puja una gravació sintètica de dos minuts i cerca-la, descarrega-la i reprodueix-la a l’altre dispositiu amb el mateix compte i codi de prova. Es verifica la integritat del fitxer. La sincronització automàtica de gravacions personals encara no està habilitada.\n\nEs corregeix la barra de reproducció que avançava massa de pressa per manca d’informació de durada. El visor de gravacions desades mostra Eliminar com a enllaç vermell i Tancar; el llapis permet editar el títol i el check el desa sense reiniciar la reproducció. Les preses noves conserven Desar/Descartar.';
}

export function releaseDialog(lang){
  const labels={
    en:['Release notes','Close release notes','Stable and beta releases. Older notes appear in their original language.','Full archived notes'],
    es:['Notas de versión','Cerrar notas de versión','Versiones estables y beta. Las notas antiguas conservan su idioma original.','Notas completas del archivo'],
    ca:['Notes de versió','Tanca les notes de versió','Versions estables i beta. Les notes antigues conserven l’idioma original.','Notes completes de l’arxiu'],
    de:['Versionshinweise','Versionshinweise schließen','Stabile Versionen und Betaversionen. Ältere Hinweise bleiben in ihrer Originalsprache.','Vollständige archivierte Hinweise'],
    hu:['Kiadási megjegyzések','Kiadási megjegyzések bezárása','Stabil és béta verziók. A régebbi megjegyzések az eredeti nyelvükön olvashatók.','Teljes archivált megjegyzések']
  };
  const c=labels[lang]||labels.en;
  return `<dialog id="release-notes" class="release-dialog" aria-labelledby="release-notes-title"><header><h2 id="release-notes-title">${c[0]}</h2><button type="button" data-release-close aria-label="${c[1]}">×</button></header><div class="release-body"><template><p class="muted">${c[2]}</p>${releases.map((r,i)=>`<details data-version="${esc(r.version)}" ${i===0?'open':''}><summary>SPino ${esc(r.title)}</summary>${markup(r.notes[lang]||r.notes.en||'No detailed release notes were archived.')}<p><a href="https://github.com/cuoyot/spino/blob/master/${r.source}" target="_blank" rel="noopener noreferrer">${c[3]} ↗</a></p></details>`).join('')}</template></div></dialog><script>const releaseDialog=document.getElementById('release-notes');let releaseTrigger;document.querySelectorAll('[data-release-open]').forEach(trigger=>trigger.addEventListener('click',event=>{releaseTrigger=event.currentTarget;const body=releaseDialog.querySelector('.release-body');const template=body.querySelector('template');if(template)template.replaceWith(template.content);releaseDialog.showModal();const selected=body.querySelector('details[data-version="'+releaseTrigger.dataset.releaseOpen+'"]')||body.querySelector('details');for(const details of body.querySelectorAll('details'))details.open=details===selected;body.scrollTop=0;if(selected!==body.querySelector('details'))selected.scrollIntoView({block:'start'})}));releaseDialog.querySelector('[data-release-close]').addEventListener('click',()=>releaseDialog.close());releaseDialog.addEventListener('click',event=>{if(event.target===releaseDialog)releaseDialog.close()});releaseDialog.addEventListener('close',()=>releaseTrigger?.focus());</script>`;
}

const beta11=releases.find(r=>r.version==='6.1.0-beta.11');
if(beta11){
 beta11.notes.es='Corrige el error «Drive did not provide a safe file revision» al abrir el cuaderno compartido en otro dispositivo. Se mantiene la protección ante cambios simultáneos y se conservan los identificadores, los archivos existentes y las subidas pendientes.\n\nActualiza ambos dispositivos. En el afectado, abre Perfil → Copia y sincronización → Gestionar y reintenta el traslado a Google Drive con la misma cuenta. Selecciona el cuaderno existente cuando se ofrezca. No es necesario borrar ni recrear el archivo. Se mantienen el guardado local, la práctica sin conexión, las copias JSON y la recuperación. Las grabaciones personales permanecen en el dispositivo.';
 beta11.notes.ca='Corregeix l’error «Drive did not provide a safe file revision» en obrir el quadern compartit en un altre dispositiu. Es manté la protecció davant canvis simultanis i es conserven els identificadors, els fitxers existents i les pujades pendents.\n\nActualitza tots dos dispositius. A l’afectat, obre Perfil → Còpia i sincronització → Gestionar i torna a provar el trasllat a Google Drive amb el mateix compte. Selecciona el quadern existent quan s’ofereixi. No cal esborrar ni recrear el fitxer. Es mantenen el desament local, la pràctica sense connexió, les còpies JSON i la recuperació. Les gravacions personals romanen al dispositiu.';
}

const beta12=releases.find(r=>r.version==='6.1.0-beta.12');
if(beta12){
 beta12.notes.es='Copia y sincronización muestra Google Drive, la cuenta y el cuaderno de forma explícita. Se retiran las opciones de conexión antigua por archivo y la prueba aislada. Los archivos anteriores y datos locales se conservan. Usa la misma cuenta de Google en ambos dispositivos: en el primero conecta tu cuaderno y en el segundo elige el existente. Confirma con Conectar el cuaderno seleccionado; Cancelar no realiza el traslado.\n\nLas grabaciones guardadas de audio y vídeo ya se copian entre dispositivos, con verificación de integridad y reanudación. Se respeta la preferencia de red y se excluyen los borradores. Las copias descargadas se reproducen sin conexión. Borrar una grabación local conserva su copia existente de Drive e impide que se descargue otra vez en ese dispositivo. Los títulos al subirla viajan con la copia; los cambios posteriores son locales.\n\nLos cambios del cuaderno se suben poco después de guardarlos y se comprueban cambios remotos cada 30 segundos con SPino abierto. Las consultas sin cambios no desmontan ni redimensionan la tarjeta. Se mantienen el guardado local, la práctica sin conexión, JSON y recuperación. Los JSON no incluyen archivos de audio o vídeo.';
 beta12.notes.ca='Còpia i sincronització mostra Google Drive, el compte i el quadern de manera explícita. Es retiren les opcions de connexió antiga per fitxer i la prova aïllada. Es conserven els fitxers anteriors i les dades locals. Fes servir el mateix compte de Google als dos dispositius: al primer connecta el quadern i al segon tria l’existent. Confirma amb Connecta el quadern seleccionat; Cancel·la no fa el trasllat.\n\nLes gravacions desades d’àudio i vídeo ja es copien entre dispositius, amb verificació d’integritat i represa. Es respecta la preferència de xarxa i s’exclouen els esborranys. Les còpies descarregades es reprodueixen sense connexió. Esborrar una gravació local conserva la còpia existent de Drive i impedeix que es torni a descarregar en aquell dispositiu. Els títols en pujar-la viatgen amb la còpia; els canvis posteriors són locals.\n\nEls canvis del quadern es pugen poc després de desar-los i es comproven canvis remots cada 30 segons amb SPino obert. Les consultes sense canvis no desmunten ni redimensionen la targeta. Es mantenen el desament local, la pràctica sense connexió, JSON i recuperació. Els JSON no inclouen fitxers d’àudio o vídeo.';
}

const beta13=releases.find(r=>r.version==='6.1.0-beta.13');
if(beta13){
 beta13.notes.es='Copia y sincronización → Gestionar permite Desconectar cuenta de Google incluso si ha fallado la conexión del cuaderno o se ha cancelado la selección. Después, Conectar Google Drive permite configurar la cuenta de nuevo. Se conservan el cuaderno local, las grabaciones, los archivos de Drive y la conexión anterior en pausa con su historial de combinación. Un cuaderno ya conectado conserva la confirmación de desconexión.\n\nLas descargas de Drive comprueban la revisión antes y después de leer el contenido y reintentan si cambia. Las subidas mantienen su protección frente a cambios simultáneos. Los errores distinguen descarga, subida y finalización, y aparecen traducidos. Es una corrección candidata para el fallo comunicado en ambos dispositivos; la comprobación real entre dispositivos físicos sigue pendiente.';
 beta13.notes.ca='Còpia i sincronització → Gestiona permet Desconnecta el compte de Google encara que hagi fallat la connexió del quadern o s’hagi cancel·lat la selecció. Després, Connecta Google Drive permet configurar el compte de nou. Es conserven el quadern local, les gravacions, els fitxers de Drive i la connexió anterior en pausa amb l’historial de combinació. Un quadern ja connectat conserva la confirmació de desconnexió.\n\nLes baixades de Drive comproven la revisió abans i després de llegir el contingut i tornen a provar si canvia. Les pujades mantenen la protecció davant canvis simultanis. Els errors distingeixen baixada, pujada i finalització, i apareixen traduïts. És una correcció candidata per al problema comunicat als dos dispositius; la comprovació real entre dispositius físics continua pendent.';
}

const beta14=releases.find(r=>r.version==='6.1.0-beta.14');
if(beta14){
 beta14.notes.es='La sincronización del cuaderno envía registros modificados y fragmentos de partitura en lugar de reescribir todo el JSON. Editar una nota no reenvía el PDF. Los reintentos conservan sus identificadores y no duplican el mismo cambio; las consultas sin cambios solo leen metadatos de Drive. Se mantienen JSON, recuperación y las copias separadas de audio y vídeo.\n\nActualiza ambos Android antes de sincronizar. El formato anterior migra automáticamente tras guardar recuperación y verificar el nuevo contenido. Se conserva el contenido y nombre del archivo antiguo; las versiones anteriores dejan de sincronizarlo. Se mantienen identificadores, progreso, PDF y anotaciones. Los cambios incompatibles siguen requiriendo revisión. Conserva intacta la nueva carpeta SPino de Drive. Verificado con pruebas sintéticas y comprobaciones nativas; pendiente de aceptación real entre dos dispositivos.';
 beta14.notes.ca='La sincronització del quadern envia registres modificats i fragments de partitura en lloc de reescriure tot el JSON. Editar una nota no torna a enviar el PDF. Els reintents conserven els identificadors i no dupliquen el mateix canvi; les consultes sense canvis només llegeixen metadades de Drive. Es mantenen JSON, recuperació i les còpies separades d’àudio i vídeo.\n\nActualitza tots dos Android abans de sincronitzar. El format anterior migra automàticament després de desar recuperació i verificar el contingut nou. Es conserva el contingut i nom del fitxer antic; les versions anteriors deixen de sincronitzar-lo. Es mantenen identificadors, progrés, PDF i anotacions. Els canvis incompatibles continuen requerint revisió. Conserva intacta la nova carpeta SPino de Drive. Verificat amb proves sintètiques i comprovacions natives; pendent d’acceptació real entre dos dispositius.';
}

const beta15=releases.find(r=>r.version==='6.1.0-beta.15');
const beta20=releases.find(r=>r.version==='6.1.0-beta.20');
if(beta20){
 beta20.notes.es='La grabación de audio sigue lo que tocas con tres animaciones: Ondas de seda, Órbita y Mixer. Cada toma comienza con Ondas de seda. Desliza un dedo en cualquier dirección para cambiar o toca el nombre del estilo. El cambio conserva la grabación, el micrófono y el tiempo transcurrido.\n\nLas ondas y la órbita responden a la intensidad del micrófono; el mixer sigue su espectro de frecuencias. La vista ampliada adapta los colores a los modos claro y oscuro. El movimiento se calma con el silencio y respeta la preferencia de movimiento reducido. El estilo visual no modifica el audio guardado.\n\nIncluye los controles de cámara, el formato vertical/horizontal, el giro y Compartir con Android de beta19. Se conservan el cuaderno, las partituras, las anotaciones, los identificadores y las grabaciones existentes.';
 beta20.notes.ca='La gravació d’àudio segueix el que toques amb tres animacions: Ones de seda, Òrbita i Mixer. Cada presa comença amb Ones de seda. Llisca un dit en qualsevol direcció per canviar o toca el nom de l’estil. El canvi conserva la gravació, el micròfon i el temps transcorregut.\n\nLes ones i l’òrbita responen a la intensitat del micròfon; el mixer segueix l’espectre de freqüències. La vista ampliada adapta els colors als modes clar i fosc. El moviment es calma amb el silenci i respecta la preferència de moviment reduït. L’estil visual no modifica l’àudio desat.\n\nInclou els controls de càmera, el format vertical/horitzontal, el gir i Compartir amb Android de beta19. Es conserven el quadern, les partitures, les anotacions, els identificadors i les gravacions existents.';
}
const beta19=releases.find(r=>r.version==='6.1.0-beta.19');
if(beta19){
 beta19.notes.es='La cámara comienza con todo el campo de visión a 1× y solicita Full HD cuando está disponible, con mayor calidad de vídeo. Ajustes permite cambiar el zoom y fijar el brillo, y bloquear la exposición en cámaras compatibles. La vista previa y el vídeo guardado comparten el encuadre y el brillo.\n\nElige formato vertical 9:16 u horizontal 16:9 antes de grabar y gira la imagen en pasos de 90°. La barra compacta y los ajustes plegables dejan más espacio a la vista previa. El título y la fecha se mantienen derechos en el vídeo.\n\nDespués de guardar, el visor sigue abierto con Compartir. También puedes compartir desde Multimedia y la reproducción. Android abre su selector del sistema con el archivo original. Los navegadores compatibles abren su panel para compartir; los demás descargan el archivo. Cancelar conserva la grabación y el cuaderno.';
 beta19.notes.ca='La càmera comença amb tot el camp de visió a 1× i sol·licita Full HD quan està disponible, amb més qualitat de vídeo. Configuració permet canviar el zoom i fixar la brillantor, i bloquejar l’exposició en càmeres compatibles. La vista prèvia i el vídeo desat comparteixen l’enquadrament i la brillantor.\n\nTria format vertical 9:16 o horitzontal 16:9 abans de gravar i gira la imatge en passos de 90°. La barra compacta i els ajustos plegables deixen més espai a la vista prèvia. El títol i la data es mantenen drets al vídeo.\n\nDesprés de desar, el visor continua obert amb Comparteix. També pots compartir des de Multimèdia i la reproducció. Android obre el selector del sistema amb el fitxer original. Els navegadors compatibles obren el seu panell per compartir; els altres baixen el fitxer. Cancel·lar conserva la gravació i el quadern.';
}
const beta18=releases.find(r=>r.version==='6.1.0-beta.18');
if(beta18){
 beta18.notes.es='Menos explicaciones en las pantallas principales. Los detalles de sincronización, descargas, progreso, edición del perfil y exportación de copias se consultan en + Info. Los datos, estados, errores, permisos y avisos de compatibilidad siguen visibles. Las ayudas se abren con teclado y permanecen abiertas al actualizarse la transferencia.\n\nLa revisión y reproducción de grabaciones muestran el reproductor, el título y los botones sin el párrafo sobre reproducción sin conexión, Google Drive y copias JSON.\n\nIncluye el mayor margen inferior del título y la fecha en los vídeos y la opción Permitir datos móviles para grabaciones, independiente de las descargas de partituras. Se conservan las grabaciones, el cuaderno, las partituras, las anotaciones y sus identificadores.';
 beta18.notes.ca='Menys explicacions a les pantalles principals. Els detalls de sincronització, baixades, progrés, edició del perfil i exportació de còpies es consulten a + Info. Les dades, els estats, els errors, els permisos i els avisos de compatibilitat continuen visibles. Les ajudes s’obren amb teclat i romanen obertes quan s’actualitza la transferència.\n\nLa revisió i reproducció de gravacions mostren el reproductor, el títol i els botons sense el paràgraf sobre reproducció sense connexió, Google Drive i còpies JSON.\n\nInclou el marge inferior més gran del títol i la data als vídeos i l’opció Permet dades mòbils per a les gravacions, independent de les baixades de partitures. Es conserven les gravacions, el quadern, les partitures, les anotacions i els identificadors.';
}
const beta17=releases.find(r=>r.version==='6.1.0-beta.17');
if(beta17){
 beta17.notes.es='Permite copiar audio y vídeo con datos móviles desde Perfil → Copia y sincronización → Copias de audio y vídeo. El interruptor Permitir datos móviles para grabaciones recuerda la elección en este dispositivo y es independiente de las descargas de partituras. Antes de cambiarlo por primera vez conserva la política de red existente. Al desactivarlo espera a una conexión Wi-Fi sin consumo medido. Las copias locales siguen disponibles sin conexión.\n\nLos nuevos vídeos dejan más espacio debajo del recuadro del título y la fecha, tanto en vertical como en horizontal. Las grabaciones existentes no cambian. Las tomas libres conservan solo la fecha.\n\nIncluye las mejoras de grabación, calendario y sincronización de beta16. Se conservan registros, identificadores, progreso, partituras, anotaciones y grabaciones.';
 beta17.notes.ca='Permet copiar àudio i vídeo amb dades mòbils des de Perfil → Còpia i sincronització → Còpies d’àudio i vídeo. L’interruptor Permet dades mòbils per a les gravacions recorda la tria en aquest dispositiu i és independent de les baixades de partitures. Abans de canviar-lo per primera vegada conserva la política de xarxa existent. En desactivar-lo espera una connexió Wi-Fi sense consum mesurat. Les còpies locals continuen disponibles sense connexió.\n\nEls nous vídeos deixen més espai sota el requadre del títol i la data, tant en vertical com en horitzontal. Les gravacions existents no canvien. Les preses lliures conserven només la data.\n\nInclou les millores de gravació, calendari i sincronització de beta16. Es conserven registres, identificadors, progrés, partitures, anotacions i gravacions.';
}
const beta16=releases.find(r=>r.version==='6.1.0-beta.16');
if(beta16){
 beta16.notes.es='La revisión de sincronización muestra las prácticas que se conservarán de ambos dispositivos y los valores concretos en conflicto. Elegir Aquí o Nube solo resuelve esos valores, conservando los cambios independientes. Se corrige la elección que podía repetirse por una fecha técnica del catálogo. Actualiza ambos dispositivos.\n\nEl vídeo incluye el título de la pieza y la fecha en un recuadro discreto, con fondo oscuro y texto claro para mantener el contraste. En las tomas libres solo aparece la fecha. La sobreimpresión queda integrada en el archivo al compartirlo.\n\nIncluye Grabación libre sin pieza asignada. El vídeo abre la vista previa sin grabar, permite elegir cámara antes de empezar y ofrece grabar, pausar, reanudar y terminar. El tiempo excluye las pausas y la vista se adapta al giro vertical u horizontal. El título sugerido se borra al tocarlo para escribir; si guardas sin tocarlo, se conserva.\n\nGraba desde Hoy o Multimedia sin iniciar una sesión de práctica. Elige una pieza del atril en las tarjetas horizontales, o busca en Otras piezas. Los botones de audio y vídeo tienen el mismo tamaño y alineación. Durante la grabación solo se muestran los controles, la vista de cámara para vídeo o el nivel de micrófono y la detección de sonido para audio. Detén la toma para revisarla, ponerle título y guardarla.\n\nLa práctica empieza desde el cuaderno local sin esperar a Drive ni pulsar Continuar en local. La sincronización conserva su configuración y espera hasta terminar y guardar la práctica. Multimedia muestra iconos compactos de audio y vídeo sin números. Tócalos para filtrar y vuelve a tocarlos para quitar el filtro. También puedes filtrar por obra; los filtros activos se señalan visualmente. La foto de perfil es un poco más grande.\n\nSe conservan grabaciones, piezas, progreso, partituras y anotaciones. La beta de Android se instala por separado de la versión estable.';
 beta16.notes.ca='La revisió de sincronització mostra les pràctiques que es conservaran dels dos dispositius i els valors concrets en conflicte. Triar Aquí o Núvol només resol aquests valors, conservant els canvis independents. Es corregeix la tria que es podia repetir per una data tècnica del catàleg. Actualitza els dos dispositius.\n\nEl vídeo inclou el títol de la peça i la data en un requadre discret, amb fons fosc i text clar per mantenir el contrast. A les preses lliures només apareix la data. La sobreimpressió queda integrada al fitxer en compartir-lo.\n\nInclou Gravació lliure sense peça assignada. El vídeo obre la vista prèvia sense gravar, permet triar càmera abans de començar i ofereix gravar, pausar, reprendre i acabar. El temps exclou les pauses i la vista s’adapta al gir vertical o horitzontal. El títol suggerit s’esborra en tocar-lo per escriure; si deses sense tocar-lo, es conserva.\n\nGrava des d’Avui o Multimèdia sense iniciar una sessió de pràctica. Tria una peça del faristol a les targetes horitzontals, o cerca a Altres peces. Els botons d’àudio i vídeo tenen la mateixa mida i alineació. Durant la gravació només es mostren els controls, la vista de càmera per a vídeo o el nivell de micròfon i la detecció de so per a àudio. Atura la presa per revisar-la, posar-hi títol i desar-la.\n\nLa pràctica comença des del quadern local sense esperar Drive ni prémer Continua en local. La sincronització conserva la configuració i espera fins a acabar i desar la pràctica. Multimèdia mostra icones compactes d’àudio i vídeo sense números. Toca-les per filtrar i torna-les a tocar per treure el filtre. També pots filtrar per obra; els filtres actius s’indiquen visualment. La foto de perfil és una mica més gran.\n\nEs conserven gravacions, peces, progrés, partitures i anotacions. La beta d’Android s’instal·la separadament de la versió estable.';
}
if(beta15){
 beta15.notes.es='Progreso reúne una racha musical con las grabaciones de esta semana. Toca la racha para ver su calendario y detalle; toca las grabaciones para abrir Multimedia en la semana actual. Se mantienen las reglas semanales de práctica y objetivo.\n\nMultimedia muestra una semana por defecto. Toca el título del mes para desplegarlo y vuelve a tocarlo para regresar. Las flechas cambian el periodo y la lista lo sigue. Si la semana cruza dos meses, se nombran ambos. Solo se resaltan fechas con grabaciones: turquesa para audio, coral para vídeo y ambos en días mixtos, con contadores separados. Sin filtros adicionales ni párrafos explicativos.\n\nIncluye el historial visual aprobado: miniaturas de partituras locales, iconos de práctica, valoraciones más visibles y apertura al tocar la tarjeta. Hoy muestra horas y minutos en tiempo y objetivo semanal. Se conservan registros, partituras, anotaciones y grabaciones.';
 beta15.notes.ca='Progrés reuneix una ratxa musical amb les gravacions d’aquesta setmana. Toca la ratxa per veure’n el calendari i el detall; toca les gravacions per obrir Multimèdia a la setmana actual. Es mantenen les regles setmanals de pràctica i objectiu.\n\nMultimèdia mostra una setmana per defecte. Toca el títol del mes per desplegar-lo i torna’l a tocar per tornar enrere. Les fletxes canvien el període i la llista el segueix. Si la setmana travessa dos mesos, s’anomenen tots dos. Només es ressalten dates amb gravacions: turquesa per a àudio, coral per a vídeo i tots dos en dies mixtos, amb comptadors separats. Sense filtres addicionals ni paràgrafs explicatius.\n\nInclou l’historial visual aprovat: miniatures de partitures locals, icones de pràctica, valoracions més visibles i obertura en tocar la targeta. Avui mostra hores i minuts al temps i objectiu setmanal. Es conserven registres, partitures, anotacions i gravacions.';
}

const beta21=releases.find(r=>r.version==='6.1.0-beta.21');
if(beta21){
 beta21.notes.es='Completa una clase planificada con fecha y duración reales, valoración opcional, partituras del repertorio, comentarios y próximo paso. Editar clase completada actualiza el mismo resultado del historial. El plan original y las demás citas de una serie quedan independientes; las clases completadas dejan de programar avisos.\n\nGuarda las demostraciones del profesor junto a la clase: asocia audio/vídeo ya guardado o usa Grabar al profesor para enlazar una nueva toma automáticamente al guardarla. Puedes reproducirla y compartirla desde la clase y su resultado. Quitar una asociación conserva la grabación. Se mantienen las partituras, anotaciones, progreso y archivos originales.\n\nIncluye las animaciones Ondas de seda, Órbita y Mixer, controles de cámara y compartir de Android de beta20.';
 beta21.notes.ca='Completa una classe planificada amb data i durada reals, valoració opcional, partitures del repertori, comentaris i proper pas. Editar classe completada actualitza el mateix resultat de l’historial. El pla original i les altres cites d’una sèrie queden independents; les classes completades deixen de programar avisos.\n\nDesa les demostracions del professor amb la classe: associa àudio/vídeo ja desat o fes servir Gravar el professor per enllaçar una nova presa automàticament en desar-la. Pots reproduir-la i compartir-la des de la classe i el seu resultat. Treure una associació conserva la gravació. Es mantenen les partitures, anotacions, progrés i fitxers originals.\n\nInclou les animacions Ones de seda, Òrbita i Mixer, controls de càmera i compartir d’Android de beta20.';
}

const beta22=releases.find(r=>r.version==='6.1.0-beta.22');
if(beta22){
 beta22.notes.es='La práctica en curso se conserva en su propio dispositivo mientras se sincronizan el historial terminado, las partituras y las anotaciones. Una práctica pendiente del móvil ya no compite con el espacio vacío que deja la tablet al terminar. Se conserva el punto de continuación local; la práctica en marcha, las partituras abiertas, la edición y la grabación siguen aplazando los cambios recibidos. Los conflictos antiguos limitados a la práctica actual se recuperan tras una lectura nueva; los demás siguen requiriendo revisión.\n\nDrive muestra la fase de sincronización y la última comprobación, con una acción para pausar. Las esperas de autorización y transferencia tienen límites. Los cambios pendientes se conservan y los reintentos incrementales reutilizan sus identificadores; las respuestas tardías no sustituyen cambios posteriores. Volver a abrir la app puede recuperar fallos temporales.\n\nLas copias de grabaciones aceptan que Drive no proporcione su campo opcional de checksum, manteniendo la comprobación de los bytes reales. Incluye las clases completadas y las grabaciones del profesor de beta21.';
 beta22.notes.ca='La pràctica en curs es conserva al seu dispositiu mentre se sincronitzen l’historial acabat, les partitures i les anotacions. Una pràctica pendent del mòbil ja no competeix amb l’espai buit que deixa la tauleta en acabar. Es conserva el punt de continuació local; la pràctica en marxa, les partitures obertes, l’edició i la gravació continuen ajornant els canvis rebuts. Els conflictes antics limitats a la pràctica actual es recuperen després d’una lectura nova; els altres continuen requerint revisió.\n\nDrive mostra la fase de sincronització i la darrera comprovació, amb una acció per posar-la en pausa. Les esperes d’autorització i transferència tenen límits. Es conserven els canvis pendents i els reintents incrementals reutilitzen els identificadors; les respostes tardanes no substitueixen canvis posteriors. Tornar a obrir l’app pot recuperar errors temporals.\n\nLes còpies de gravacions accepten que Drive no proporcioni el seu camp opcional de checksum, mantenint la comprovació dels bytes reals. Inclou les classes completades i les gravacions del professor de beta21.';
}

const beta611=releases.find(r=>r.version==='6.1.1-beta.1');
if(beta611){
 beta611.notes.es="El reloj de práctica avanza con regularidad y mantiene los dígitos estables. En PDF y MusicXML, tocar el reloj mientras editas guarda los cambios, cierra la edición y mantiene la práctica en pausa. Tócalo de nuevo para continuar.";
 beta611.notes.ca="El rellotge de pràctica avança amb regularitat i manté els dígits estables. En PDF i MusicXML, tocar el rellotge mentre edites desa els canvis, tanca l’edició i manté la pràctica en pausa. Torna’l a tocar per continuar.";
}

const beta612=releases.find(r=>r.version==='6.1.1-beta.2');
if(beta612){
 beta612.notes.es='Las demostraciones animadas de Hanon 1–10 recorren el ascenso y el descenso completos. Un único teclado fijo distingue las teclas pulsadas de la mano izquierda en azul y la derecha en naranja. Los dedos libres se recogen, preparan y vuelven a abrir mientras el dedo que toca mantiene su apoyo. Reproduce lentamente, avanza nota a nota o mira cada mano por separado. La tarjeta de calentamiento muestra la posición inicial del ejercicio.';
 beta612.notes.ca='Les demostracions animades de Hanon 1–10 recorren l’ascens i el descens complets. Un únic teclat fix distingeix les tecles premudes de la mà esquerra en blau i la dreta en taronja. Els dits lliures es recullen, preparen i tornen a obrir mentre el dit que toca manté el suport. Reprodueix lentament, avança nota a nota o mira cada mà per separat. La targeta d’escalfament mostra la posició inicial de l’exercici.';
}

const beta613=releases.find(r=>r.version==='6.1.1-beta.3');
if(beta613){
 beta613.notes.es="Partituras Hanon más despejadas, con compases adaptados a la pantalla y notas separadas de las barras. Las clases abren directamente la partitura y conservan el tiempo practicado por obra al pausar y reanudar. Encabezado corregido al volver de una práctica.";
 beta613.notes.ca="Partitures Hanon més clares, amb compassos adaptats a la pantalla i notes separades de les barres. Les classes obren directament la partitura i conserven el temps practicat per obra en pausar i reprendre. Capçalera corregida en tornar d’una pràctica.";
}

const beta614=releases.find(r=>r.version==='6.1.1-beta.4');
if(beta614){
 beta614.notes.en="Complete new hand animations for Hanon 1–10, with ascent and descent, both or separate hands, moving keys and hand-specific colors. Includes finger preparation, gathering and reopening, slow playback and note-by-note stepping. Scrolling dialogs keep Close visible at the top. Notebook data and progress are retained.";
 beta614.notes.es="Nuevas animaciones completas de manos para Hanon 1–10, con ascenso y descenso, manos juntas o por separado, teclas móviles y colores para cada mano. Incluyen preparación, recogida y apertura de los dedos, reproducción lenta y avance nota a nota. Los diálogos con desplazamiento mantienen Cerrar visible arriba. Se conservan el cuaderno y su progreso.";
 beta614.notes.ca="Noves animacions completes de mans per a Hanon 1–10, amb ascens i descens, mans juntes o separades, tecles mòbils i colors per a cada mà. Inclouen preparació, recollida i obertura dels dits, reproducció lenta i avanç nota a nota. Els diàlegs amb desplaçament mantenen Tanca visible a dalt. Es conserven el quadern i el progrés.";
}

const compactHanon=releases.find(r=>r.version==='6.1.1-beta.5');
if(compactHanon){
 compactHanon.notes.en='The app is now 44.6 MB, retaining all ten complete new Hanon exercises offline at 720 × 400. Includes both or separate hands, slow playback, note stepping and persistent top Close controls. Original editable Blender sources are preserved for future revisions.';
 compactHanon.notes.es='La app ocupa 44,6 MB y conserva los diez ejercicios nuevos completos de Hanon sin conexión a 720 × 400. Incluye ambas manos o cada mano por separado, velocidad lenta, saltos por nota y Cerrar visible arriba. Las fuentes editables de Blender quedan conservadas para futuras revisiones.';
 compactHanon.notes.ca='L’app ocupa 44,6 MB i conserva els deu exercicis nous complets de Hanon sense connexió a 720 × 400. Inclou totes dues mans o cada mà per separat, velocitat lenta, salts per nota i Tanca visible a dalt. Les fonts editables de Blender es conserven per a futures revisions.';
}

const beta616=releases.find(r=>r.version==='6.1.1-beta.6');
if(beta616){
 const tagged=await readFile(new URL('../../docs/releases/6.1.1-beta.6-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca']])beta616.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();
}

const beta617=releases.find(r=>r.version==='6.1.1-beta.7');
if(beta617){
 const tagged=await readFile(new URL('../../docs/releases/6.1.1-beta.7-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca']])beta617.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();
}

const beta618=releases.find(r=>r.version==='6.1.1-beta.8');
if(beta618){
 const tagged=await readFile(new URL('../../docs/releases/6.1.1-beta.8-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca']])beta618.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();
}

const beta619=releases.find(r=>r.version==='6.1.1-beta.9');
if(beta619){
 const tagged=await readFile(new URL('../../docs/releases/6.1.1-beta.9-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca']])beta619.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();
}

const stable611=releases.find(r=>r.version==='6.1.1');
if(stable611){
 const tagged=await readFile(new URL('../../docs/releases/6.1.1-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca']])stable611.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();
}

const recoveryBeta=releases.find(r=>r.version==='6.1.2-beta.1');
if(recoveryBeta){
 recoveryBeta.notes.es='Renombra el cuaderno conectado a Drive sin cambiar su identidad. Compara cuadernos con el mismo nombre por sesiones, práctica semanal, última práctica, obras y objetivo. El QR identifica el archivo concreto. Al conectar o sincronizar manualmente se comprueba el historial completo de cambios disponibles. Las copias JSON locales indican beta o estable, versión y fecha; los archivos de audio y vídeo se copian por separado.';
 recoveryBeta.notes.ca='Canvia el nom del quadern connectat a Drive sense canviar-ne la identitat. Compara quaderns amb el mateix nom per sessions, pràctica setmanal, darrera pràctica, obres i objectiu. El QR identifica el fitxer concret. En connectar o sincronitzar manualment es comprova tot l’historial de canvis disponibles. Les còpies JSON locals indiquen beta o estable, versió i data; els fitxers d’àudio i vídeo es copien per separat.';
}

const manageBeta=releases.find(r=>r.version==='6.1.2-beta.2');
if(manageBeta)Object.assign(manageBeta.notes,{"es": "Gestionar sincronización ahora organiza el cuaderno y la cuenta, el interruptor automático, el QR y la copia local. Las opciones de recuperación quedan agrupadas. Pausar o reanudar mantiene la ventana abierta. Incluye las mejoras anteriores de recuperación del historial de Drive.", "ca": "Gestiona la sincronització ara organitza el quadern i el compte, l’interruptor automàtic, el QR i la còpia local. Les opcions de recuperació queden agrupades. Posar en pausa o reprendre manté la finestra oberta. Inclou les millores anteriors de recuperació de l’historial de Drive."});

const midiBeta=releases.find(r=>r.version==='6.1.4-beta.2');
if(midiBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])midiBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const controlsBeta=releases.find(r=>r.version==='6.1.4-beta.3');
if(controlsBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])controlsBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const playbackBeta=releases.find(r=>r.version==='6.1.4-beta.4');
if(playbackBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])playbackBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const firstNoteBeta=releases.find(r=>r.version==='6.1.4-beta.5');
if(firstNoteBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])firstNoteBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const timingBeta=releases.find(r=>r.version==='6.1.4-beta.6');
if(timingBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.6-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])timingBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const calendarBeta=releases.find(r=>r.version==='6.1.4-beta.7');
if(calendarBeta){const tagged=await readFile(new URL('../../docs/releases/6.1.4-beta.7-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])calendarBeta.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const stable614=releases.find(r=>r.version==='6.1.4');
if(stable614){const tagged=await readFile(new URL('../../docs/releases/6.1.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,locale] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])stable614.notes[lang]=tagged.split('<'+locale+'>')[1].split('</'+locale+'>')[0].trim();}

const connectionBeta=releases.find(r=>r.version==='6.1.5-beta.2');
if(connectionBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))connectionBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const fastSyncBeta=releases.find(r=>r.version==='6.1.5-beta.3');
if(fastSyncBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca'}))fastSyncBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const guidedBackupBeta=releases.find(r=>r.version==='6.1.5-beta.4');
if(guidedBackupBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca'}))guidedBackupBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const folderFixBeta=releases.find(r=>r.version==='6.1.5-beta.5');
if(folderFixBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca'}))folderFixBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const identityBeta=releases.find(r=>r.version==='6.1.5-beta.6');
if(identityBeta){const text=await readFile(new URL('../../docs/releases/6.1.5-beta.6-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca'}))identityBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const stable615=releases.find(r=>r.version==='6.1.5');
if(stable615){const text=await readFile(new URL('../../docs/releases/6.1.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))stable615.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const manualSyncBeta=releases.find(r=>r.version==='6.1.6-beta.2');
if(manualSyncBeta){const text=await readFile(new URL('../../docs/releases/6.1.6-beta.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))manualSyncBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const syncCopyBeta=releases.find(r=>r.version==='6.1.6-beta.3');
if(syncCopyBeta){const text=await readFile(new URL('../../docs/releases/6.1.6-beta.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))syncCopyBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const stable620=releases.find(r=>r.version==='6.2.0');
if(stable620){const text=await readFile(new URL('../../docs/releases/6.2.0-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))stable620.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}
const savedZIPBeta=releases.find(r=>r.version==='6.1.6-beta.5');
if(savedZIPBeta){const text=await readFile(new URL('../../docs/releases/6.1.6-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))savedZIPBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}
const independentBackupBeta=releases.find(r=>r.version==='6.1.6-beta.4');
if(independentBackupBeta){const text=await readFile(new URL('../../docs/releases/6.1.6-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))independentBackupBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const practiceBeta=releases.find(r=>r.version==='6.2.1-beta.1');
if(practiceBeta){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.1-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))practiceBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const pendingPracticeBeta=releases.find(r=>r.version==='6.2.1-beta.2');
if(pendingPracticeBeta){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))pendingPracticeBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const beta115=releases.find(r=>r.version==='6.2.1-beta.3');
if(beta115){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))beta115.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const beta116=releases.find(r=>r.version==='6.2.1-beta.4');
if(beta116){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))beta116.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const beta117=releases.find(r=>r.version==='6.2.1-beta.5');
if(beta117){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))beta117.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const beta118=releases.find(r=>r.version==='6.2.1-beta.6');
if(beta118){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.6-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))beta118.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const musicXMLBeta=releases.find(r=>r.version==='6.2.1-beta.8');
if(musicXMLBeta){const text=await readFile(new URL('../../docs/releases/6.2.1-beta.8-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))musicXMLBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const stable621=releases.find(r=>r.version==='6.2.1');
if(stable621){const text=await readFile(new URL('../../docs/releases/6.2.1-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))stable621.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const practiceTimingBeta122=releases.find(r=>r.version==='6.2.2-beta.1');
if(practiceTimingBeta122){const text=await readFile(new URL('../../docs/releases/6.2.2-beta.1-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))practiceTimingBeta122.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const stablePractice622=releases.find(r=>r.version==='6.2.2');
if(stablePractice622){const text=await readFile(new URL('../../docs/releases/6.2.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))stablePractice622.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const scoreControlsBeta124=releases.find(r=>r.version==='6.2.2-beta.2');
if(scoreControlsBeta124){const text=await readFile(new URL('../../docs/releases/6.2.2-beta.2-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))scoreControlsBeta124.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const todayBeta125=releases.find(r=>r.version==='6.2.2-beta.3');
if(todayBeta125){const text=await readFile(new URL('../../docs/releases/6.2.2-beta.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))todayBeta125.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const persistentVideoBeta126=releases.find(r=>r.version==='6.2.2-beta.4');
if(persistentVideoBeta126){const text=await readFile(new URL('../../docs/releases/6.2.2-beta.4-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))persistentVideoBeta126.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const todayPaletteBeta127=releases.find(r=>r.version==='6.2.2-beta.5');
if(todayPaletteBeta127){const text=await readFile(new URL('../../docs/releases/6.2.2-beta.5-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))todayPaletteBeta127.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const stable623=releases.find(r=>r.version==='6.2.3');
if(stable623){const text=await readFile(new URL('../../docs/releases/6.2.3-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))stable623.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const clockBeta129=releases.find(r=>r.version==='6.2.4-beta.1');
if(clockBeta129){const text=await readFile(new URL('../../docs/releases/6.2.4-beta.1-release-notes.txt',import.meta.url),'utf8');for(const [lang,tag] of Object.entries({en:'en-US',es:'es-ES',ca:'ca',de:'de-DE',hu:'hu-HU'}))clockBeta129.notes[lang]=text.split('<'+tag+'>')[1].split('</')[0].trim();}

const interfaceBeta=releases.find(release=>release.version==='6.2.4-beta.2');
if(interfaceBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.2-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])interfaceBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

const navigationBeta=releases.find(release=>release.version==='6.2.4-beta.3');
if(navigationBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.3-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])navigationBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

const precisePracticeBeta=releases.find(release=>release.version==='6.2.4-beta.6');
if(precisePracticeBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.6-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])precisePracticeBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

const summaryBeta=releases.find(release=>release.version==='6.2.4-beta.7');
if(summaryBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.7-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])summaryBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

const clarityBeta=releases.find(release=>release.version==='6.2.4-beta.8');
if(clarityBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.8-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])clarityBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

const scoreGestureBeta=releases.find(release=>release.version==='6.2.4-beta.9');
if(scoreGestureBeta){
 const text=await readFile(new URL('../../docs/releases/6.2.4-beta.9-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])scoreGestureBeta.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}

for(const version of ['6.2.4-beta.11','6.2.4-beta.12','6.2.4-beta.13','6.2.4-beta.14','6.2.5','6.2.6','6.2.6-beta.1','6.2.6-beta.2','6.2.6-beta.3','6.3.0-beta.1','6.3.0-beta.2','6.3.0-beta.3','6.3.0-beta.4','6.3.0-beta.5','6.3.0','6.3.1-beta.1','6.3.1-beta.2','6.3.1-beta.3','7.0.0-beta.1','7.0.0-beta.5','7.0.0-beta.6','7.0.0-165','7.0.0-166','7.0.0-167','7.0.0-168','7.0.0-169','7.0.0','7.0.1-beta.1','7.0.1-beta.2','7.0.1-beta.3','7.0.1-beta.4','7.0.1-beta.5','7.0.1-beta.7','7.0.1-beta.8','7.0.1-beta.10','7.0.1-beta.11','7.0.1-beta.12','7.0.1-beta.13','7.0.1-beta.14','7.1.0','7.1.1-beta.1','7.1.1-beta.2','7.1.1-beta.3','7.1.1-beta.4','7.1.1-beta.5','7.1.1-beta.6','7.1.1-beta.7']){
 const release=releases.find(item=>item.version===version);
 if(!release)continue;
 const text=await readFile(new URL('../../docs/releases/'+version+'-release-notes.txt',import.meta.url),'utf8');
 for(const [lang,tag] of [['en','en-US'],['es','es-ES'],['ca','ca'],['de','de-DE'],['hu','hu-HU']])release.notes[lang]=text.split('<'+tag+'>')[1].split('</'+tag+'>')[0].trim();
}
