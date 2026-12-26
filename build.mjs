import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ORIGIN = 'https://muzey-v-karmane.ru';
const LOCALES_DIR = path.join(__dirname, 'locales');
const TEMPLATE_PATH = path.join(__dirname, 'template.html');
const LOCALE_ORDER = ['ru', 'en'];
const X_DEFAULT_LANG = 'en';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadLocales() {
  const files = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json'));
  const byLang = new Map();
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8'));
    byLang.set(data.lang, data);
  }
  const ordered = [];
  for (const code of LOCALE_ORDER) {
    if (byLang.has(code)) {
      ordered.push(byLang.get(code));
      byLang.delete(code);
    }
  }
  for (const rest of byLang.values()) {
    ordered.push(rest);
  }
  return ordered;
}

function buildHreflangLinks(locales) {
  const lines = locales.map((loc) => (
    `  <link rel="alternate" hreflang="${escapeHtml(loc.hreflang)}" href="${SITE_ORIGIN}${loc.path}">`
  ));
  const xDefault = locales.find((l) => l.lang === X_DEFAULT_LANG) || locales[0];
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${xDefault.path}">`);
  return lines.join('\n');
}

function buildLangSwitch(locales, currentLang) {
  const current = locales.find((l) => l.lang === currentLang) || locales[0];
  const items = locales.map((loc) => {
    const active = loc.lang === currentLang;
    const cls = active ? 'lang-switch__option is-active' : 'lang-switch__option';
    const currentAttr = active ? ' aria-current="page"' : '';
    const nativeName = loc.nativeName || loc.label;
    return `            <a class="${cls}" href="${loc.path}" hreflang="${escapeHtml(loc.hreflang)}"${currentAttr}><span>${escapeHtml(nativeName)}</span><span class="lang-switch__code">${escapeHtml(loc.label)}</span></a>`;
  }).join('\n');

  return `          <button class="lang-switch__btn" type="button" data-js="lang-toggle" aria-haspopup="true" aria-expanded="false" aria-label="${escapeHtml(current.switchAria)}">
            <span>${escapeHtml(current.label)}</span>
            <svg class="lang-switch__chevron" width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="lang-switch__menu" data-js="lang-menu" hidden>
${items}
          </div>`;
}

function buildFaqJsonLd(faq) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
  return JSON.stringify(schema, null, 2)
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
}

function renderPage(template, locale, allLocales) {
  const canonicalUrl = `${SITE_ORIGIN}${locale.path}`;
  const offerListHtml = locale.hero.offerList
    .map((item) => `                <li>${escapeHtml(item)}</li>`)
    .join('\n');
  const modalListHtml = locale.modal.list
    .map((item) => `          <li>${escapeHtml(item)}</li>`)
    .join('\n');
  const benefitsHtml = locale.benefits.map((b) => `          <article class="benefit-card">
            <span class="benefit-card__num">${escapeHtml(b.num)}</span>
            <h3 class="benefit-card__title">
              ${b.titleHtml}
            </h3>
            <p class="benefit-card__text">${escapeHtml(b.text)}</p>
          </article>`).join('\n\n');
  const museumsHtml = locale.museums
    .map((m) => `          <div class="museum-pill"><a class="museum-pill__link" href="${escapeHtml(m.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(m.name)}&nbsp;↗</a> <span>${escapeHtml(m.location)}</span></div>`)
    .join('\n');
  const faqHtml = locale.faq.map((item) => `          <details class="faq__item">
            <summary class="faq__question">${escapeHtml(item.q)}</summary>
            <p class="faq__answer">${escapeHtml(item.a)}</p>
          </details>`).join('\n\n');
  const footerLinksHtml = locale.footer.links
    .map((l) => {
      const targetAttrs = String(l.href || '').startsWith('mailto:')
        ? ''
        : ' target="_blank" rel="noopener noreferrer"';
      return `        <a class="footer__link" href="${escapeHtml(l.href)}"${targetAttrs}>${escapeHtml(l.label)}</a>`;
    })
    .join('\n');
  const footerLegalHtml = locale.footer.legalHtml ? `      ${locale.footer.legalHtml}` : '';

  const replacements = {
    '{{LANG}}': escapeHtml(locale.lang),
    '{{META_TITLE}}': escapeHtml(locale.meta.title),
    '{{META_DESCRIPTION}}': escapeHtml(locale.meta.description),
    '{{CANONICAL_URL}}': canonicalUrl,
    '{{HREFLANG_LINKS}}': buildHreflangLinks(allLocales),
    '{{OG_SITE_NAME}}': escapeHtml(locale.meta.ogSiteName),
    '{{OG_LOCALE}}': escapeHtml(locale.ogLocale),
    '{{OG_TITLE}}': escapeHtml(locale.meta.ogTitle),
    '{{OG_DESCRIPTION}}': escapeHtml(locale.meta.ogDescription),
    '{{FAQ_JSON_LD}}': buildFaqJsonLd(locale.faq),
    '{{SWITCH_ARIA}}': escapeHtml(locale.switchAria),
    '{{LANG_SWITCH}}': buildLangSwitch(allLocales, locale.lang),
    '{{HERO_TITLE_HTML}}': locale.hero.titleHtml,
    '{{HERO_SUBTITLE_HTML}}': locale.hero.subtitleHtml,
    '{{HERO_IMG_ALT}}': escapeHtml(locale.hero.imgAlt),
    '{{HERO_OPEN_LABEL}}': escapeHtml(locale.hero.openLabel),
    '{{HERO_OPEN_HREF}}': escapeHtml(locale.hero.openHref),
    '{{HERO_OPEN_CTA}}': escapeHtml(locale.hero.openCta),
    '{{HERO_EXTRA_LABEL}}': escapeHtml(locale.hero.extraLabel),
    '{{HERO_OFFER_TITLE_HTML}}': locale.hero.offerTitleHtml,
    '{{HERO_OFFER_PAID_HTML}}': locale.hero.offerPaidHtml,
    '{{HERO_OFFER_LIST_HTML}}': offerListHtml,
    '{{HERO_OFFER_NOTE}}': escapeHtml(locale.hero.offerNote),
    '{{HERO_BUY_CTA}}': escapeHtml(locale.hero.buyCta),
    '{{BENEFITS_TITLE_HTML}}': locale.sections.benefitsTitleHtml,
    '{{BENEFITS_HTML}}': benefitsHtml,
    '{{MUSEUMS_TITLE_HTML}}': locale.sections.museumsTitleHtml,
    '{{MUSEUMS_HTML}}': museumsHtml,
    '{{FAQ_TITLE_HTML}}': locale.sections.faqTitleHtml,
    '{{FAQ_HTML}}': faqHtml,
    '{{FOOTER_LINKS_HTML}}': footerLinksHtml,
    '{{FOOTER_COPY_HTML}}': locale.footer.copyHtml,
    '{{FOOTER_LEGAL_HTML}}': footerLegalHtml,
    '{{MODAL_ARIA_LABEL}}': escapeHtml(locale.modal.ariaLabel),
    '{{MODAL_TITLE_HTML}}': locale.modal.titleHtml,
    '{{MODAL_CLOSE_ARIA}}': escapeHtml(locale.modal.closeAria),
    '{{MODAL_LEAD_HTML}}': locale.modal.leadHtml,
    '{{MODAL_LIST_HTML}}': modalListHtml,
    '{{MODAL_NOTE}}': escapeHtml(locale.modal.note),
    '{{MODAL_EMAIL_PLACEHOLDER}}': escapeHtml(locale.modal.emailPlaceholder),
    '{{MODAL_CONSENT_OFFER_HTML}}': locale.modal.consentOfferHtml,
    '{{MODAL_CONSENT_PD_HTML}}': locale.modal.consentPdHtml,
    '{{MODAL_SUBMIT_LABEL}}': escapeHtml(locale.modal.submitLabel),
    '{{MODAL_ENTER_CODE_HREF}}': escapeHtml(locale.modal.enterCodeHref),
    '{{MODAL_ENTER_CODE_LABEL}}': escapeHtml(locale.modal.enterCodeLabel),
    '{{MODAL_HAVE_CODE_HTML}}': locale.modal.haveCodeHtml,
    '{{PAGE_LANG_JSON}}': JSON.stringify(locale.lang),
    '{{JS_STRINGS_JSON}}': JSON.stringify(locale.js),
  };

  let html = template;
  for (const [token, value] of Object.entries(replacements)) {
    html = html.split(token).join(value);
  }
  const leftover = html.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (leftover) {
    throw new Error(`Unreplaced template tokens in "${locale.lang}": ${leftover.join(', ')}`);
  }
  return html;
}

function buildSitemap(locales) {
  const today = new Date().toISOString().slice(0, 10);
  const xDefault = locales.find((l) => l.lang === X_DEFAULT_LANG) || locales[0];
  const altLinks = [
    ...locales.map((l) => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${SITE_ORIGIN}${l.path}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${xDefault.path}"/>`,
  ].join('\n');

  const urls = locales.map((loc) => `  <url>
    <loc>${SITE_ORIGIN}${loc.path}</loc>
    <lastmod>${today}</lastmod>
    <priority>1.0</priority>
${altLinks}
  </url>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}

function main() {
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const locales = loadLocales();
  if (!locales.length) {
    throw new Error('No locale JSON files found in locales/');
  }

  for (const loc of locales) {
    const html = renderPage(template, loc, locales);
    const outPath = loc.path === '/'
      ? path.join(__dirname, 'index.html')
      : path.join(__dirname, loc.path.replace(/^\/+|\/+$/g, ''), 'index.html');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html, 'utf8');
    console.log(`[build] wrote ${path.relative(__dirname, outPath)} (${loc.lang})`);
  }

  const sitemap = buildSitemap(locales);
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemap, 'utf8');
  console.log(`[build] wrote sitemap.xml (${locales.length} URLs)`);
}

main();
