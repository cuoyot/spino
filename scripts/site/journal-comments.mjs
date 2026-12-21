import {escapeHtml as esc} from './seo.mjs';

const copy = {
  en: ['Comments','What works well for you in SPino? What would you change?','Your comment','Name or nickname (optional)','Send for review',
    'I read each comment before publishing it. Your message and chosen name will be public if approved. Please leave out personal details.',
    'Sending uses Cloudflare Turnstile to prevent spam.', 'No comments yet.', 'Anonymous', 'Author', 'Show more comments',
    'Thanks! Your comment is awaiting review.', 'Comments are temporarily unavailable.', 'Please try again.', 'Your comment could not be sent. Your draft is still here.', 'Verifying…','Request removal'],
  es: ['Comentarios','¿Qué te funciona bien en SPino y qué cambiarías?','Tu comentario','Nombre o alias (opcional)','Enviar para revisión',
    'Leo cada comentario antes de publicarlo. Si lo apruebo, se verán tu mensaje y el nombre que elijas. Evita incluir datos personales.',
    'Al enviar usamos Cloudflare Turnstile para evitar el spam.', 'Todavía no hay comentarios.', 'Anónimo', 'Autor', 'Ver más comentarios',
    '¡Gracias! Tu comentario está pendiente de revisión.', 'Los comentarios no están disponibles en este momento.', 'Volver a intentar', 'No se ha podido enviar. Tu texto sigue aquí.', 'Verificando…','Solicitar retirada'],
  ca: ['Comentaris','Què et funciona bé a SPino i què canviaries?','El teu comentari','Nom o àlies (opcional)','Envia per revisar',
    'Llegeixo cada comentari abans de publicar-lo. Si l’aprovo, es veuran el missatge i el nom que triïs. Evita incloure dades personals.',
    'Quan l’envies fem servir Cloudflare Turnstile per evitar el correu brossa.', 'Encara no hi ha comentaris.', 'Anònim', 'Autor', 'Mostra més comentaris',
    'Gràcies! El teu comentari està pendent de revisió.', 'Els comentaris no estan disponibles ara mateix.', 'Torna-ho a provar', 'No s’ha pogut enviar. El text continua aquí.', 'Verificant…','Sol·licita la retirada'],
  de: ['Kommentare','Was funktioniert für dich in SPino gut? Was würdest du ändern?','Dein Kommentar','Name oder Pseudonym (optional)','Zur Prüfung senden',
    'Ich lese jeden Kommentar vor der Veröffentlichung. Nach der Freigabe sind dein Text und dein gewählter Name öffentlich. Bitte gib keine persönlichen Daten an.',
    'Beim Senden nutzen wir Cloudflare Turnstile zum Spamschutz.', 'Noch keine Kommentare.', 'Anonym', 'Autor', 'Mehr Kommentare anzeigen',
    'Danke! Dein Kommentar wartet auf Freigabe.', 'Kommentare sind momentan nicht verfügbar.', 'Erneut versuchen', 'Senden fehlgeschlagen. Dein Text ist noch da.', 'Wird überprüft…','Entfernung beantragen'],
  hu: ['Hozzászólások','Mi működik jól számodra a SPinóban, és min változtatnál?','Hozzászólásod','Név vagy becenév (nem kötelező)','Küldés ellenőrzésre',
    'Minden hozzászólást elolvasok közzététel előtt. Jóváhagyás után az üzeneted és a választott neved nyilvános lesz. Ne adj meg személyes adatokat.',
    'Küldéskor a Cloudflare Turnstile szolgáltatást használjuk a kéretlen üzenetek ellen.', 'Még nincs hozzászólás.', 'Névtelen', 'Szerző', 'További hozzászólások',
    'Köszönöm! A hozzászólásod ellenőrzésre vár.', 'A hozzászólások jelenleg nem érhetők el.', 'Újrapróbálkozás', 'Sikertelen küldés. A szöveged megmaradt.', 'Ellenőrzés…','Eltávolítás kérése'],
};

export function commentsMarkup(lang,id) {
  const [title,question,message,alias,send,notice,protection,empty,anonymous,author,more,thanks,unavailable,retry,error,verifying,remove] = copy[lang];
  return `<section class="conversation" id="comments" data-entry="${esc(id)}" aria-labelledby="discussion-heading"
      data-empty="${esc(empty)}" data-anonymous="${esc(anonymous)}" data-author="${esc(author)}"
      data-thanks="${esc(thanks)}" data-unavailable="${esc(unavailable)}" data-error="${esc(error)}" data-verifying="${esc(verifying)}">
    <h2 id="discussion-heading">${esc(title)}</h2>
    <p class="question">${esc(question)}</p>
    <form hidden="hidden" method="post">
      <label>${esc(message)}<textarea name="message" rows="4" maxlength="1500" required="required" aria-describedby="comment-notice"></textarea></label>
      <div class="comment-bottom">
        <label>${esc(alias)}<input name="alias" maxlength="40" autocomplete="off"></label>
        <button class="send" type="submit">${esc(send)}</button>
      </div>
      <p class="notice" id="comment-notice">${esc(notice)} ${esc(protection)}
        <a href="mailto:support@spinoapp.com?subject=SPino%20journal%20${esc(id)}">${esc(remove)}</a>
      </p>
      <div class="verification"></div>
    </form>
    <p role="status" class="submission"></p>
    <ol class="thread"></ol>
    <p role="status" class="comment-status"></p>
    <button class="more" hidden="hidden" type="button">${esc(more)}</button>
    <button class="retry" hidden="hidden" type="button">${esc(retry)}</button>
    <noscript>${esc(unavailable)}</noscript>
  </section>`;
}
