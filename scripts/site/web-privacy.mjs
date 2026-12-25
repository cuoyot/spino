import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';

const policy = `<section id="web-cookies" style="max-width:48rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 system-ui">
<h2 lang="es">Privacidad y cookies de spinoapp.com</h2>
<p lang="es">Esta información se refiere solo a la web. SPino es gratis. No vendemos nada, tampoco tus datos. Nunca los usaremos para publicidad ni marketing, por eso no te pedimos permiso para esos fines.</p>
<p lang="es">Cloudflare Web Analytics nos ofrece estadísticas sin cookies. Solo si aceptas, Google Analytics 4 usa cookies <code>_ga</code> y <code>_ga_*</code> durante un máximo de 180 días para medir las visitas, las páginas vistas y los clics hacia las tiendas. Google procesa identificadores de navegador, datos del dispositivo, ubicación aproximada y procedencia de la visita. No enviamos el contenido de los comentarios, las partituras ni las grabaciones. Un clic no nos dice si instalaste la app.</p>
<p lang="es">Puedes rechazar estas cookies sin perder funciones. Recordamos tu decisión en este navegador durante 180 días. Puedes cambiarla en «Cookies» al pie de cualquier página. Al retirar tu permiso se borran las cookies de Analytics de este sitio en este navegador. La retirada no borra los datos ya recogidos.</p>
<p lang="es">Responsable: Miguel Ángel Coll Alonso · <a href="mailto:support@spinoapp.com">support@spinoapp.com</a>. <a href="https://policies.google.com/technologies/partner-sites?hl=es" rel="noreferrer">Cómo trata Google los datos</a> · <a href="https://www.cloudflare.com/web-analytics/" rel="noreferrer">Cloudflare Web Analytics</a>.</p>
<h2 id="web-cookies-en">Website privacy and cookies</h2>
<p>This section covers spinoapp.com only. SPino is free. We sell nothing, including your data. We never ask for marketing consent because we will never use your data for marketing or advertising.</p>
<p>Cloudflare Web Analytics provides cookie-free statistics. Only if you accept, Google Analytics 4 uses <code>_ga</code> and <code>_ga_*</code> cookies for up to 180 days to measure visits, page views and clicks to the app stores. Google processes browser identifiers, device information, approximate location and traffic sources. We do not send comment text, scores or recordings. Store clicks do not tell us whether you installed the app.</p>
<p>You can decline without losing any features. We store your choice in this browser for 180 days. Use “Cookies” at the bottom of any page to change it. Withdrawing consent clears this site's Analytics cookies in this browser. It does not erase previously collected data.</p>
<p>Controller: Miguel Ángel Coll Alonso · <a href="mailto:support@spinoapp.com">support@spinoapp.com</a>. <a href="https://policies.google.com/technologies/partner-sites" rel="noreferrer">How Google uses data</a> · <a href="https://www.cloudflare.com/web-analytics/" rel="noreferrer">Cloudflare Web Analytics</a>.</p>
</section>`;

export async function addWebPrivacy(out,{journalOnly=false}={}) {
  const sitemap=await readFile(join(out,'sitemap.xml'),'utf8');
  const tag='<script defer src="/web-privacy.js"></script>';
  for(const [,path] of sitemap.matchAll(/<loc>https:\/\/spinoapp\.com(\/[^<]*)<\/loc>/g)){
    if(journalOnly && !path.includes('/journal/')) continue;
    const filename=join(out,path,'index.html');
    const original=await readFile(filename,'utf8');
    if(!original.includes('</head>')) throw Error('Missing head in '+filename);
    let html=original.includes(tag)?original:original.replace('</head>',tag+'\n</head>');
    if(path==='/privacy/'){
      if(!html.includes('id="web-cookies"')) html=html.replace('</main>',policy+'\n</main>');
      else html=html.replace(/<section id="web-cookies"[\s\S]*?<\/section>/,policy);
      if(!html.includes('href="#web-cookies"')) html=html.replace('</nav>','<a href="#web-cookies">Cookies</a></nav>');
    }
    if(html!==original) await writeFile(filename,html);
  }
  await copyFile('scripts/site/web-privacy.js',join(out,'web-privacy.js'));
}
