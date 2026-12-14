const copy = {
  en: ['Request a feature', 'What would you like to do in SPino?', 'How would this help you practise? (optional)', 'Review and send your idea in your email app. Only your answers and the SPino version are included.', 'Open email', 'Copy message', 'Copied', 'Describe your idea first.'],
  es: ['Proponer una función', '¿Qué te gustaría poder hacer en SPino?', '¿Cómo te ayudaría a practicar? (opcional)', 'Revisa y envía la idea desde tu correo. Solo se incluyen tus respuestas y la versión de SPino.', 'Abrir correo', 'Copiar mensaje', 'Copiado', 'Escribe primero tu idea.'],
  ca: ['Proposa una funció', 'Què t’agradaria poder fer a SPino?', 'Com t’ajudaria a practicar? (opcional)', 'Revisa i envia la idea des del correu. Només s’hi inclouen les respostes i la versió de SPino.', 'Obre el correu', 'Copia el missatge', 'Copiat', 'Escriu primer la teva idea.'],
  de: ['Funktion vorschlagen', 'Was möchtest du in SPino tun können?', 'Wie würde dir das beim Üben helfen? (optional)', 'Prüfe und sende die Idee in deiner E-Mail-App. Nur deine Antworten und die SPino-Version werden übernommen.', 'E-Mail öffnen', 'Nachricht kopieren', 'Kopiert', 'Beschreibe zuerst deine Idee.'],
  hu: ['Funkció javaslata', 'Mit szeretnél csinálni a SPinóban?', 'Hogyan segítene a gyakorlásban? (nem kötelező)', 'Ellenőrizd és küldd el az ötletet a levelezőben. Csak a válaszokat és a SPino verzióját adjuk át.', 'Levelező megnyitása', 'Üzenet másolása', 'Másolva', 'Először írd le az ötleted.'],
};
export const featureHint = lang => ({
  es:'¿Qué te ayudaría a practicar?', ca:'Què t’ajudaria a practicar?',
  de:'Was würde dir beim Üben helfen?', hu:'Mi segítene a gyakorlásban?'
}[lang] || 'What would help you practise?');
export const featureLabel = lang => (copy[lang] || copy.en)[0];
const address = 'support@spinoapp.com';

export function featureDraft(version, idea, benefit) {
  const subject = '[SPino feature] ' + version;
  const body = [idea.trim(), benefit.trim(), 'SPino ' + version].filter(Boolean).join('\n\n');
  return {body, url: 'mailto:' + address + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)};
}

export function requestFeature(lang, version, dialog, showDialog, formEnd) {
  const [title, idea, benefit, hint, open, copyText, copied, missing] = copy[lang] || copy.en;
  showDialog(title, `<form id="feature-request">
    <label>${idea}<textarea name="idea" required maxlength="400" rows="3"></textarea></label>
    <label>${benefit}<textarea name="benefit" maxlength="300" rows="2"></textarea></label>
    <p class="muted">${hint}</p><p>${address}</p>
    <button type="submit" class="quiet" data-copy-request>${copyText}</button>
    <textarea readonly hidden aria-label="${copyText}"></textarea>
    ${formEnd(open)}</form>`, async (data, form, submit) => {
    if (!data.get('idea').trim()) throw new Error(missing);
    const draft = featureDraft(version, data.get('idea'), data.get('benefit'));
    if (!submit?.hasAttribute('data-copy-request')) {
      window.location.href = draft.url;
      return;
    }
    try {
      await navigator.clipboard.writeText(draft.body);
      submit.textContent = copied;
    } catch {
      const field = form.querySelector('[readonly]');
      field.value = draft.body;
      field.hidden = false;
      field.select();
    }
  });
  const form = dialog.querySelector('#feature-request');
  form.oninput = () => {
    form.querySelector('[data-copy-request]').textContent = copyText;
    form.querySelector('[readonly]').hidden = true;
  };
}
