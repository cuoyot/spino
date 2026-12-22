import { scoreIcon } from '../../src/companion/score-controls.js';
import { MARK_COLORS } from '../../src/companion/pdf-annotations.js';
import { localize } from '../../src/companion/locale.js';
import { escapeHtml } from './seo.mjs';

const descriptions = {
  en: 'Menuet in G, PDF score with fingerings, highlights and handwritten marks. The annotation tools are open and practice is paused at 12:48.',
  es: 'Minueto en sol, partitura PDF con digitación, resaltados y anotaciones a mano. Herramientas de edición abiertas y práctica en pausa en 12:48.',
  ca: 'Minuet en sol, partitura PDF amb digitació, ressaltats i anotacions a mà. Eines d’edició obertes i pràctica en pausa als 12:48.',
  de: 'Menuett in G, PDF-Noten mit Fingersätzen, Markierungen und handschriftlichen Notizen. Die Bearbeitung ist geöffnet, die Übungszeit bei 12:48 angehalten.',
  hu: 'G-dúr menüett, PDF-kotta ujjrenddel, kiemelésekkel és kézzel írt jegyzetekkel. A szerkesztő nyitva van, a gyakorlás 12:48-nál szünetel.'
};

const [red, blue, ochre, green] = MARK_COLORS;
const time = '12:48';
const icon = (name, x, y, size) => scoreIcon(name).replace('<svg ', `<svg x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" `);

// The marks use page-one coordinates in Allen Garvin’s public-domain Mutopia
// edition (2017/01/19-75). Keep the original PDF preview intact underneath.
function page(t) {
  return `<g transform="translate(74 0) scale(.925)">
    <image href="${t.root}img/menuet-bwv-anh-114.webp" width="1061" height="1500"/>
    <g fill="${blue}" text-anchor="middle" font-size="33" font-weight="700" stroke="white" stroke-width="3" paint-order="stroke fill">
      ${[225,269,297,326,355,396].map((x,i) => `<text x="${x}" y="${158 - Math.min(i,4)*2}">${[5,1,2,3,4,5][i]}</text>`).join('')}
    </g>
    <rect x="254" y="169" width="115" height="59" rx="4" fill="${ochre}" opacity=".24"/>
    <g fill="none" stroke="${red}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M259 229 Q302 257 364 228"/>
      <path class="score-ink" pathLength="1" d="M586 144 C570 141 560 164 576 172 S607 149 589 144 Q580 141 574 147"/>
      <path d="M519 116 Q547 114 564 141 L548 136 M564 141 L561 123"/>
    </g>
    <text x="316" y="350" fill="${green}" transform="rotate(-5 316 350)" font-size="40" font-family="Georgia,serif" font-style="italic">legato</text>
    <path d="M312 365 Q382 344 454 360" fill="none" stroke="${green}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="516" cy="399" rx="53" ry="37" fill="none" stroke="${red}" stroke-width="5.5" transform="rotate(-8 516 399)"/>
    <rect x="306" y="440" width="156" height="69" rx="4" fill="${ochre}" opacity=".24"/>
    <path d="M267 534 Q282 514 312 497 L290 496 M312 497 L304 517" fill="none" stroke="${blue}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

// This is an illustration, not an interactive copy of the editor. Condense
// the panel for the website but retain the app's tool glyphs and paused state.
function panel(t) {
  const ui = (en,es) => escapeHtml(localize(en,es,t.lang));
  const tools = ['read','select','pen','highlight','underline','text','erase','line','arrow','ellipse','rectangle'];
  const paused = ui('Paused','En pausa').toLocaleUpperCase(t.lang);
  const tabSize = t.lang === 'de' ? 21 : t.lang === 'ca' || t.lang === 'hu' ? 23 : 27;
  return `<g transform="translate(706 244) scale(.82)" text-anchor="middle" fill="#f3f6ff" color="#f3f6ff" font-weight="550">
    <rect width="402" height="483" rx="28" fill="#162137" fill-opacity=".99" stroke="#435471" stroke-width="2"/>
    <rect x="15" y="15" width="183" height="56" rx="13" fill="#355782" stroke="#96c6ff" stroke-width="2"/>
    <rect x="205" y="15" width="182" height="56" rx="13" fill="#202f49" stroke="#51627d"/>
    <g font-size="${tabSize}"><text x="107" y="52">${ui('Annotate','Anotar')}</text><text x="296" y="52">${ui('Framing','Encuadre')}</text></g>
    <g font-size="28">
      <text x="61" y="121" font-size="22" fill="#c5cee0">${ui('Fingers','Dedos')}</text>
      ${[1,2,3,4,5].map((n,i)=>`<rect x="${107+57*i}" y="87" width="51" height="48" rx="10" stroke="#53627a" fill="#23334d"/><text x="${133+57*i}" y="121">${n}</text>`).join('')}
    </g>
    ${tools.map((name,i)=>{
      const x = 43+(i%6)*63, y = 177+Math.floor(i/6)*62;
      return `<rect x="${x-28}" y="${y-28}" width="56" height="56" rx="12" fill="${name==='pen'?'#3a5a85':'#202f49'}" stroke="${name==='pen'?'#9cc7ff':'#435672'}" stroke-width="2"/>${icon(name,x,y,34)}`;
    }).join('')}
    ${icon('print',358,239,33)}
    <circle cx="40" cy="306" r="26" fill="none" stroke="#a9cfff" stroke-width="3"/>
    ${MARK_COLORS.map((color,i)=>`<circle cx="${40+i*52}" cy="306" r="18" fill="${color}" stroke="#f1f3fa" stroke-width="2.5"/>`).join('')}
    ${icon('undo',308,306,35)}<g opacity=".43">${icon('redo',362,306,35)}</g>
    <path d="M0 353H402" stroke="#53647f" stroke-width="2"/>
    <rect x="17" y="394" width="57" height="60" rx="14" fill="#bd223d"/>
    ${icon('record',45,424,35)}${icon('drag',108,424,30)}
    <circle cx="201" cy="405" r="74" fill="#162137"/>
    <circle cx="201" cy="405" r="65" fill="#915b18" stroke="#c58b3b" stroke-width="3"/>
    <text x="201" y="381" font-weight="700" font-size="${paused.length>9?12:16}">${paused}</text>
    <text x="201" y="422" font-size="38" font-weight="750">${time}</text>
    ${icon('done',201,444,24)}${icon('finish',297,424,32)}
    <rect x="330" y="394" width="56" height="60" rx="14" fill="#437ee9"/>${icon('done',358,424,37)}
  </g>`;
}

export function scoreHero(t) {
  return `<svg class="score-hero" viewBox="0 0 1061 663" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${descriptions[t.lang]}">
    <rect width="1061" height="663" fill="white"/>
    ${page(t)}
    <rect x="22" y="21" width="225" height="65" rx="18" fill="#22334e"/>
    <text x="42" y="64" font-size="29" fill="#d2dfef">${localize('Total','Total',t.lang)}</text>
    <text x="227" y="65" font-size="36" font-weight="700" fill="white" text-anchor="end">${time}</text>
    ${panel(t)}
  </svg>`;
}
