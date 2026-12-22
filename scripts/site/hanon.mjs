import {practiceLink} from './practice-links.mjs';
import { HANON } from '../../src/companion/warmups.js';

const copy = {
  en:{
    intro:'Charles-Louis Hanon’s exercises move a short pattern up and down the keyboard. Once you know the notes, you can listen for a rushed change of position or a finger that plays louder than the rest.',
    study:'Exercise 1', title:'Eight notes. One step higher.', action:'Starting note', names:['C','D','E','F','G','A','B'],
    hands:['Right hand','Left hand'], key:'1 is the thumb, 5 the little finger. Play the left hand an octave lower.',
    challenge:'Play the pattern starting on C, then start on D with the same fingers. Can you keep the pulse between the last E and the next D?',
    listen:'What to listen for',
    tips:[['Even sound','Start slowly with one hand. Listen for a note that sticks out as you come back down. Play it again, this time softly.'],['Hands together','Once each hand feels comfortable, put them together. Listen for a single attack as the two hands land an octave apart.'],['Back to the piece','Choose a passage with a similar move. Play two bars at a comfortable tempo and listen for the same steady pulse.']],
    app:'In SPino', guide:'Add an optional warm-up to your piano routine. Choose one of the first ten exercises or rotate a series. Slow down the hand guide or step through one note at a time.'
  },
  es:{
    intro:'Los ejercicios de Charles-Louis Hanon repiten un dibujo corto en distintas zonas del teclado. Cuando ya sabes qué notas vienen, puedes escuchar si te aceleras al cambiar de posición o si un dedo suena más fuerte que los demás.',
    study:'Ejercicio 1', title:'Ocho notas. Un paso más arriba.', action:'Nota de partida', names:['Do','Re','Mi','Fa','Sol','La','Si'],
    hands:['Mano derecha','Mano izquierda'], key:'El 1 es el pulgar y el 5, el meñique. La izquierda toca una octava más abajo.',
    challenge:'Toca el dibujo desde do. Después, empieza en re con los mismos dedos. ¿Puedes mantener el pulso entre el último mi y el re del siguiente grupo?',
    listen:'En qué fijarte al tocar',
    tips:[['Un sonido uniforme','Empieza despacio con una mano. Escucha si al bajar sobresale alguna nota. Repite el dibujo tocando más suave.'],['Las dos manos juntas','Cuando cada mano vaya cómoda, júntalas. Las notas están a una octava de distancia. Intenta que se oiga un solo ataque.'],['De vuelta a tu pieza','Busca un pasaje con un movimiento parecido. Toca dos compases a un tempo cómodo y escucha si mantienes ese mismo pulso.']],
    app:'En SPino', guide:'Puedes empezar tu rutina de piano con un calentamiento opcional. Elige uno de los diez primeros ejercicios o alterna varios en una serie. En la guía de manos puedes reducir la velocidad o avanzar nota a nota.'
  },
  ca:{
    intro:'Els exercicis de Charles-Louis Hanon repeteixen un dibuix curt en diferents zones del teclat. Quan ja saps quines notes venen, pots escoltar si t’acceleres en canviar de posició o si un dit sona més fort que els altres.',
    study:'Exercici 1', title:'Vuit notes. Un pas més amunt.', action:'Nota de partida', names:['Do','Re','Mi','Fa','Sol','La','Si'],
    hands:['Mà dreta','Mà esquerra'], key:'L’1 és el polze i el 5, el dit petit. L’esquerra toca una octava més avall.',
    challenge:'Toca el dibuix des del do. Després, comença en re amb els mateixos dits. Pots mantenir el pols entre el darrer mi i el re del grup següent?',
    listen:'En què cal fixar-se',
    tips:[['Un so uniforme','Comença a poc a poc amb una mà. Escolta si en baixar sobresurt cap nota. Repeteix el dibuix tocant més fluix.'],['Les dues mans juntes','Quan et sentis còmode amb cada mà, ajunta-les. Les notes són a una octava de distància. Intenta que se senti un sol atac.'],['Torna a la peça','Busca un passatge amb un moviment semblant. Toca dos compassos a un tempo còmode i escolta si mantens el mateix pols.']],
    app:'A SPino', guide:'Pots començar la rutina de piano amb un escalfament opcional. Tria un dels deu primers exercicis o alterna’n uns quants en una sèrie. A la guia de mans pots reduir la velocitat o avançar nota a nota.'
  },
  de:{
    intro:'Die Übungen von Charles-Louis Hanon wiederholen ein kurzes Muster in verschiedenen Lagen. Sobald du die Noten kennst, hörst du leichter, ob du beim Lagenwechsel schneller wirst oder ein Finger lauter spielt als die anderen.',
    study:'Übung 1', title:'Acht Töne. Eine Stufe höher.', action:'Anfangston', names:['C','D','E','F','G','A','H'],
    hands:['Rechte Hand','Linke Hand'], key:'1 steht für den Daumen, 5 für den kleinen Finger. Die linke Hand spielt eine Oktave tiefer.',
    challenge:'Beginne auf C, dann mit demselben Fingersatz auf D. Bleibst du zwischen dem letzten E und dem D der nächsten Gruppe im Puls?',
    listen:'Worauf du achten kannst',
    tips:[['Gleichmäßiger Klang','Spiele langsam mit einer Hand. Sticht auf dem Rückweg ein Ton heraus? Spiele das Muster noch einmal leiser.'],['Beide Hände zusammen','Sobald du mit jeder Hand sicher bist, spiele mit beiden. Die Töne liegen eine Oktave auseinander und sollen gleichzeitig erklingen.'],['Zurück zum Stück','Suche eine Stelle mit einer ähnlichen Bewegung. Spiele zwei Takte in einem angenehmen Tempo. Bleibt der Puls gleichmäßig?']],
    app:'In SPino', guide:'Du kannst deine Übungsroutine mit dem Aufwärmen beginnen. Wähle eine der ersten zehn Übungen oder wechsle zwischen mehreren. Die Handbewegungen kannst du langsamer oder Ton für Ton verfolgen.'
  },
  hu:{
    intro:'Charles-Louis Hanon gyakorlatai egy rövid mintát ismételnek a billentyűzet különböző részein. Ha már ismered a hangokat, jobban hallod, hogy fekvésváltáskor felgyorsulsz-e, vagy valamelyik ujjad hangosabban játszik-e a többinél.',
    study:'1. gyakorlat', title:'Nyolc hang. Egy fokkal feljebb.', action:'Kezdőhang', names:['C','D','E','F','G','A','H'],
    hands:['Jobb kéz','Bal kéz'], key:'Az 1 a hüvelykujj, az 5 a kisujj. A bal kéz egy oktávval mélyebben játszik.',
    challenge:'Kezdd C-ről, majd azonos ujjrenddel lépj tovább D-re. Egyenletes marad a lüktetés az utolsó E és a következő csoport első D hangja között?',
    listen:'Mire figyelj játék közben?',
    tips:[['Egyenletes hangzás','Kezdd lassan, egy kézzel. Figyeld meg, hogy lefelé kiugrik-e valamelyik hang. Ismételd meg halkabban.'],['Két kézzel','Ha külön már kényelmesen megy, játssz két kézzel. Az egy oktávra lévő hangok egyszerre szólaljanak meg.'],['Vissza a darabhoz','Keress hasonló mozdulatot a darabodban. Játssz két ütemet kényelmes tempóban. Egyenletes marad a lüktetés?']],
    app:'Az SPinóban', guide:'Kezdheted a gyakorlást bemelegítéssel. Válassz az első tíz gyakorlatból egyet, vagy váltogass többet egy sorozatban. A kézmozgást lassítva vagy hangonként is követheted.'
  }
};

// The same eight notes and fingerings as the ascending exercise in the app.
const pattern = HANON[0].up;
function fingering(c, start) {
  const notes = pattern.steps.map(step => c.names[start+step]);
  return `<table class="hn-pattern"><thead><tr><th scope="col">${c.study}</th>${notes.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead>
  <tbody>${[pattern.right,pattern.left].map((row,hand)=>`<tr><th scope="row">${c.hands[hand]}</th>${row.map(f=>`<td>${f}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

export function hanon(t) {
  const c = copy[t.lang];
  const video = t.root+'media/hanon-warmups-2026-10-20';
  return `<section id="hanon" class="hanon-demo" aria-labelledby="hanon-title">
    <div class="hn-lead"><div><h2 id="hanon-title">${t.hanon.title}</h2><p>${c.intro}</p></div>
      <figure><video controls playsinline preload="none" width="1920" height="804" data-poster="${video}.jpg" aria-label="${t.hanon.label}" aria-describedby="hanon-caption"><source src="${video}.mp4" type="video/mp4"><a href="${video}.mp4">${t.hanon.fallback}</a></video><figcaption id="hanon-caption"><span>${t.hanon.caption}</span><a href="${video}-credits.txt">${t.hanon.credits}</a></figcaption></figure>
    </div>
    <div class="hn-demo">
      <div><h3>${c.title}</h3><p>${c.challenge}</p></div>
      <fieldset><legend>${c.action}</legend>
        ${[0,1].map(n=>`<input type="radio" class="sr" name="hn-start" id="hn-start-${n}" ${n?'':'checked'}><label for="hn-start-${n}">${c.names[n]}</label>`).join('')}
        ${fingering(c,0)}${fingering(c,1)}<p>${c.key}</p>
      </fieldset>
    </div>
    <p>${practiceLink(t.lang, "hanon")}</p>
    <h3 class="hn-listen">${c.listen}</h3>
    <ol class="hn-tips">${c.tips.map(([label,body])=>`<li><h4>${label}</h4><p>${body}</p></li>`).join('')}</ol>
    <div class="hn-app"><div><h3>${c.app}</h3><p>${c.guide}</p></div><a class="cta" href="#downloads">${({en:'Download',es:'Descargar',ca:'Descarrega',de:'Download',hu:'Letöltés'})[t.lang]} SPino</a></div>
  </section>`;
}
