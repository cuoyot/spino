export const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>',
  edit: '<path d="m15 4 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14Z"/>',
  note: '<path d="M5 3h14v13l-5 5H5zM14 21v-6h5M8 8h8M8 11h6"/>',
  flag: '<path d="M5 21V4m0 1c5-4 9 4 15 0v9c-6 4-10-4-15 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  loop: '<path d="M17 3l4 4-4 4M21 7H7a4 4 0 0 0-4 4M7 21l-4-4 4-4M3 17h14a4 4 0 0 0 4-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  home: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>', calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18M7 15h2m6 0h2"/>', piano: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18m6-18v18M7 3v9h4V3m2 0v9h4V3"/>', reading: '<path d="M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0zM12 6v14"/>', technique: '<path d="M4 18h4v-4h4v-4h4V6h4M4 6v3m4-6v3"/>', repertoire: '<path d="M9 18V5l11-2v12M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>', free: '<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 2M9 2h6"/>', settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="15" cy="17" r="3" fill="currentColor"/>'
}[name] || '<circle cx="12" cy="12" r="8"/>'}</svg>`;
