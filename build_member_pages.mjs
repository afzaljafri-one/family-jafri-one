import fs from 'fs';
import path from 'path';

const ROOT = '/Users/afzaljafri/.gemini/antigravity/scratch/family-jafri-one';
const MODEL_PATH = path.join(ROOT, 'storybook-model.json');
const ASSET_VER = '20261226m';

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

  const fullTitle = `${p.name} — Shajra Khandan-e-Saadat`;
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

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://family.jafri.one/' },
      { '@type': 'ListItem', position: 2, name: 'A–Z Directory', item: 'https://family.jafri.one/directory/' },
      { '@type': 'ListItem', position: 3, name: p.name, item: canonUrl }
    ]
  };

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
  <script type="application/ld+json">${JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c')}</script>
  <link rel="shortcut icon" href="/favicon.ico?v=${ASSET_VER}" />
  <link rel="icon" type="image/x-icon" href="/favicon.ico?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png?v=${ASSET_VER}" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=${ASSET_VER}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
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
        <img src="../../logo.webp?v=${ASSET_VER}" alt="Shajra Khandan-e-Saadat Logo" width="40" height="40" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:10px;" />
      </div>
      <div>
        <div class="book-title">
          <span class="book-title-main">Shajra Khandan-e-Saadat</span>
          <span class="book-title-sub">(The Jafri Family Tree)</span>
        </div>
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

    <div class="wa-inline-pill" role="region" aria-label="WhatsApp Update Request">
      <span class="wa-inline-txt">Photo or child/spouse update?</span>
      <button type="button" class="wa-bar-btn wa-gold-cta" data-open-wa-flow="1">
        <span aria-hidden="true">✏️</span>
        <span class="wa-btn-desktop">Submit Photo / Update</span>
        <span class="wa-btn-mobile">Submit Update</span>
      </button>
    </div>

    <div class="header-controls">
      <div id="langSwitcher" class="lang-switcher" role="group" aria-label="Choose Language">
        <button type="button" class="lang-opt active" data-set-lang="en">EN</button>
        <button type="button" class="lang-opt" data-set-lang="hi">हिंदी</button>
        <button type="button" class="lang-opt" data-set-lang="ur">اردو</button>
      </div>
    </div>
  </header>

  <nav class="journey-bar" aria-label="Storybook Sections">
    <div id="bookTabs" class="journey-dots"></div>
    <div id="storyProgress" class="chapter-counter">${escapeHtml(p.originBranch)}</div>
  </nav>
  </div>

  <div id="adminRoot"></div>
  <main id="storybookPage" class="storybook-stage" aria-live="polite">
    <article class="book-page">
      <h1>${escapeHtml(p.name)}${p.lineageId ? ` · ${escapeHtml(p.lineageId)}` : ''}</h1>
      ${p.ur ? `<p class="urdu" lang="ur">${escapeHtml(p.ur)}</p>` : ''}
      <p><strong>${escapeHtml(p.name)}</strong> is a documented member of the Jafri family (${escapeHtml(p.originBranch || 'Shajra Khandan-e-Saadat')}${p.generation ? `, Generation ${escapeHtml(p.generation)}` : ''}${p.lineageId ? `, Lineage ID ${escapeHtml(p.lineageId)}` : ''}).</p>
      ${parentLinksHtml ? `<p><strong>Parents:</strong> ${parentLinksHtml}</p>` : ''}
      ${spouses.length ? `<p><strong>Spouse:</strong> ${escapeHtml(spouses.join(', '))}</p>` : ''}
      ${childLinksHtml ? `<p><strong>Children:</strong></p><ul>${childLinksHtml}</ul>` : ''}
      ${p.notes ? `<p>${escapeHtml(p.notes)}</p>` : ''}
      <p><a href="../../">Return to Shajra Khandan-e-Saadat Home</a></p>
    </article>
  </main>

  <footer class="storybook-footer">
    <span>Symbolic Storybook Artwork · Read-Only Family Archive · 466 Canonical People · ₹0 Edition</span>
    <a href="/directory/" class="admin-footer-btn" style="text-decoration:none;">📖 A–Z Directory</a>
    <span id="lastUpdatedBadge" class="last-updated-pill"></span>
    <button type="button" id="btnAdminAuth" class="admin-footer-btn">🔐 Admin Login</button>
  </footer>

  <a class="whatsapp-float" href="https://wa.me/918777786086?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20connect%20with%20the%20admin%20regarding%20Shajra%20Khandan-e-Saadat." target="_blank" rel="noopener noreferrer" aria-label="Message Admin on WhatsApp" title="Message Admin on WhatsApp">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C8.82 3 3 8.82 3 16c0 2.45.68 4.84 1.97 6.91L3.7 28.3l5.55-1.24A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm0 23.6c-2.1 0-4.15-.59-5.93-1.71l-.42-.26-3.29.74.76-3.2-.28-.44A10.57 10.57 0 0 1 5.4 16C5.4 10.16 10.16 5.4 16 5.4S26.6 10.16 26.6 16 21.84 26.6 16 26.6zm5.82-7.93c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.18.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.58-.94-.84-1.58-1.88-1.76-2.2-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.18.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.36-.26-.62-.52-.54-.71-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65s1.14 3.08 1.3 3.29c.16.21 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.88-.77 2.15-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37z"/></svg>
  </a>
  <script type="module" src="../../app.js?v=${ASSET_VER}"></script>
</body>
</html>
`;

  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

// Generate /directory/index.html (Complete A–Z Directory for visitors & search crawlers)
const sortedMembers = [...canonicalList].sort((a, b) =>
  a.name.replace(/^\d+\.\s*/, '').localeCompare(b.name.replace(/^\d+\.\s*/, ''))
);
const byLetter = new Map();
for (const m of sortedMembers) {
  const ch = (m.name.replace(/^\d+\.\s*/, '').trim()[0] || '#').toUpperCase();
  const letter = /[A-Z]/.test(ch) ? ch : '#';
  if (!byLetter.has(letter)) byLetter.set(letter, []);
  byLetter.get(letter).push(m);
}
const letters = [...byLetter.keys()].sort();
const dirDir = path.join(ROOT, 'directory');
fs.mkdirSync(dirDir, { recursive: true });
const dirHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>A–Z Family Directory (733 Members) — Shajra Khandan-e-Saadat</title>
  <meta name="description" content="Complete A–Z directory of all 466 documented members of Shajra Khandan-e-Saadat (The Jafri Family Tree) with direct links to every profile." />
  <link rel="canonical" href="https://family.jafri.one/directory/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="A–Z Family Directory (733 Members) — Shajra Khandan-e-Saadat" />
  <meta property="og:description" content="Browse all 466 documented Jafri family members alphabetically." />
  <meta property="og:url" content="https://family.jafri.one/directory/" />
  <meta property="og:image" content="https://family.jafri.one/og-preview.jpg" />
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-QC8R8PTHRX"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-QC8R8PTHRX');
  </script>
  <link rel="shortcut icon" href="/favicon.ico?v=${ASSET_VER}" />
  <link rel="icon" type="image/x-icon" href="/favicon.ico?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=${ASSET_VER}" />
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png?v=${ASSET_VER}" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=${ASSET_VER}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
  <link rel="stylesheet" href="../styles.css?v=${ASSET_VER}" />
  <style>
    .dir-alpha { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 14px 0 18px; }
    .dir-alpha a { padding: 5px 10px; border-radius: 8px; background: #09172e; color: #f7e3ab; text-decoration: none; font-size: 0.78rem; font-weight: 700; border: 1px solid #d4a345; }
    .dir-sec { margin-top: 20px; }
    .dir-sec h2 { font-family: 'Playfair Display', serif; color: #09172e; border-bottom: 2px solid #d4a345; padding-bottom: 4px; margin: 0 0 10px; font-size: 1.25rem; }
    .dir-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 8px; list-style: none; padding: 0; margin: 0; }
    .dir-grid li a { display: block; padding: 8px 11px; border-radius: 10px; background: #ffffff; border: 1px solid #d2b478; color: #132238; text-decoration: none; font-size: 0.84rem; font-weight: 600; }
    .dir-grid li a:hover { border-color: #09172e; background: #faf3e4; }
    .dir-meta { display: block; font-size: 0.72rem; color: #6b4423; margin-top: 2px; font-weight: 500; }
  </style>
</head>
<body>
  <header class="storybook-header">
    <a href="../" class="brand-area" style="text-decoration:none;">
      <div class="book-emblem" style="padding:0;overflow:hidden;border:none;">
        <img src="../logo.webp?v=${ASSET_VER}" alt="Shajra Khandan-e-Saadat Logo" width="40" height="40" style="width:100%;height:100%;object-fit:contain;display:block;" />
      </div>
      <div>
        <div class="book-title">
          <span class="book-title-main">Shajra Khandan-e-Saadat</span>
          <span class="book-title-sub">(The Jafri Family Tree)</span>
        </div>
      </div>
    </a>
    <div class="header-controls">
      <a href="../" class="pill-link">← Back to Interactive Tree</a>
    </div>
  </header>

  <main class="storybook-stage">
    <article class="book-page">
      <h1 class="chapter-title" style="text-align:center;">Complete A–Z Family Directory (${canonicalList.length} Members)</h1>
      <p class="story-sub" style="text-align:center;">Select any family member below to open their complete lineage, parents, spouse, and children.</p>
      <div class="dir-alpha">
        ${letters.map(l => `<a href="#letter-${l}">${l}</a>`).join('')}
      </div>
      ${letters.map(l => `
        <section id="letter-${l}" class="dir-sec">
          <h2>${l}</h2>
          <ul class="dir-grid">
            ${byLetter.get(l).map(m => `
              <li>
                <a href="../p/${escapeHtml(m.slug)}/">
                  ${escapeHtml(m.name)}
                  <span class="dir-meta">${escapeHtml(m.originBranch || '')}${m.lineageId ? ` · ${escapeHtml(m.lineageId)}` : ''}</span>
                </a>
              </li>
            `).join('')}
          </ul>
        </section>
      `).join('')}
    </article>
  </main>
  <a class="whatsapp-float" href="https://wa.me/918777786086?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20connect%20with%20the%20admin%20regarding%20Shajra%20Khandan-e-Saadat." target="_blank" rel="noopener noreferrer" aria-label="Message Admin on WhatsApp" title="Message Admin on WhatsApp">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C8.82 3 3 8.82 3 16c0 2.45.68 4.84 1.97 6.91L3.7 28.3l5.55-1.24A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm0 23.6c-2.1 0-4.15-.59-5.93-1.71l-.42-.26-3.29.74.76-3.2-.28-.44A10.57 10.57 0 0 1 5.4 16C5.4 10.16 10.16 5.4 16 5.4S26.6 10.16 26.6 16 21.84 26.6 16 26.6zm5.82-7.93c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.18.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.58-.94-.84-1.58-1.88-1.76-2.2-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.18.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.36-.26-.62-.52-.54-.71-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65s1.14 3.08 1.3 3.29c.16.21 2.24 3.42 5.43 4.8.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.88-.77 2.15-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37z"/></svg>
  </a>
</body>
</html>
`;
fs.writeFileSync(path.join(dirDir, 'index.html'), dirHtml);

// Generate sitemap.xml and robots.txt
const today = new Date().toISOString().slice(0, 10);
const urls = [
  `  <url><loc>https://family.jafri.one/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`,
  `  <url><loc>https://family.jafri.one/directory/</loc><lastmod>${today}</lastmod><priority>0.9</priority></url>`,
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

Sitemap: https://family.jafri.one/sitemap.xml
`;
fs.writeFileSync(path.join(ROOT, 'robots.txt'), robots);
console.log(`Generated ${canonicalList.length} member pages, sitemap.xml (${urls.length} URLs), and robots.txt.`);
