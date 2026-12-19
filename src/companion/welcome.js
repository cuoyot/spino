import { icon } from './icons.js';
import { profileIcon } from './profile-view.js';
import { getAppLanguage } from './locale.js';
import './welcome.css';

const copy = {
  en: {
    title: 'Where would you like to start?', skip: 'Skip',
    reading: ['I want to learn to read music', 'Play your first three notes on screen.'],
    pdf: ['I want to practise a piece', 'Open a PDF and annotate the score.'],
    repertoire: ['I want to organise my repertoire', 'Add pieces and group them with tags.'],
    profile: 'Edit my profile', hint: 'Language, level and weekly goal',
  },
  es: {
    title: '¿Por dónde quieres empezar?', skip: 'Saltar',
    reading: ['Quiero aprender a leer partituras', 'Toca tus tres primeras notas en pantalla.'],
    pdf: ['Quiero practicar una obra', 'Abre un PDF y haz anotaciones en la partitura.'],
    repertoire: ['Quiero organizar mi repertorio', 'Añade obras y agrúpalas con etiquetas.'],
    profile: 'Actualizar mi perfil', hint: 'Idioma, nivel y objetivo semanal',
  },
  ca: {
    title: 'Per on vols començar?', skip: 'Ometre',
    reading: ['Vull aprendre a llegir partitures', 'Toca les tres primeres notes a la pantalla.'],
    pdf: ['Vull practicar una obra', 'Obre un PDF i fes anotacions a la partitura.'],
    repertoire: ['Vull organitzar el meu repertori', 'Afegeix obres i agrupa-les amb etiquetes.'],
    profile: 'Actualitzar el meu perfil', hint: 'Idioma, nivell i objectiu setmanal',
  },
  de: {
    title: 'Womit möchtest du anfangen?', skip: 'Überspringen',
    reading: ['Ich möchte Noten lesen lernen', 'Spiele deine ersten drei Töne auf dem Bildschirm.'],
    pdf: ['Ich möchte ein Stück üben', 'Öffne eine PDF und mache Notizen in den Noten.'],
    repertoire: ['Ich möchte mein Repertoire ordnen', 'Füge Stücke hinzu und gruppiere sie mit Tags.'],
    profile: 'Profil bearbeiten', hint: 'Sprache, Spielniveau und Wochenziel',
  },
  hu: {
    title: 'Mivel szeretnél kezdeni?', skip: 'Kihagyás',
    reading: ['Megtanulok kottát olvasni', 'Játszd el az első három hangot a képernyőn.'],
    pdf: ['Gyakorolni szeretnék egy darabot', 'Nyiss meg egy PDF-et, és jegyzetelj a kottába.'],
    repertoire: ['Rendszerezem a repertoáromat', 'Adj hozzá darabokat, és csoportosítsd őket címkékkel.'],
    profile: 'Profil szerkesztése', hint: 'Nyelv, tudásszint és heti cél',
  },
};

export function welcomeMarkup(lang = getAppLanguage()) {
  const t = copy[lang] || copy.en;
  const choice = (id, symbol) => `<button type="button" class="cp-intent" data-start="${id}">
    <span class="cp-intent-symbol">${symbol}</span>
    <span><strong>${t[id][0]}</strong><small>${t[id][1]}</small></span>
    ${profileIcon('chevron')}
  </button>`;
  return `<section class="cp-welcome">
    <header><span><img src="./brand/spino-icon-64.png" alt="" width="40" height="40">SPino</span>
      <button type="button" data-tour="skip">${t.skip}</button></header>
    <h2 tabindex="-1" id="cp-tour-title" autofocus>${t.title}</h2>
    <div class="cp-intents">${choice('reading',icon('repertoire'))}${choice('pdf',icon('edit'))}${choice('repertoire',profileIcon('library'))}</div>
    <button type="button" data-start="profile">${profileIcon('user')}<span><strong>${t.profile}</strong><small>${t.hint}</small></span></button>
  </section>`;
}
