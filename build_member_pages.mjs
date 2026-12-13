import fs from 'fs';
import path from 'path';

const ROOT = '/Users/afzaljafri/.gemini/antigravity/scratch/family-jafri-one';
const MODEL_PATH = path.join(ROOT, 'storybook-model.json');
const ASSET_VER = '20261213p';

const model = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));

function slugifyBase(p) {
  const rawName = (p.name || p.uid || 'member')
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const lin = (p.lineageId || '')
    .split('(')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return lin ? `${rawName}-${lin}` : (rawName || p.uid.toLowerCase());
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Assign unique slugs to all 466 canonical individuals
const usedSlugs = new Set();
const canonicalList = Object.values(model.individuals).filter(p => p.isCanonical);

for (const p of canonicalList) {
  let base = slugifyBase(p);
  let candidate = base;
  let n = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${base}-${n++}`;
  }
  usedSlugs.add(candidate);
  p.slug = candidate;
}

// Persist slugs back to storybook-model.json
fs.writeFileSync(MODEL_PATH, JSON.stringify(model, null, 2));

// Build marriage lookup for rich SEO descriptions
const marriagesByPerson = new Map();
for (const m of Object.values(model.marriages)) {
  if (m.partner1Uid) {
    if (!marriagesByPerson.has(m.partner1Uid)) marriagesByPerson.set(m.partner1Uid, []);
    marriagesByPerson.get(m.partner1Uid).push(m);
  }
  if (m.partner2Uid) {
    if (!marriagesByPerson.has(m.partner2Uid)) marriagesByPerson.set(m.partner2Uid, []);
    marriagesByPerson.get(m.partner2Uid).push(m);
  }
}

const pOutRoot = path.join(ROOT, 'p');
fs.rmSync(pOutRoot, { recursive: true, force: true });
fs.mkdirSync(pOutRoot, { recursive: true });

for (const p of canonicalList) {
  const dir = path.join(pOutRoot, p.slug);
  fs.mkdirSync(dir, { recursive: true });

  const fullTitle = `${p.name}${p.lineageId ? ` · ${p.lineageId}` : ''} — Shajra Khandan-e-Saadat (The Jafri Family Tree)`;
  const father = p.fatherUid ? model.individuals[p.fatherUid] : null;
  const mother = p.motherUid ? model.individuals[p.motherUid] : null;
  const canonParent = p.canonicalParentUid ? model.individuals[p.canonicalParentUid] : null;
  const parentName = father?.name || mother?.name || canonParent?.name || '';

  const ms = marriagesByPerson.get(p.uid) || [];
  const spouses = ms
    .map(m => model.individuals[m.partner1Uid === p.uid ? m.partner2Uid : m.partner1Uid]?.name)
    .filter(Boolean);
  const childNames = ms
    .flatMap(m => m.childrenUids.map(cid => model.individuals[cid]?.name))
    .filter(Boolean);

  const descParts = [
    `${p.name}${p.lineageId ? ` (${p.lineageId})` : ''} in Shajra Khandan-e-Saadat — The Jafri Family Tree.`,
    parentName ? `Child of ${parentName}.` : '',
    spouses.length ? `Married to ${spouses.join(', ')}.` : '',
    childNames.length ? `Children: ${childNames.slice(0, 6).join(', ')}${childNames.length > 6 ? '...' : ''}.` : ''
  ].filter(Boolean);
  const desc = descParts.join(' ');
  const canonUrl = `https://family.jafri.one/p/${p.slug}/`;

  const parentLinksHtml = [father, mother, canonParent]
    .filter((x, i, arr) => x && x.slug && arr.findIndex(y => y?.uid === x.uid) === i)
    .map(x => `<a href="../../p/${escapeHtml(x.slug)}/">${escapeHtml(x.name)}</a>`)
    .join(', ');
  const childLinksHtml = ms
    .flatMap(m => m.childrenUids.map(cid => model.individuals[cid]))
    .filter(x => x && x.slug)
    .map(x => `<li><a href="../../p/${escapeHtml(x.slug)}/">${escapeHtml(x.name)}${x.lineageId ? ` · ${escapeHtml(x.lineageId)}` : ''}</a></li>`)
    .join('');

  const parentObjs = [father, mother, canonParent]
    .filter((x, i, arr) => x && arr.findIndex(y => y?.uid === x.uid) === i);
  const childObjs = ms
    .flatMap(m => m.childrenUids.map(cid => model.individuals[cid]))
    .filter(Boolean);
  const personLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.name,
    ...(p.ur ? { alternateName: p.ur } : {}),
    ...(p.lineageId ? { identifier: p.lineageId } : {}),
    url: canonUrl,
    description: desc,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Shajra Khandan-e-Saadat (The Jafri Family Tree)',
      url: 'https://family.jafri.one/'
    }
  };
  if (parentObjs.length) {
    personLd.parent = parentObjs.map(x => ({
      '@type': 'Person',
      name: x.name,
      ...(x.slug ? { url: `https://family.jafri.one/p/${x.slug}/` } : {})
    }));
  }
  if (childObjs.length) {
    personLd.children = childObjs.map(x => ({
      '@type': 'Person',
      name: x.name,
      ...(x.slug ? { url: `https://family.jafri.one/p/${x.slug}/` } : {})
    }));
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-QC8R8PTHRX"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-QC8R8PTHRX');
  </script>
  <meta name="description" content="${escapeHtml(desc)}" />
  <link rel="canonical" href="${escapeHtml(canonUrl)}" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="${escapeHtml(canonUrl)}" />
  <meta property="og:site_name" content="Shajra Khandan-e-Saadat" />
  <meta property="og:image" content="https://family.jafri.one/og-preview.jpg" />
  <meta property="og:image:secure_url" content="https://family.jafri.one/og-preview.jpg" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  <meta name="twitter:image" content="https://family.jafri.one/og-preview.jpg" />
  <script type="application/ld+json">${JSON.stringify(personLd).replace(/</g, '\\u003c')}</script>
  <link rel="icon" type="image/x-icon" href="../../favicon.ico?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="32x32" href="../../favicon-32x32.png?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="192x192" href="../../favicon-192x192.png?v=${ASSET_VER}" />
  <link rel="apple-touch-icon" sizes="180x180" href="../../apple-touch-icon.png?v=${ASSET_VER}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../styles.css?v=${ASSET_VER}" />
  <script>
    window.__BASE_PATH__ = '../../';
    window.__INITIAL_PERSON_UID__ = ${JSON.stringify(p.uid)};
  </script>
</head>
<body>
  <div class="sticky-top-shell">
  <header class="storybook-header">
    <div class="brand-area">
      <div class="book-emblem" aria-hidden="true" style="padding:0;overflow:hidden;border:none;">
        <img src="../../logo.png?v=${ASSET_VER}" alt="Shajra Khandan-e-Saadat Logo" width="40" height="40" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:10px;" />
      </div>
      <div>
        <h1 class="book-title">Shajra Khandan-e-Saadat (The Jafri Family Tree)</h1>
      </div>
    </div>

    <div class="search-wrap">
      <span class="search-icon" aria-hidden="true">🔍</span>
      <input
        type="search"
        id="storySearch"
        class="search-input"
        placeholder="Search Your Name..."
        autocomplete="off"
        aria-label="Search Your Name in the family storybook"
      />
      <div id="storySearchResults" class="search-dropdown" hidden></div>
    </div>

    <div class="header-controls">
      <div id="langSwitcher" class="lang-switcher" role="group" aria-label="Choose Language">
        <button type="button" class="lang-opt active" data-set-lang="en">EN</button>
        <button type="button" class="lang-opt" data-set-lang="hi">हिंदी</button>
        <button type="button" class="lang-opt" data-set-lang="ur">اردو</button>
      </div>
    </div>
  </header>

  <div class="wa-callout-wrap">
    <div class="wa-callout-bar" role="region" aria-label="WhatsApp Update Request">
      <span class="wa-callout-text">
        <span class="wa-text-desktop">Want to add your photo or update details under children or spouse names?</span>
        <span class="wa-text-mobile">Add your photo or update family details?</span>
      </span>
      <button type="button" class="wa-bar-btn" data-open-wa-flow="1">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.95-.31-1.63-.61-2.86-1.24-4.73-4.12-4.87-4.31-.14-.19-1.16-1.55-1.16-2.95s.73-2.09.99-2.38c.26-.28.57-.35.76-.35.19 0 .38 0 .54.01.17.01.4-.07.63.48.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.43.5-.14.14-.29.29-.12.57.17.28.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.29 1.42.28.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.28.38-.24.64-.14.26.1 1.67.79 1.95.93.28.14.47.21.54.33.07.12.07.69-.17 1.37z"/>
        </svg>
        <span class="wa-btn-desktop">Send WhatsApp to Admin</span>
        <span class="wa-btn-mobile">WhatsApp Admin</span>
      </button>
    </div>
  </div>

  <nav class="journey-bar" aria-label="Storybook Sections">
    <div id="bookTabs" class="journey-dots"></div>
    <div id="storyProgress" class="chapter-counter">${escapeHtml(p.originBranch)}</div>
  </nav>
  </div>

  <div id="adminRoot"></div>
  <main id="storybookPage" class="storybook-stage" aria-live="polite">
    <article class="book-page">
      <h2>${escapeHtml(p.name)}${p.lineageId ? ` · ${escapeHtml(p.lineageId)}` : ''}</h2>
      ${p.ur ? `<p class="urdu" lang="ur">${escapeHtml(p.ur)}</p>` : ''}
      <p>${escapeHtml(desc)}</p>
      ${parentLinksHtml ? `<p>Parents: ${parentLinksHtml}</p>` : ''}
      ${childLinksHtml ? `<ul>${childLinksHtml}</ul>` : ''}
      <p><a href="../../">Return to Shajra Khandan-e-Saadat Home</a></p>
    </article>
  </main>

  <footer class="storybook-footer">
    <span>Symbolic Storybook Artwork · Read-Only Family Archive · 466 Canonical People · ₹0 Edition</span>
    <button type="button" id="btnAdminAuth" class="admin-footer-btn">🔐 Admin Login</button>
  </footer>

  <script type="module" src="../../app.js?v=${ASSET_VER}"></script>
</body>
</html>
`;

  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

// Generate sitemap.xml and robots.txt
const today = new Date().toISOString().slice(0, 10);
const urls = [
  `  <url><loc>https://family.jafri.one/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
  ...canonicalList.map(p => `  <url><loc>https://family.jafri.one/p/${escapeHtml(p.slug)}/</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`)
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);

const robots = `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: https://family.jafri.one/sitemap.xml
`;
fs.writeFileSync(path.join(ROOT, 'robots.txt'), robots);

console.log(`Generated ${canonicalList.length} member pages, sitemap.xml (${urls.length} URLs), and robots.txt.`);
