import { config } from './config.js';

export function h(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char);
}

const icons = {
  sign: '<path d="M12 3v18M4 5h13l3 3-3 3H4zM20 13H7l-3 3 3 3h13z"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v6h-6M12 3v3m0 4v3h-3m4 8v-3m-10-6h3m12 0h3"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8v.1"/>',
  door: '<path d="M4 21h16M6 21V4h12v17m-4-8h.1"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-4 3 2 4-5 5 6"/>',
};
export type Icon = keyof typeof icons;
export const icon = (name: Icon) =>
  `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
export const arrow = icon('arrow');

export function page(title: string, body: string, options: {
  section?: string; csrf?: string; wide?: boolean; print?: boolean; focus?: boolean; schoolMap?: boolean
} = {}) {
  const tabs = config.schoolMap ? [['/admin/raumplan', 'Raumbelegung'], ['/', 'Raumplan']] : [
    ['/admin', 'Übersicht'], ['/admin/startpunkte', 'Startpunkte'], ['/admin/ziele', 'Ziele'],
    ['/admin/routen', 'Routen'], ['/admin/fotos', 'Fotos'], ['/admin/druck', 'QR-Schilder'],
  ];
  return `<!doctype html><html lang="de-AT"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="color-scheme" content="light">
  <title>${h(title)} · Gym ND Navi</title><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/app.css"><script defer src="/assets/app.js"></script>
  ${options.schoolMap ? '<link rel="stylesheet" href="/assets/school-map.css"><script defer src="/assets/school-map.js"></script>' : ''}
  <script>
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    posthog.init('phc_vX8XRaNWTsdZSqw4uM5xYfg8mWoLGqQa3s5Fr9dhxqtR', {
      api_host: 'https://eu.i.posthog.com',
      defaults: '2026-08-30',
    })
  </script>
  </head>
  <body${options.schoolMap ? ' class="school-page"' : options.print ? ' class="print-view"' : options.wide ? ' class="admin-view"' : ''}>
  <a class="skip" href="#inhalt">Zum Inhalt</a>
  <header class="site-header"><div class="frame"><a class="brand" href="/">
    <span class="brand-icon">${icon('sign')}</span><span>Gym ND <strong>Navi</strong></span></a>
    ${options.csrf ? `<form method="post" action="/admin/abmelden"><input type="hidden" name="csrf" value="${h(options.csrf)}"><button class="plain" type="submit">Abmelden</button></form>` :
    ''}
  </div></header>
  ${options.csrf ? `<nav class="admin-nav" aria-label="Pflegebereich"><div class="frame">${tabs.map(([url, name]) =>
    `<a href="${url}"${options.section === url ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</div></nav>` : ''}
  ${config.demo && !options.print ? `<div class="mode-strip"><div class="frame">${icon('info')}<span><strong>Demo</strong> · Fiktive Orte und Wege</span></div></div>` : ''}
  <main id="inhalt" class="frame${options.schoolMap ? ' school-main' : options.wide ? ' wide' : ''}" tabindex="-1"${options.focus ? ' data-focus-heading' : ''}>${body}</main>
  <footer class="site-footer"><div class="frame"><span>Gym ND Navi <span class="footer-divider">/</span> Gymnasium Neusiedl am See</span>
  <nav class="footer-links" aria-label="Seiteninformationen"><a href="/impressum">Impressum</a><a href="/">${config.schoolMap ? 'Raumplan' : 'Startpunkte'}</a></nav></div></footer></body></html>`;
}

export function link(url: string, label: string, kind = 'secondary', after = '') {
  return `<a class="button ${kind}" href="${h(url)}">${h(label)}${after}</a>`;
}

export function notice(text: string, kind = 'info') {
  return `<p class="notice ${kind}"${kind === 'error' ? ' role="alert"' : ''}>${h(text)}</p>`;
}

export function heading(title: string, subtitle = '', action = '') {
  return `<div class="page-heading"><div><h1 tabindex="-1">${h(title)}</h1>${subtitle ? `<p>${h(subtitle)}</p>` : ''}</div>${action}</div>`;
}

export function imageView(url: string, alt: string, label = '', eager = true) {
  const extension = config.readOnlyDemo ? '.webp' : '';
  return `<figure class="route-image">
  <img${eager ? ' fetchpriority="high"' : ' loading="lazy"'} src="${h(url)}/640${extension}" srcset="${h(url)}/640${extension} 640w, ${h(url)}/1440${extension} 1440w"
    sizes="(max-width: 720px) calc(100vw - 32px), 688px" alt="${h(alt)}">
  <p class="image-fallback" role="status" hidden>Das Bild konnte nicht geladen werden. Die Anweisung steht darunter.</p>
  ${label ? `<figcaption class="image-label">${h(label)}</figcaption>` : ''}</figure>`;
}
