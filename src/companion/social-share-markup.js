function symbol(name) {
  const paths = {
    'arrow-right': 'M4 12h16m-6-6 6 6-6 6',
    'arrow-left': 'M20 12H4m6-6-6 6 6 6',
    'chevron-right': 'm9 6 6 6-6 6',
    'chevron-left': 'm15 6-6 6 6 6',
    'layout-grid': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'trash-2': 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
    'image-plus': 'M12 3H3v18h18V11M3 17l6-6 5 5 3-3 4 4M16 5h6m-3-3v6M7 7h1',
    close: 'M6 6l12 12M6 18 18 6',
    share: 'M12 15V3m-5 5 5-5 5 5M4 12v9h16v-9',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

export function editorMarkup(t, source) {
  return `<div class="ss-demo">
    <header class="ss-head">
      <h2 id="ss7-title">${t[source]}</h2>
      <button type="button" aria-label="${t.close}" id="ss7-close">${symbol('close')}</button>
    </header>
      <section id="ss7-catalog" aria-label="${t.covers}" hidden>
        <div class="ss-cathead">
          <h2>${t.covers}</h2>
          <button type="button" class="ss-open" id="ss7-edit">${t.edit} ${symbol('arrow-right')}</button>
        </div>
        <div class="ss-categories" aria-label="${t.collections}" role="group">
          <button type="button" data-collection="all" aria-pressed="true">${t.all}</button>
          <button type="button" data-collection="pianists" aria-pressed="false">${t.pianists}</button>
          <button type="button" data-collection="art" aria-pressed="false">${t.art}</button>
          <button type="button" data-collection="posters" aria-pressed="false">${t.posters}</button>
          <button type="button" data-collection="retro" aria-pressed="false">${t.retro}</button>
          <button type="button" data-collection="new" aria-pressed="false">2000+</button>
        </div>
        <div class="ss-grid" aria-label="${t.choose}"></div>
      </section>
    <div class="ss-shell">
      <div class="ss-stage">
        <div class="ss-paper" data-format="square" role="group" aria-label="${t.preview}">
          <canvas width="1080" height="1080" id="ss7-cover" role="img"></canvas>
          <div class="ss-plain" hidden></div>
        </div>
        <div class="ss-size" aria-live="polite">1080 × 1080 px</div>
        <section class="ss-styles" aria-label="${t.styles}">
          <div class="ss-chooser">
            <button type="button" aria-label="${t.prev}" id="ss7-prev">${symbol('chevron-left')}</button>
            <div class="ss-name" aria-live="polite"></div>
            <button type="button" aria-label="${t.next}" id="ss7-next">${symbol('chevron-right')}</button>
          </div>
          <div class="ss-roll" role="group" aria-label="${t.styles}"></div>
          <button type="button" class="ss-open" id="ss7-browse">${symbol('layout-grid')}${t.seeAll}</button>
        </section>
        <div class="ss-clean" hidden>
          <strong>${t.plain}</strong>
          <button type="button" id="ss7-back-cover">${t.return}</button>
        </div>
      </div>
      <section class="ss-options" aria-label="${t.styles}">
        <div class="ss-edit">

          <div class="ss-section ss-files-heading">${t.media} <span id="ss7-total"></span></div>
          <div class="ss-files" hidden>
            <div class="ss-list" role="group" aria-label="${t.order}"></div>
            <div class="ss-line">
              <button type="button" id="ss7-left" aria-label="${t.earlier}">${symbol('arrow-left')}</button>
              <button type="button" id="ss7-right" aria-label="${t.later}">${symbol('arrow-right')}</button>
              <button type="button" id="ss7-pin">${t.make}</button>
              <button type="button" id="ss7-remove" aria-label="${t.remove}">${symbol('trash-2')}</button>
            </div>
          </div>
          <div class="ss-photoline">
            <input id="ss7-file" type="file" accept="image/*,video/*" multiple hidden>
            <button type="button" id="ss7-add">${symbol('image-plus')}<span>${t.add}</span></button>
          </div>
          
          <div class="ss-only" aria-live="polite"></div>
          <div class="ss-cover-controls">
          <div class="ss-crop" hidden>
            <label>${t.zoom} <input id="ss7-zoom" type="range" min="1" max="3" value="1" step=".05"></label>
            <label><input id="ss7-top" type="checkbox"> ${t.above}</label>
          </div>
          <div class="ss-section">${t.format}</div>
          <div class="ss-ratios" role="group" aria-label="${t.format}">
            <button type="button" data-ratio="post" aria-pressed="false"><span></span>${t.post}</button>
            <button type="button" data-ratio="story" aria-pressed="false"><span></span>${t.story}</button>
            <button type="button" data-ratio="square" aria-pressed="true"><span></span>${t.square}</button>
          </div>
          <div class="ss-section">${t.visible}</div>
          <div class="ss-fields">
            <label id="ss7-piece-line">${t.piece}<select id="ss7-piece"></select></label>
            <label id="ss7-chart-line"><span>${t.chart}</span><input id="ss7-extra" type="checkbox" role="switch"></label>
            <label><span id="ss7-date-label">${t.dates}</span><input id="ss7-date" type="checkbox" role="switch"></label>
            <label>${t.brand}<input id="ss7-brand" type="checkbox" role="switch"></label>
          </div>
          </div>
          <button type="button" class="ss-go" id="ss7-share">${symbol('share')}<span>${t.share}</span></button>
          <button type="button" class="ss-flat" id="ss7-save">${symbol('download')}<span>${t.save}</span></button>
          <div id="ss7-status" role="status"></div>
          <div id="ss7-error" role="alert" hidden></div>
        </div>
      </section>
    </div>
  </div>`;
}
