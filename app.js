import {
  getSavedSession,
  clearSession,
  signInAdmin,
  displayAdminId,
  fetchLiveAdditions,
  insertSpouse,
  insertChild,
  uploadMemberPhoto
} from './admin.js?v=20261213b';

const BASE_PATH = (typeof window !== 'undefined' && window.__BASE_PATH__) ? window.__BASE_PATH__ : './';
const ASSET_ROOT = (typeof location !== 'undefined' && (location.protocol === 'https:' || location.protocol === 'http:')) ? '/' : BASE_PATH;

const state = {
  model: null,
  baseModelRaw: null,
  adminSession: null,
  shajraPages: [],
  shajraSection: 0,
  activeBook: 'WELCOME',
  activeMarriageId: null,
  activeFocusUid: null,
  showUrdu: false,
  marriagesByPerson: new Map(),
  pakistanUids: new Set(),
  bookOrder: {}
};

const BOOKS = [
  { id: 'WELCOME', cls: 'tab-welcome', label: 'Home (Shajra Preface)', mobileLabel: 'Home', rootUid: null, desc: 'Shajra Khandan-e-Saadat' },
  { id: 'ORIGINS', cls: 'tab-origins', label: 'Hazrat Ali to Syed Naimatullah', mobileLabel: 'Origins', rootUid: 'G1', desc: 'Generations 1–30' },
  { id: 'TRUNK_1', cls: 'tab-trunk1', topFlags: '🇮🇶 → 🇮🇳', label: 'Qazi Syed Ibraheem to Qazi Syed Hafeez Ali', mobileLabel: 'Ibraheem–Hafeez', rootUid: 'K_31', desc: 'Generations 31–35' },
  { id: 'TRUNK_2', cls: 'tab-trunk2', label: 'Qazi Syed Hafeez Ali to Qazi Syed Shair Ali', mobileLabel: 'Hafeez–Shair', rootUid: 'K_35', desc: 'Generations 35–38' },
  { id: 'A', cls: 'tab-a', label: 'Syed Sarfaraz Ali (A)', mobileLabel: 'Branch A', rootUid: 'K_39.1', desc: 'Branch A · 235 People' },
  { id: 'B', cls: 'tab-b', label: 'Syed Asad Ali (B)', mobileLabel: 'Branch B', rootUid: 'K_39.2', desc: 'Branch B · 189 People' },
  { id: 'C', cls: 'tab-c', label: 'Aleemun-nisa (C)', mobileLabel: 'Branch C', rootUid: 'K_39.3', desc: 'Branch C · 1 Person' }
];

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatNameWithLineage(p) {
  if (!p) return '';
  const flag = state.pakistanUids.has(p.uid) ? '<span class="pk-flag-inline" title="Shifted to Pakistan">🇵🇰</span>' : '';
  return p.lineageId
    ? `${flag}${escapeHtml(p.name)} <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>`
    : `${flag}${escapeHtml(p.name)}`;
}

function getCharacterSvg(p) {
  if (p && p.photoUrl) {
    return `<img class="member-photo-avatar" src="${escapeHtml(p.photoUrl)}" alt="${escapeHtml(p.name)}" />`;
  }
  const isChild = !p.isCanonical ? false : ((state.marriagesByPerson.get(p.uid) || []).length === 0 && (p.generation || 0) >= 44);
  const b = p.originBranch;
  let robe = '#7c5326';
  if (b === 'Branch A' || b === 'Central Trunk' || b === 'Origins') robe = p.gender === 'F' ? '#9f1239' : '#7b1822';
  else if (b === 'Branch B') robe = p.gender === 'F' ? '#166534' : '#156b35';
  else if (b === 'Branch C') robe = '#b45309';

  const isFemale = p.gender === 'F';
  const skin = '#eec39d';
  const hair = (p.generation || 0) <= 40 && !isChild ? '#4a3c35' : '#2a1a12';

  const attire = isFemale
    ? `
      <path d="M14 86 Q20 58 45 58 Q70 58 76 86 Z" fill="${robe}" stroke="#e7c675" stroke-width="1.5"/>
      <path d="M23 62 Q22 20 45 20 Q68 20 67 62 L71 86 H19 Z" fill="${robe}" opacity="0.22"/>
      <path d="M24 58 Q23 22 45 22 Q67 22 66 58" fill="none" stroke="${robe}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M25 58 Q25 24 45 24 Q65 24 65 58" fill="none" stroke="#e7c675" stroke-width="1" stroke-dasharray="2 2"/>
    `
    : `
      <path d="M14 86 Q20 58 45 58 Q70 58 76 86 Z" fill="${robe}" stroke="#e7c675" stroke-width="1.5"/>
      <path d="M45 59 V86" stroke="#f7e3ab" stroke-width="1.6"/>
      <circle cx="45" cy="67" r="1.4" fill="#f7e3ab"/>
      <circle cx="45" cy="74" r="1.4" fill="#f7e3ab"/>
    `;

  const headTop = isFemale
    ? `<path d="M29 38 Q32 23 45 23 Q58 23 61 38 Q53 31 45 31 Q37 31 29 38 Z" fill="${hair}"/>`
    : (p.gender === 'M' && p.generation && p.generation <= 40
      ? `<path d="M28 32 Q45 14 62 32 L60 36 Q45 31 30 36 Z" fill="${robe}" stroke="#e7c675" stroke-width="1.5"/>`
      : `<path d="M29 37 Q32 21 45 21 Q58 21 61 37 Q53 30 45 31 Q37 30 29 37 Z" fill="${hair}"/>`);

  const beard = p.gender === 'M' && !isChild && (p.generation || 0) <= 42
    ? `<path d="M32 45 Q45 59 58 45 Q54 55 45 56 Q36 55 32 45 Z" fill="${hair}" opacity="0.85"/>`
    : '';

  return `
    <svg width="68" height="68" viewBox="0 0 90 90" aria-label="Symbolic Storybook Illustration">
      <rect x="4" y="4" width="82" height="82" rx="14" fill="#faf0da" stroke="#d4a345" stroke-width="2"/>
      <rect x="9" y="9" width="72" height="72" rx="10" fill="none" stroke="#e2c382" stroke-width="1"/>
      <clipPath id="clip_${escapeHtml(p.uid)}"><rect x="6" y="6" width="78" height="78" rx="12"/></clipPath>
      <g clip-path="url(#clip_${escapeHtml(p.uid)})">
        ${attire}
        <rect x="40" y="51" width="10" height="9" rx="4" fill="${skin}"/>
        <circle cx="45" cy="40" r="14.5" fill="${skin}" stroke="#c29a62" stroke-width="1.2"/>
        ${beard}
        ${headTop}
        <circle cx="39.5" cy="39" r="1.7" fill="#2c1406"/>
        <circle cx="50.5" cy="39" r="1.7" fill="#2c1406"/>
        <path d="M40 46 Q45 49.5 50 46" fill="none" stroke="#7c2d12" stroke-width="1.6" stroke-linecap="round"/>
      </g>
    </svg>
  `;
}

function getFriendlyOriginTag(p) {
  if (!p.isCanonical) return 'Married from outside the Jafri family';
  if (p.originBranch === 'Branch A') return 'From Syed Sarfaraz Ali’s family';
  if (p.originBranch === 'Branch B') return 'From Syed Asad Ali’s family';
  if (p.originBranch === 'Branch C') return 'Aleemun-nisa’s family';
  if (p.originBranch === 'Central Trunk') return 'From the Central Family Trunk';
  return 'From the early Jafri family';
}

function renderParentsHtml(p) {
  if (!p.isCanonical) return escapeHtml(p.parentsText || '');
  const mkLink = (par) => `<a href="#${escapeHtml(par.uid)}" class="parent-jump-link" data-jump-person="${escapeHtml(par.uid)}">${escapeHtml(par.name)}</a>`;
  const f = p.fatherUid ? state.model.individuals[p.fatherUid] : null;
  const m = p.motherUid ? state.model.individuals[p.motherUid] : null;
  if (f && m) return `Child of ${mkLink(f)} &amp; ${m.isCanonical ? mkLink(m) : escapeHtml(m.name)}`;
  if (f) return `Child of ${f.isCanonical ? mkLink(f) : escapeHtml(f.name)}`;
  if (m) return `Child of ${m.isCanonical ? mkLink(m) : escapeHtml(m.name)}`;
  if (p.canonicalParentUid && state.model.individuals[p.canonicalParentUid]) {
    const cp = state.model.individuals[p.canonicalParentUid];
    return `Child of ${cp.isCanonical ? mkLink(cp) : escapeHtml(cp.name)}`;
  }
  return '';
}

function getExternalDetails(p) {
  if (!p || p.isCanonical) return { parents: '', location: '' };
  const parents = p.parentsText || '';
  const locMatch = `${p.name} ${parents}`.match(/\((Aligarh|Umri|Amroha|Moradabad|Lucknow|Delhi|Rampur|Bijnor|Sambhal|Bareilly)\)/i);
  return { parents, location: locMatch ? locMatch[1] : '' };
}

const HISTORICAL_NOTES = {
  K_31: {
    badge: '📜 Iraq → Delhi (Humayun Era)',
    title: '📜 Historical Chronicle — Qazi Syed Ibraheem',
    text: 'Qazi Syed Ibraheem came to India from Iraq during the reign of Mughal Emperor Naseer-ud-din Humayun who ruled the territory what now consists of Afghanistan, Pakistan, Northern India and Bangladesh from 1530 to 1540 and again from 1555 to 1556. Syed Ibraheem settled down at Delhi. He was a great scholar of Islamic teachings. He got himself engaged in teaching theology.'
  },
  K_32: {
    badge: '⚖️ Qazi of Azampur (1607 AD)',
    title: '📜 Royal Decree — Qazi Syed Inayatullah',
    text: 'Emperor Jahangir who ruled India from 1605 to 1627 appointed the son of Syed Ibraheem, Syed Inayatullah through a royal decree the Qazi (Judge) of Azampur, a town in district Moradabad in 1014 Hijra i.e. 1607 AD. Syed Inayatullah had two sons — Syed Sadruddin and Syed Ghulam Mohiuddin. Syed Sadruddin became the Qazi of Azampur in his father’s place. Syed Ghulam Mohiuddin was appointed the Qazi of Amroha, a town in district Moradabad and now a district itself.'
  },
  'K_33.1': {
    badge: '⚖️ Qazi of Amroha',
    title: '⚖️ Qazi of Amroha',
    text: 'Syed Ghulam Mohiuddin was appointed the Qazi of Amroha, a town in district Moradabad and now a district itself.'
  },
  N_361: {
    badge: '⚖️ Qazi of Azampur',
    title: '⚖️ Qazi of Azampur',
    text: 'Syed Sadruddin became the Qazi of Azampur in his father’s place.'
  }
};

function renderPakistanBadge(p) {
  if (!p || !state.pakistanUids.has(p.uid)) return '';
  return '<div class="pakistan-pill">🇵🇰 Shifted to Pakistan</div>';
}

function renderHistoryBadge(p) {
  const hn = p ? HISTORICAL_NOTES[p.uid] : null;
  if (!hn) return '';
  return `<div class="history-title-pill">${escapeHtml(hn.badge)}</div>`;
}

function renderPersonTile(p, roleLabel) {
  const cls = p.originBranch === 'Branch A' ? 'branch-a' : (p.originBranch === 'Branch B' ? 'branch-b' : '');
  const parentsHtml = renderParentsHtml(p);
  const ext = getExternalDetails(p);
  return `
    <article class="character-card ${cls}">
      <div>${getCharacterSvg(p)}</div>
      <div class="role-label">${escapeHtml(roleLabel)}</div>
      <h3 class="char-name">${formatNameWithLineage(p)}</h3>
      ${p.ur ? `<div class="char-urdu urdu urdu-block" lang="ur">${escapeHtml(p.ur)}</div>` : ''}
      <div class="branch-pill">${escapeHtml(getFriendlyOriginTag(p))}</div>
      ${renderHistoryBadge(p)}
      ${renderPakistanBadge(p)}
      ${parentsHtml ? `<div class="char-parents">${parentsHtml}</div>` : ''}
      ${ext.location ? `<div class="char-parents"><strong>Location:</strong> ${escapeHtml(ext.location)}</div>` : ''}
    </article>
  `;
}

function renderCornerFiligree(posClass) {
  return `
    <svg class="corner-filigree ${posClass}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M6 58V18C6 11.4 11.4 6 18 6H58" stroke="#c59436" stroke-width="1.8"/>
      <path d="M12 52V22C12 16.5 16.5 12 22 12H52" stroke="#d4a345" stroke-width="1.1" stroke-dasharray="3 2"/>
      <path d="M18 18C26 18 28 24 22 28C16 32 18 40 24 40" stroke="#b88328" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M18 18C18 26 24 28 28 22C32 16 40 18 40 24" stroke="#b88328" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="14" cy="14" r="3.2" fill="#d4a345"/>
    </svg>
  `;
}

function renderShieldCrest(color) {
  return `
    <svg viewBox="0 0 40 46" width="38" height="44" aria-hidden="true">
      <path d="M20 3L35 9V22C35 32.5 28 40 20 43C12 40 5 32.5 5 22V9L20 3Z" fill="${color}" stroke="#d4a345" stroke-width="2"/>
      <path d="M20 11L23 18L30 20L23 23L20 31L17 23L10 20L17 18Z" fill="#f7e3ab" opacity="0.9"/>
    </svg>
  `;
}

function renderHeritagePortrait(variant) {
  const palette = variant === 'A'
    ? { bg: '#f8e6e4', coat: '#8b1620', turban: '#a8202c', trim: '#e0b75e', female: false }
    : variant === 'B'
      ? { bg: '#e6f3ea', coat: '#166534', turban: '#1d7a42', trim: '#e0b75e', female: false }
      : { bg: '#fbf0dc', coat: '#b46914', turban: '#d4943a', trim: '#f7e3ab', female: true };

  if (palette.female) {
    return `
      <svg viewBox="0 0 56 56" width="54" height="54" aria-hidden="true">
        <rect width="56" height="56" fill="${palette.bg}"/>
        <path d="M12 56C12 40 20 34 28 34C36 34 44 40 44 56Z" fill="${palette.coat}"/>
        <path d="M16 26C16 14 22 10 28 10C34 10 40 14 40 26L43 48H13L16 26Z" fill="${palette.turban}" opacity="0.92"/>
        <circle cx="28" cy="24" r="8.5" fill="#eec7a5"/>
        <path d="M24 23.5C24.5 23.5 25 23.5 25.2 23.8M30.8 23.8C31 23.5 31.5 23.5 32 23.5" stroke="#3b1d0f" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M25.5 27.5C27 28.8 29 28.8 30.5 27.5" stroke="#8b4232" stroke-width="1.2" stroke-linecap="round" fill="none"/>
        <path d="M17 20C21 15 35 15 39 20" stroke="${palette.trim}" stroke-width="1.5" fill="none"/>
      </svg>
    `;
  }
  return `
    <svg viewBox="0 0 56 56" width="54" height="54" aria-hidden="true">
      <rect width="56" height="56" fill="${palette.bg}"/>
      <path d="M10 56C11 41 19 35 28 35C37 35 45 41 46 56Z" fill="${palette.coat}"/>
      <path d="M28 36V56" stroke="${palette.trim}" stroke-width="1.6"/>
      <circle cx="28" cy="25" r="8.8" fill="#e8be9a"/>
      <path d="M20 26C21 32 24 35 28 35C32 35 35 32 36 26C33 28.5 23 28.5 20 26Z" fill="#3a2318"/>
      <path d="M17 20C17 12 22 8 28 8C34 8 39 12 39 20C34 17 22 17 17 20Z" fill="${palette.turban}"/>
      <path d="M19 16C24 13 32 13 37 16" stroke="${palette.trim}" stroke-width="1.4" fill="none"/>
      <circle cx="25" cy="24" r="1" fill="#2c1406"/>
      <circle cx="31" cy="24" r="1" fill="#2c1406"/>
    </svg>
  `;
}

function formatShajraParagraphs(txt) {
  return String(txt || '')
    .split(/\n\s*\n+/)
    .map(p => p.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map(p => `<p>${escapeHtml(p)}</p>`)
    .join('');
}

function renderWelcome() {
  document.getElementById('storyProgress').textContent = 'Home · Shajra Khandan-e-Saadat';
  const pText = (n) => (state.shajraPages.find(x => x.page === n)?.text || '');
  const sections = [
    {
      label: '1. Origins & Syeds',
      html: formatShajraParagraphs([pText(2), pText(3), pText(4).split('This part of our shajra')[0]].join('\n\n'))
    },
    {
      label: '2. Delhi & Amroha',
      html: formatShajraParagraphs(['This part of our shajra' + (pText(4).split('This part of our shajra')[1] || ''), pText(5)].join('\n\n'))
    },
    {
      label: '3. Bachhraon & Sources',
      html: formatShajraParagraphs([pText(6), pText(7)].join('\n\n'))
    },
    {
      label: '4. اردو معروضات',
      html: `
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p8-0.png" alt="Urdu Preface Page 8 (Part 1)" />
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p8-1.png" alt="Urdu Preface Page 8 (Part 2)" />
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p8-2.png" alt="Urdu Preface Page 8 (Part 3)" />
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p9-0.png" alt="Urdu Preface Page 9 (Part 1)" />
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p9-1.png" alt="Urdu Preface Page 9 (Part 2)" />
        <img class="shajra-urdu-scan" src="${ASSET_ROOT}shajra-p10-0.png" alt="Urdu Preface Page 10" />
      `
    }
  ];
  const secIdx = Math.max(0, Math.min(sections.length - 1, state.shajraSection || 0));
  const nextSecIdx = (secIdx + 1) % sections.length;

  document.getElementById('storybookPage').innerHTML = `
    <div class="illuminated-book-shell">
      <div class="illuminated-spread">
        <section class="book-leaf left-leaf">
          ${renderCornerFiligree('tl')}
          ${renderCornerFiligree('bl')}
          <div class="book-inner-frame">
            <h2 class="chapter-title" style="font-size:1.75rem;text-align:center;margin-bottom:4px;">Shajra Khandan-e-Saadat</h2>
            <div class="story-sub" style="text-align:center;font-style:italic;">from Qazi Syed Naimatullah — Nov 2020</div>
            <div class="shajra-author-pill">Compiled by Afsar Ali Jafri · Delhi, 2 Dec 2020</div>

            <div class="shajra-tabs" role="tablist" aria-label="Shajra Preface Sections">
              ${sections.map((s, idx) => `
                <button type="button" class="shajra-tab ${idx === secIdx ? 'active' : ''}" data-shajra-sec="${idx}">
                  ${escapeHtml(s.label)}
                </button>
              `).join('')}
            </div>

            <div class="shajra-scroll-body">
              ${sections[secIdx].html}
            </div>

            <div style="margin-top:12px;">
              <button type="button" class="tap-cta" data-shajra-sec="${nextSecIdx}">
                ${secIdx < sections.length - 1 ? 'Read Next Section →' : 'Back to Section 1 ↺'}
              </button>
            </div>
          </div>
        </section>

        <section class="book-leaf right-leaf">
          ${renderCornerFiligree('tr')}
          ${renderCornerFiligree('br')}
          <div class="book-inner-frame">
            <div class="shajra-photo-frame">
              <img src="${ASSET_ROOT}shajra-p5-0.png" alt="Syed Rafiq Ali & Syed Zahoor Ali — Historical Photograph from Shajra Document" />
              <div class="shajra-photo-caption">Syed Rafiq Ali &amp; Syed Zahoor Ali (Exact Photograph from Shajra Document)</div>
            </div>

            <div class="home-tree-gateway">
              <h3 class="chapter-title" style="font-size:1.35rem;text-align:center;margin:0;">Enter the Interactive Family Tree</h3>
              <div class="home-branch-row">
                <button type="button" class="journey-dot tab-origins" data-open-book="ORIGINS">Hazrat Ali to Syed Naimatullah</button>
                <button type="button" class="journey-dot tab-trunk1" data-open-book="TRUNK_1"><span class="tab-top-flags">🇮🇶 → 🇮🇳</span><span>Qazi Syed Ibraheem to Qazi Syed Hafeez Ali</span></button>
                <button type="button" class="journey-dot tab-trunk2" data-open-book="TRUNK_2">Qazi Syed Hafeez Ali to Qazi Syed Shair Ali</button>
                <button type="button" class="journey-dot tab-a" data-open-book="A">Syed Sarfaraz Ali (A)</button>
                <button type="button" class="journey-dot tab-b" data-open-book="B">Syed Asad Ali (B)</button>
                <button type="button" class="journey-dot tab-c" data-open-book="C">Aleemun-nisa (C)</button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}

function getDirectParent(p) {
  if (!p) return null;
  const pid = p.fatherUid || p.motherUid || p.canonicalParentUid;
  return pid ? state.model.individuals[pid] || null : null;
}

function renderAncestorButtons(person) {
  const a1 = getDirectParent(person);
  const a2 = getDirectParent(a1);
  const a3 = getDirectParent(a2);
  const isF = (x) => x && (x.gender === 'F' || x.gender === 'female');
  const isM = (x) => x && (x.gender === 'M' || x.gender === 'male');
  const items = [
    a1 ? { person: a1, cls: 'gen1', label: isF(a1) ? 'Mother' : (isM(a1) ? 'Father' : 'Parent') } : null,
    a2 ? { person: a2, cls: 'gen2', label: isF(a2) ? 'Grandmother' : (isM(a2) ? 'Grandfather' : 'Grandparent') } : null,
    a3 ? { person: a3, cls: 'gen3', label: isF(a3) ? 'Great-Grandmother' : (isM(a3) ? 'Great-Grandfather' : 'Great-Grandparent') } : null
  ].filter(Boolean);

  if (!items.length) return '';
  return `
    <div class="ancestors-bar" aria-label="Previous 3 Generations">
      ${items.map(it => `
        <button type="button" class="anc-pill ${it.cls}" data-jump-person="${escapeHtml(it.person.uid)}">
          <span class="anc-rel">${escapeHtml(it.label)} ·</span>
          <span class="anc-name">${escapeHtml(it.person.name)}</span>
        </button>
      `).join('')}
    </div>
  `;
}

function renderShareLinkButton(person) {
  if (!person || !person.slug) return '';
  return `<button type="button" class="share-link-btn" data-copy-slug="${escapeHtml(person.slug)}">🔗 Copy Page Link</button>`;
}

function getSiblings(person) {
  if (!person) return [];
  const par = getDirectParent(person);
  if (!par) return [];
  const seen = new Set([person.uid]);
  const sibs = [];
  for (const mid of (state.marriagesByPerson.get(par.uid) || [])) {
    const m = state.model.marriages[mid];
    if (!m) continue;
    for (const cid of m.childrenUids) {
      if (!seen.has(cid) && state.model.individuals[cid]) {
        seen.add(cid);
        sibs.push(state.model.individuals[cid]);
      }
    }
  }
  return sibs;
}

function renderFamilyPage() {
  const m = state.model.marriages[state.activeMarriageId];
  if (!m) {
    // Leaf person with no marriage/children
    const p = state.model.individuals[state.activeFocusUid];
    if (!p) { renderWelcome(); return; }
    document.getElementById('storyProgress').textContent = `${p.originBranch}`;
    const isPkPage = state.pakistanUids.has(p.uid);
    const sibs = getSiblings(p);
    const sibHtml = sibs.length ? `
      <h3 class="chapter-title" style="font-size:1.25rem;text-align:center;margin:14px 0 8px;">
        Brothers &amp; Sisters (${sibs.length})
      </h3>
      <div class="children-stack">
        ${sibs.map(s => `
          <article class="child-row-card" data-jump-person="${escapeHtml(s.uid)}">
            <div class="child-avatar">${getCharacterSvg(s)}</div>
            <div class="child-info">
              <h4 class="char-name">${formatNameWithLineage(s)}</h4>
              ${s.ur ? `<div class="char-urdu urdu urdu-block" style="font-size:1.05rem;margin-bottom:2px;" lang="ur">${escapeHtml(s.ur)}</div>` : ''}
              ${renderHistoryBadge(s)}
              ${renderPakistanBadge(s)}
              <div style="margin-top:5px;">
                <button type="button" class="tap-cta" data-jump-person="${escapeHtml(s.uid)}">View ${escapeHtml(s.name.split(' ')[0])}</button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    ` : '';
    document.getElementById('storybookPage').innerHTML = `
      <div class="illuminated-book-shell ${isPkPage ? 'pakistan-theme' : ''}">
        <div class="illuminated-spread">
          <section class="book-leaf left-leaf">
            ${renderCornerFiligree('tl')}
            ${renderCornerFiligree('bl')}
            <div class="book-inner-frame">
              ${renderAncestorButtons(p)}
              <div class="chapter-head">
                <div class="chapter-eyebrow">${escapeHtml(p.originBranch)}</div>
                <h2 class="chapter-title">Meet ${escapeHtml(p.name)}</h2>
                <p class="story-sub">This family chapter features ${escapeHtml(p.name)}.</p>
              </div>
              <div class="single-stage">
                ${renderPersonTile(p, 'Family Member')}
              </div>
              ${renderShareLinkButton(p)}
            </div>
          </section>

          <section class="book-leaf right-leaf">
            ${renderCornerFiligree('tr')}
            ${renderCornerFiligree('br')}
            <div class="book-inner-frame">
              <div class="chapter-eyebrow">Family Details</div>
              <p class="story-sub" style="text-align:center;margin:10px 0;">
                No marriage or children are recorded for ${escapeHtml(p.name)} in the family archive.
              </p>
              ${sibHtml}
            </div>
          </section>
        </div>
      </div>
    `;
    return;
  }

  const rawP1 = state.model.individuals[m.partner1Uid];
  const rawP2 = m.partner2Uid ? state.model.individuals[m.partner2Uid] : null;
  const swapOrder = Boolean(rawP2 && state.activeFocusUid && state.activeFocusUid === rawP2.uid);
  const p1 = swapOrder ? rawP2 : rawP1;
  const p2 = swapOrder ? rawP1 : rawP2;
  const kids = m.childrenUids.map(u => state.model.individuals[u]).filter(Boolean);

  // Check if p1 has multiple marriages
  const allMarriagesForP1 = state.marriagesByPerson.get(p1.uid) || [];

  const bookList = state.bookOrder[state.activeBook] || [];
  const idx = bookList.indexOf(m.marriageId);
  const prevId = idx > 0 ? bookList[idx - 1] : null;
  const nextId = idx >= 0 && idx + 1 < bookList.length ? bookList[idx + 1] : null;

  document.getElementById('storyProgress').textContent = idx >= 0
    ? `Family ${idx + 1} of ${bookList.length}`
    : `${p1.originBranch}`;

  const bothInTreeWithLineage = Boolean(p1 && p2 && p1.isCanonical && p2.isCanonical && p1.lineageId && p2.lineageId);
  const bothCanonical = Boolean(p1 && p2 && p1.isCanonical && p2.isCanonical);
  let badgeText = 'Family Story';
  let storyLead = '';
  if (bothInTreeWithLineage && m.marriageType === 'cross-branch') {
    badgeText = 'Married in the same family · Their families came together';
    storyLead = `Meet ${p1.name} and ${p2.name}. Both are in the Jafri family tree with lineage numbers — they came from two parts of the family and got married!`;
  } else if (bothInTreeWithLineage && m.marriageType === 'same-bloodline') {
    badgeText = 'Married in the same family';
    storyLead = `Meet ${p1.name} and ${p2.name}. Both are in the Jafri family tree with lineage numbers and got married!`;
  } else if (bothCanonical) {
    badgeText = 'Married in the same family';
    storyLead = `Meet ${p1.name} and ${p2.name}. Both are in the Jafri family tree and got married.`;
  } else if (p2) {
    badgeText = allMarriagesForP1.length > 1
      ? `Marriage ${m.marriageOrder} of ${allMarriagesForP1.length} · Married outside the family`
      : 'Married outside the Jafri family';
    const ext = getExternalDetails(p2);
    const detailBits = [ext.parents, ext.location ? `from ${ext.location}` : ''].filter(Boolean).join(' · ');
    storyLead = `Meet ${p1.name} and ${p2.name}. ${p2.name}${detailBits ? ` (${detailBits})` : ''} is not in the Jafri family tree (married from outside the family).`;
  } else {
    badgeText = 'Parent & Children';
    storyLead = `Meet ${p1.name}.`;
  }

  const parentJumpUid = p1.fatherUid || p1.motherUid || p1.canonicalParentUid;
  const unverifiedWarn = m.verificationStatus && m.verificationStatus.includes('Requires Verification')
    ? `<div class="unverified-banner">Note: This family record requires verification in the source archive (${escapeHtml(m.note || 'details not separated in the source')}).</div>`
    : '';

  const multiMarriageSwitcher = allMarriagesForP1.length > 1 ? `
    <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
      ${allMarriagesForP1.map(mid => {
        const om = state.model.marriages[mid];
        const osp = om.partner2Uid ? state.model.individuals[om.partner2Uid] : null;
        return `<button type="button" class="journey-dot ${mid === m.marriageId ? 'active' : ''}" data-open-marriage="${mid}">Marriage ${om.marriageOrder}: ${escapeHtml(osp?.name || 'Spouse')}</button>`;
      }).join('')}
    </div>
  ` : '';

  const roleOf = (p) => p.gender === 'F' ? 'Mother / Wife' : (p.gender === 'M' ? 'Father / Husband' : 'Parent / Spouse');
  const missingSpouseRole = p1.gender === 'M' ? 'Mother / Wife' : (p1.gender === 'F' ? 'Father / Husband' : 'Spouse');
  const missingSpouseCard = `
    <article class="character-card unrecorded-spouse">
      <div style="font-size:2rem;line-height:1;margin:8px 0 6px;color:#8b5a1e;" aria-hidden="true">📜</div>
      <div class="role-label">${escapeHtml(missingSpouseRole)}</div>
      <h3 class="char-name" style="font-size:1rem;color:#6b4423;">Not recorded in the family archive</h3>
      <div class="char-parents">Original 58-page family record does not list this spouse’s name.</div>
    </article>
  `;
  const coupleStageHtml = p2 ? `
    <div class="couple-stage">
      ${renderPersonTile(p1, roleOf(p1))}
      <div class="marriage-heart">
        <div class="heart-medallion" aria-hidden="true">♥</div>
        <div class="married-caption">Married</div>
      </div>
      ${renderPersonTile(p2, roleOf(p2))}
    </div>
  ` : `
    <div class="couple-stage">
      ${renderPersonTile(p1, roleOf(p1))}
      <div class="marriage-heart">
        <div class="heart-medallion" aria-hidden="true">♥</div>
        <div class="married-caption">Family</div>
      </div>
      ${missingSpouseCard}
    </div>
  `;

  const childrenHtml = kids.length ? `
    <h3 class="chapter-title" style="font-size:1.35rem;text-align:center;margin:4px 0 8px;">
      Their ${kids.length === 1 ? 'Child' : `Children (${kids.length} Brothers &amp; Sisters)`}
    </h3>
    <div class="children-stack">
      ${kids.map((k, i) => {
        const kMarriages = state.marriagesByPerson.get(k.uid) || [];
        const kFirst = kMarriages.length ? state.model.marriages[kMarriages[0]] : null;
        const kSpouse = kFirst && kFirst.partner2Uid
          ? state.model.individuals[kFirst.partner1Uid === k.uid ? kFirst.partner2Uid : kFirst.partner1Uid]
          : null;
        const totalKChildren = kMarriages.reduce((sum, mid) => sum + state.model.marriages[mid].childrenUids.length, 0);
        return `
          <article class="child-row-card" data-jump-person="${escapeHtml(k.uid)}">
            <div class="child-avatar">${getCharacterSvg(k)}</div>
            <div class="child-info">
              <h4 class="char-name">${formatNameWithLineage(k)}</h4>
              ${k.ur ? `<div class="char-urdu urdu urdu-block" style="font-size:1.05rem;margin-bottom:2px;" lang="ur">${escapeHtml(k.ur)}</div>` : ''}
              ${renderHistoryBadge(k)}
              ${renderPakistanBadge(k)}
              ${kSpouse ? `<div style="font-size:0.78rem;color:#6b4423;margin-top:2px;">${kSpouse.isCanonical ? 'Married in same family' : 'Married outside family'}: ${escapeHtml(kSpouse.name)}${kSpouse.lineageId ? ` · ${escapeHtml(kSpouse.lineageId)}` : ''}${!kSpouse.isCanonical && kSpouse.parentsText ? ` (${escapeHtml(kSpouse.parentsText)})` : ''}</div>` : ''}
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:5px;">
                <button type="button" class="tap-cta" data-jump-person="${escapeHtml(k.uid)}">
                  ${kMarriages.length ? `Meet ${escapeHtml(k.name.split(' ')[0])}’s family` : `View ${escapeHtml(k.name.split(' ')[0])}`}
                </button>
                ${totalKChildren > 0 ? `<span class="branch-pill" style="margin-top:0;">${totalKChildren} ${totalKChildren === 1 ? 'child' : 'children'}</span>` : ''}
              </div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  ` : `<p class="story-sub" style="text-align:center;margin:16px 0;">No children are recorded for this couple in the family archive.</p>`;

  const chronicleNote = HISTORICAL_NOTES[p1.uid] || (p2 && HISTORICAL_NOTES[p2.uid]) || null;
  const chronicleHtml = chronicleNote ? `
    <div class="historical-chronicle-box">
      <div class="historical-chronicle-title">${escapeHtml(chronicleNote.title)}</div>
      <div class="historical-chronicle-body">${escapeHtml(chronicleNote.text)}</div>
    </div>
  ` : '';

  const isPkPage = state.pakistanUids.has(p1.uid) || (p2 && state.pakistanUids.has(p2.uid));
  document.getElementById('storybookPage').innerHTML = `
    <div class="illuminated-book-shell ${isPkPage ? 'pakistan-theme' : ''}">
      <div class="illuminated-spread">
        <section class="book-leaf left-leaf">
          ${renderCornerFiligree('tl')}
          ${renderCornerFiligree('bl')}
          <div class="book-inner-frame">
            ${renderAncestorButtons(p1)}

            <div class="chapter-head" style="margin-bottom:12px;">
              <div class="chapter-eyebrow">${escapeHtml(badgeText)}</div>
              <h2 class="chapter-title" style="font-size:1.55rem;">Meet ${escapeHtml(p1.name)}${p2 ? ` &amp; ${escapeHtml(p2.name)}` : ''}</h2>
              <p class="story-lead" style="font-size:0.96rem;">${escapeHtml(storyLead)}</p>
            </div>

            ${multiMarriageSwitcher}
            ${unverifiedWarn}
            ${coupleStageHtml}
            ${renderShareLinkButton(p1)}
            ${chronicleHtml}
          </div>
        </section>

        <section class="book-leaf right-leaf">
          ${renderCornerFiligree('tr')}
          ${renderCornerFiligree('br')}
          <div class="book-inner-frame">
            <div class="chapter-eyebrow">The Next Generation</div>
            ${childrenHtml}
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderBookTabs() {
  document.getElementById('bookTabs').innerHTML = BOOKS.map(b => `
    <button type="button" class="journey-dot ${b.cls || ''} ${state.activeBook === b.id ? 'active' : ''}" data-open-book="${b.id}">
      ${b.topFlags ? `<span class="tab-top-flags">${escapeHtml(b.topFlags)}</span>` : ''}
      <span class="tab-label-desktop">${escapeHtml(b.label)}</span>
      <span class="tab-label-mobile">${b.topFlags ? `${escapeHtml(b.topFlags.replace(/\s+/g, ''))} ` : ''}${escapeHtml(b.mobileLabel || b.label)}</span>
    </button>
  `).join('');
}

function openBook(bookId, opts = { pushUrl: true }) {
  state.activeBook = bookId;
  renderBookTabs();
  if (bookId === 'WELCOME') {
    state.activeMarriageId = null;
    state.activeFocusUid = null;
    if (opts.pushUrl && typeof history !== 'undefined') {
      const homeUrl = new URL(BASE_PATH, location.href).pathname;
      if (location.pathname !== homeUrl) history.pushState({ bookId: 'WELCOME' }, '', homeUrl);
      document.title = 'Shajra Khandan-e-Saadat (The Jafri Family Tree)';
    }
    renderWelcome();
    return;
  }
  const book = BOOKS.find(b => b.id === bookId);
  const list = state.bookOrder[bookId] || [];
  if (list.length) {
    state.activeMarriageId = list[0];
    state.activeFocusUid = null;
  } else if (book?.rootUid) {
    state.activeMarriageId = null;
    state.activeFocusUid = book.rootUid;
  }
  renderFamilyPage();
}

function jumpToPerson(uid, opts = { pushUrl: true }) {
  const p = state.model.individuals[uid];
  if (!p) return;
  // Switch book tab to match person's branch
  const bMap = {
    'Origins': 'ORIGINS',
    'Central Trunk': (p.generation && p.generation >= 35) ? 'TRUNK_2' : 'TRUNK_1',
    'Branch A': 'A',
    'Branch B': 'B',
    'Branch C': 'C'
  };
  const targetBook = bMap[p.originBranch] || state.activeBook;
  if (targetBook && targetBook !== 'WELCOME') state.activeBook = targetBook;
  renderBookTabs();

  const mids = state.marriagesByPerson.get(uid) || [];
  state.activeFocusUid = uid;
  if (mids.length) {
    state.activeMarriageId = mids[0];
  } else {
    state.activeMarriageId = null;
  }
  if (opts.pushUrl && p.slug && typeof history !== 'undefined') {
    const targetPath = new URL(`${BASE_PATH}p/${p.slug}/`, location.href).pathname;
    if (location.pathname !== targetPath) history.pushState({ uid: p.uid }, '', targetPath);
    document.title = `${p.name}${p.lineageId ? ` · ${p.lineageId}` : ''} — Shajra Khandan-e-Saadat`;
  }
  renderFamilyPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function buildBookOrders() {
  const roots = { ORIGINS: 'G1', TRUNK_1: 'K_31', TRUNK_2: 'K_35', A: 'K_39.1', B: 'K_39.2', C: 'K_39.3' };
  for (const [bookId, rootUid] of Object.entries(roots)) {
    const order = [];
    const seenM = new Set();
    const seenU = new Set();
    const q = [rootUid];
    while (q.length) {
      const u = q.shift();
      if (seenU.has(u)) continue;
      seenU.add(u);
      const p = state.model.individuals[u];
      if (!p) continue;
      if (bookId === 'ORIGINS' && p.generation > 30) continue;
      if (bookId === 'TRUNK_1' && (p.generation < 31 || p.generation > 34)) continue;
      if (bookId === 'TRUNK_2' && (p.generation < 35 || p.generation > 38)) continue;

      const mids = state.marriagesByPerson.get(u) || [];
      for (const mid of mids) {
        if (!seenM.has(mid)) {
          seenM.add(mid);
          order.push(mid);
          for (const cid of state.model.marriages[mid].childrenUids) q.push(cid);
        }
      }
    }
    state.bookOrder[bookId] = order;
  }
}

function autoUrduName(englishName) {
  const dict = {
    syed: 'سید', syeda: 'سیدہ', qazi: 'قاضی', qauzi: 'قاضی', haji: 'حاجی', maulvi: 'مولوی', maulana: 'مولانا',
    ali: 'علی', jafri: 'جعفری', jaufri: 'جعفری', khan: 'خان', siddiqui: 'صدیقی', qureshi: 'قریشی', farooqui: 'فاروقی',
    mohammad: 'محمد', muhammad: 'محمد', mohd: 'محمد', ahmad: 'احمد', ahmed: 'احمد', hussain: 'حسین', husain: 'حسین',
    hasan: 'حسن', fatima: 'فاطمہ', khatoon: 'خاتون', begum: 'بیگم', bano: 'بانو', jahan: 'جہاں', ara: 'آرہ',
    jamal: 'جمال', hamza: 'حمزہ', zainab: 'زینب', ayesha: 'عائشہ', aaisha: 'عائشہ', sana: 'ثنا', uzma: 'عظمیٰ',
    afzal: 'افضل', afsar: 'افسر', rehan: 'ریحان', perveen: 'پروین', parveen: 'پروین', akif: 'عاکف', atique: 'عتیق',
    haaziq: 'حاذق', aaira: 'عائرہ', izyaan: 'اذیان', zia: 'ضیا', azhar: 'اظہر', asad: 'اسد', sarfaraz: 'سرفراز',
    shair: 'شیر', ibraheem: 'ابراہیم', ibrahim: 'ابراہیم', hafeez: 'حفیظ', rafiq: 'رفیق', ashiq: 'عاشق',
    shafiq: 'شفیق', laiq: 'لائق', shaiq: 'شائق', murtaza: 'مرتضیٰ', irtaza: 'ارتضیٰ', istifa: 'استفا',
    iqbal: 'اقبال', kaneez: 'کنیز', shamim: 'شمیم', noor: 'نور', zahoor: 'ظہور', aftab: 'آفتاب', anwar: 'انور',
    umar: 'عمر', usman: 'عثمان', bilal: 'بلال', tariq: 'طارق', faisal: 'فیصل', zoya: 'زویا', zara: 'زارا',
    maya: 'مایہ', sara: 'سارہ', inaya: 'عنایہ', ayaan: 'ایان', areeb: 'اریب', reem: 'ریم'
  };
  if (state.model?.individuals) {
    for (const ind of Object.values(state.model.individuals)) {
      if (!ind.isCanonical || !ind.name || !ind.ur) continue;
      const eParts = ind.name.replace(/^\d+\.\s*/, '').trim().split(/\s+/);
      const uParts = ind.ur.trim().split(/\s+/);
      if (eParts.length === uParts.length) {
        for (let i = 0; i < eParts.length; i++) {
          const k = eParts[i].toLowerCase().replace(/[^a-z]/g, '');
          if (k && !dict[k]) dict[k] = uParts[i];
        }
      }
    }
  }
  const translitWord = (w) => {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    if (!clean) return '';
    if (dict[clean]) return dict[clean];
    const digraphs = [
      ['kh', 'خ'], ['sh', 'ش'], ['ch', 'چ'], ['gh', 'غ'], ['ph', 'ف'],
      ['th', 'تھ'], ['dh', 'دھ'], ['bh', 'بھ'], ['jh', 'جھ'], ['zh', 'ژ'],
      ['aa', 'ا'], ['ee', 'ی'], ['ii', 'ی'], ['oo', 'و'], ['uu', 'و'], ['ai', 'ی']
    ];
    const singles = {
      a: 'ا', b: 'ب', c: 'ک', d: 'د', e: 'ی', f: 'ف', g: 'گ', h: 'ہ', i: 'ی',
      j: 'ج', k: 'ک', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'پ', q: 'ق', r: 'ر',
      s: 'س', t: 'ت', u: 'و', v: 'و', w: 'و', x: 'کس', y: 'ی', z: 'ز'
    };
    let out = '';
    let i = 0;
    while (i < clean.length) {
      const two = clean.slice(i, i + 2);
      const dm = digraphs.find(d => d[0] === two);
      if (dm) {
        out += dm[1];
        i += 2;
      } else {
        const ch = clean[i];
        if (i > 0 && i < clean.length - 1 && (ch === 'a' || ch === 'e' || ch === 'i' || ch === 'u')) {
          if (ch === 'i' || ch === 'e') out += 'ی';
          else if (ch === 'u') out += 'و';
        } else {
          out += singles[ch] || '';
        }
        i += 1;
      }
    }
    return out;
  };
  return String(englishName || '').trim().split(/\s+/).map(translitWord).filter(Boolean).join(' ');
}

function rebuildDerivedState(additions = { spouses: [], children: [], photos: [] }) {
  state.model = JSON.parse(JSON.stringify(state.baseModelRaw));
  state.marriagesByPerson = new Map();

  const registerMarriage = (mid, m) => {
    if (m.partner1Uid) {
      if (!state.marriagesByPerson.has(m.partner1Uid)) state.marriagesByPerson.set(m.partner1Uid, []);
      if (!state.marriagesByPerson.get(m.partner1Uid).includes(mid)) state.marriagesByPerson.get(m.partner1Uid).push(mid);
    }
    if (m.partner2Uid) {
      if (!state.marriagesByPerson.has(m.partner2Uid)) state.marriagesByPerson.set(m.partner2Uid, []);
      if (!state.marriagesByPerson.get(m.partner2Uid).includes(mid)) state.marriagesByPerson.get(m.partner2Uid).push(mid);
    }
  };

  for (const [mid, m] of Object.entries(state.model.marriages)) {
    registerMarriage(mid, m);
  }

  // Merge live added spouses (append-only)
  for (const row of (additions.spouses || [])) {
    const member = state.model.individuals[row.member_uid];
    if (!member) continue;
    const spUid = `LIVE_SP_${row.id}`;
    const parentsBits = [row.spouse_parents, row.spouse_location ? `(${row.spouse_location})` : ''].filter(Boolean).join(' ');
    state.model.individuals[spUid] = {
      uid: spUid,
      isCanonical: false,
      lineageId: '',
      name: row.spouse_name,
      ur: autoUrduName(row.spouse_name),
      gender: row.spouse_gender || (member.gender === 'female' ? 'male' : 'female'),
      generation: member.generation,
      originBranch: 'External',
      parentsText: parentsBits || '',
      verificationStatus: 'Admin Added'
    };
    const mid = `LIVE_MAR_${row.id}`;
    const existingMids = state.marriagesByPerson.get(member.uid) || [];
    const firstEmpty = existingMids.find(id => !state.model.marriages[id].partner2Uid);
    if (firstEmpty) {
      state.model.marriages[firstEmpty].partner2Uid = spUid;
      registerMarriage(firstEmpty, state.model.marriages[firstEmpty]);
    } else {
      const mObj = {
        marriageId: mid,
        partner1Uid: member.uid,
        partner2Uid: spUid,
        marriageOrder: existingMids.length + 1,
        marriageType: 'external',
        childrenUids: [],
        verificationStatus: 'Admin Added'
      };
      state.model.marriages[mid] = mObj;
      registerMarriage(mid, mObj);
    }
  }

  // Merge live added children / newborns (append-only)
  for (const row of (additions.children || [])) {
    const par = state.model.individuals[row.parent_uid];
    if (!par) continue;
    const chUid = `LIVE_CH_${row.id}`;
    const parMids = state.marriagesByPerson.get(par.uid) || [];
    let targetMid = row.marriage_ref && state.model.marriages[row.marriage_ref] ? row.marriage_ref : parMids[0];
    if (!targetMid) {
      targetMid = `LIVE_PAR_MAR_${par.uid}`;
      state.model.marriages[targetMid] = {
        marriageId: targetMid,
        partner1Uid: par.uid,
        partner2Uid: null,
        marriageOrder: 1,
        marriageType: 'single-parent',
        childrenUids: [],
        verificationStatus: 'Admin Added'
      };
      registerMarriage(targetMid, state.model.marriages[targetMid]);
    }
    const mar = state.model.marriages[targetMid];
    const p1 = state.model.individuals[mar.partner1Uid];
    const p2 = mar.partner2Uid ? state.model.individuals[mar.partner2Uid] : null;
    const isFemalePar = p1?.gender === 'female' || p1?.gender === 'F';
    state.model.individuals[chUid] = {
      uid: chUid,
      isCanonical: true,
      lineageId: row.birth_date ? `Born ${row.birth_date}` : 'New Generation',
      name: row.child_name,
      ur: row.child_urdu || autoUrduName(row.child_name),
      gender: row.gender || 'male',
      generation: (par.generation || 44) + 1,
      originBranch: par.originBranch || 'Branch A',
      fatherUid: isFemalePar ? (p2?.uid || null) : p1?.uid,
      motherUid: isFemalePar ? p1?.uid : (p2?.uid || null),
      canonicalParentUid: par.uid,
      verificationStatus: 'Admin Added'
    };
    if (!mar.childrenUids.includes(chUid)) mar.childrenUids.push(chUid);
  }

  // Merge live uploaded photos (latest per member)
  for (const row of (additions.photos || [])) {
    if (state.model.individuals[row.member_uid]) {
      state.model.individuals[row.member_uid].photoUrl = row.photo_url;
    }
  }

  buildBookOrders();

  // Compute Zia Ali Jafri (K_41.5.A4) + all descendants + flagged sheet heads
  state.pakistanUids = new Set(['K_41.5.A4', 'K_42.13', 'K_41.13.B1']);
  const pkQ = ['K_41.5.A4'];
  while (pkQ.length) {
    const u = pkQ.shift();
    for (const mid of (state.marriagesByPerson.get(u) || [])) {
      const m = state.model.marriages[mid];
      if (!m) continue;
      for (const cid of m.childrenUids) {
        if (!state.pakistanUids.has(cid)) {
          state.pakistanUids.add(cid);
          pkQ.push(cid);
        }
      }
    }
  }
}

function renderAdminBar() {
  const root = document.getElementById('adminRoot');
  const authBtn = document.getElementById('btnAdminAuth');
  if (!root) return;
  if (!state.adminSession) {
    root.innerHTML = '';
    if (authBtn) authBtn.textContent = '🔐 Admin Login';
    return;
  }
  const shortId = displayAdminId(state.adminSession.email);
  if (authBtn) authBtn.textContent = `🔐 Admin: ${shortId}`;
  root.innerHTML = `
    <div class="admin-bar">
      <div style="font-size:0.8rem;font-weight:700;">
        🔐 Admin Mode (${escapeHtml(shortId)}) · <span style="color:#f7e3ab;">Additions &amp; Photos Only</span>
      </div>
      <div class="admin-bar-actions">
        <button type="button" class="admin-act-btn" data-admin-modal="spouse">💍 Add Spouse</button>
        <button type="button" class="admin-act-btn" data-admin-modal="child">👶 Add Child / Newborn</button>
        <button type="button" class="admin-act-btn" data-admin-modal="photo">📷 Upload Photo</button>
        <button type="button" class="admin-act-btn logout" data-admin-logout="1">Logout</button>
      </div>
    </div>
  `;
}

function getSearchSubtitle(p) {
  const p1 = getDirectParent(p);
  const p2 = getDirectParent(p1);
  if (p1 && p2) return `Parent: ${p1.name} · Grandparent: ${p2.name}`;
  if (p1) return `Parent: ${p1.name}`;
  if (!p.isCanonical) {
    const mids = state.marriagesByPerson.get(p.uid) || [];
    const m = mids.length ? state.model.marriages[mids[0]] : null;
    const sp = m ? state.model.individuals[m.partner1Uid === p.uid ? m.partner2Uid : m.partner1Uid] : null;
    const bits = [p.parentsText || '', sp ? `Spouse of ${sp.name}` : ''].filter(Boolean);
    if (bits.length) return bits.join(' · ');
  }
  return p.originBranch;
}

function openAdminModal(mode) {
  const existing = document.querySelector('.admin-modal-backdrop');
  if (existing) existing.remove();

  const wrap = document.createElement('div');
  wrap.className = 'admin-modal-backdrop';

  if (mode === 'login') {
    wrap.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-label="Admin Login">
        <h3>🔐 Family Admin Login</h3>
        <p style="font-size:0.8rem;color:#4b5d75;margin:0 0 12px;">Enter your shared Admin ID and password. Only adding spouses, children, and photos is allowed.</p>
        <form id="adminForm">
          <div class="admin-field">
            <label for="admEmail">Admin ID</label>
            <input type="text" id="admEmail" required autocomplete="username" placeholder="e.g. admin1" />
          </div>
          <div class="admin-field">
            <label for="admPass">Password</label>
            <input type="password" id="admPass" required placeholder="••••••••" />
          </div>
          <div id="admMsg" class="admin-msg"></div>
          <div class="admin-modal-btns">
            <button type="button" class="admin-act-btn" data-close-modal="1">Cancel</button>
            <button type="submit" class="tap-cta">Sign In</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#adminForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = wrap.querySelector('#admMsg');
      msg.className = 'admin-msg';
      msg.textContent = 'Signing in...';
      try {
        state.adminSession = await signInAdmin(
          wrap.querySelector('#admEmail').value,
          wrap.querySelector('#admPass').value
        );
        wrap.remove();
        renderAdminBar();
      } catch (err) {
        msg.className = 'admin-msg err';
        msg.textContent = err.message;
      }
    });
  } else {
    const preUid = state.activeFocusUid || (state.activeMarriageId && state.model.marriages[state.activeMarriageId]?.partner1Uid) || '';
    const prePerson = preUid ? state.model.individuals[preUid] : null;
    const titleMap = {
      spouse: '💍 Add Spouse to Existing Member',
      child: '👶 Add Child / Newborn',
      photo: '📷 Upload Member Photo'
    };
    const extraFields = mode === 'spouse' ? `
      <div class="admin-field">
        <label for="admSpouseName">Spouse Full Name *</label>
        <input type="text" id="admSpouseName" required placeholder="e.g. Zainab Fatima" />
      </div>
      <div class="admin-field">
        <label for="admSpouseGender">Gender</label>
        <select id="admSpouseGender"><option value="female">Female</option><option value="male">Male</option></select>
      </div>
      <div class="admin-field">
        <label for="admSpouseParents">Parents (Optional)</label>
        <input type="text" id="admSpouseParents" placeholder="e.g. D/o Tariq Ali" />
      </div>
      <div class="admin-field">
        <label for="admSpouseLoc">City / Location (Optional)</label>
        <input type="text" id="admSpouseLoc" placeholder="e.g. Delhi / Karachi" />
      </div>
    ` : mode === 'child' ? `
      <div class="admin-field">
        <label for="admChildName">Child / Newborn Full Name *</label>
        <input type="text" id="admChildName" required placeholder="e.g. Hamza Ali Jafri" />
      </div>
      <div class="admin-field">
        <label for="admChildGender">Gender</label>
        <select id="admChildGender"><option value="male">Boy (Male)</option><option value="female">Girl (Female)</option></select>
      </div>
      <div class="admin-field">
        <label for="admChildDob">Birth Date / Year (Optional)</label>
        <input type="text" id="admChildDob" placeholder="e.g. 13 Dec 2026" />
      </div>
    ` : `
      <div class="admin-field">
        <label for="admPhotoFile">Choose Photo (JPG, PNG, or WebP) *</label>
        <input type="file" id="admPhotoFile" accept="image/jpeg,image/png,image/webp" required />
      </div>
    `;

    wrap.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(titleMap[mode])}">
        <h3>${escapeHtml(titleMap[mode])}</h3>
        <form id="adminActionForm">
          <div class="admin-field">
            <label for="admMemberSearch">${mode === 'child' ? 'Select Parent *' : 'Select Family Member *'}</label>
            <input type="text" id="admMemberSearch" autocomplete="off" placeholder="Type name to search..." value="${escapeHtml(prePerson ? prePerson.name : '')}" />
            <input type="hidden" id="admMemberUid" value="${escapeHtml(prePerson ? prePerson.uid : '')}" />
            <div id="admMemberDrop" class="search-dropdown" hidden></div>
          </div>
          ${extraFields}
          <div id="admMsg" class="admin-msg"></div>
          <div class="admin-modal-btns">
            <button type="button" class="admin-act-btn" data-close-modal="1">Cancel</button>
            <button type="submit" class="tap-cta">Save &amp; Publish</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);

    const mInp = wrap.querySelector('#admMemberSearch');
    const mHid = wrap.querySelector('#admMemberUid');
    const mDrop = wrap.querySelector('#admMemberDrop');
    mInp.addEventListener('input', () => {
      const q = mInp.value.trim().toLowerCase();
      mHid.value = '';
      if (!q) { mDrop.hidden = true; return; }
      const hits = Object.values(state.model.individuals).filter(p =>
        p.name.toLowerCase().includes(q)
        || (p.ur && p.ur.includes(q))
        || (p.lineageId && p.lineageId.toLowerCase().includes(q))
      ).slice(0, 20);
      mDrop.innerHTML = hits.map(p => `
        <button type="button" class="search-item" data-pick-uid="${escapeHtml(p.uid)}" data-pick-name="${escapeHtml(p.name)}">
          <strong>${state.pakistanUids.has(p.uid) ? '🇵🇰 ' : ''}${escapeHtml(p.name)}</strong>${p.lineageId ? ` <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>` : ''}
          <div style="font-size:0.74rem;color:#6b4423;margin-top:2px;">${escapeHtml(getSearchSubtitle(p))}</div>
        </button>
      `).join('') || '<div class="search-item">No match</div>';
      mDrop.hidden = false;
    });
    mDrop.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-pick-uid]');
      if (!b) return;
      mHid.value = b.dataset.pickUid;
      mInp.value = b.dataset.pickName;
      mDrop.hidden = true;
    });

    wrap.querySelector('#adminActionForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = wrap.querySelector('#admMsg');
      const targetUid = mHid.value;
      if (!targetUid) {
        msg.className = 'admin-msg err';
        msg.textContent = 'Please select a person from the dropdown list.';
        return;
      }
      msg.className = 'admin-msg';
      msg.textContent = 'Saving...';
      try {
        if (mode === 'spouse') {
          await insertSpouse(state.adminSession, {
            member_uid: targetUid,
            spouse_name: wrap.querySelector('#admSpouseName').value,
            spouse_gender: wrap.querySelector('#admSpouseGender').value,
            spouse_parents: wrap.querySelector('#admSpouseParents').value,
            spouse_location: wrap.querySelector('#admSpouseLoc').value
          });
        } else if (mode === 'child') {
          const childNameVal = wrap.querySelector('#admChildName').value;
          await insertChild(state.adminSession, {
            parent_uid: targetUid,
            marriage_ref: state.activeMarriageId || null,
            child_name: childNameVal,
            child_urdu: autoUrduName(childNameVal),
            gender: wrap.querySelector('#admChildGender').value,
            birth_date: wrap.querySelector('#admChildDob').value
          });
        } else {
          const file = wrap.querySelector('#admPhotoFile').files[0];
          await uploadMemberPhoto(state.adminSession, targetUid, file);
        }
        const live = await fetchLiveAdditions();
        rebuildDerivedState(live);
        wrap.remove();
        jumpToPerson(targetUid, { pushUrl: false });
      } catch (err) {
        msg.className = 'admin-msg err';
        msg.textContent = err.message;
      }
    });
  }

  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close-modal]')) wrap.remove();
  });
}

async function init() {
  const [resp, shajraResp, additions] = await Promise.all([
    fetch(`${BASE_PATH}storybook-model.json`),
    fetch(`${BASE_PATH}shajra-preface.json`),
    fetchLiveAdditions().catch(() => ({ spouses: [], children: [], photos: [] }))
  ]);
  state.baseModelRaw = await resp.json();
  state.shajraPages = await shajraResp.json();
  state.adminSession = getSavedSession();

  rebuildDerivedState(additions);
  renderAdminBar();

  document.body.classList.add('hide-urdu');
  renderBookTabs();

  const urlPerson = new URLSearchParams(location.search).get('person');
  const initialUid = (typeof window !== 'undefined' && window.__INITIAL_PERSON_UID__) || urlPerson;
  if (initialUid && state.model.individuals[initialUid]) {
    jumpToPerson(initialUid, { pushUrl: false });
  } else {
    renderWelcome();
  }

  window.addEventListener('popstate', (ev) => {
    const stUid = ev.state?.uid;
    if (stUid && state.model.individuals[stUid]) {
      jumpToPerson(stUid, { pushUrl: false });
    } else {
      const m = location.pathname.match(/\/p\/([^/]+)\/?$/);
      if (m) {
        const hit = Object.values(state.model.individuals).find(x => x.slug === m[1]);
        if (hit) { jumpToPerson(hit.uid, { pushUrl: false }); return; }
      }
      openBook('WELCOME', { pushUrl: false });
    }
  });

  document.body.addEventListener('click', (e) => {
    const admAuthBtn = e.target.closest('#btnAdminAuth');
    if (admAuthBtn) {
      openAdminModal(state.adminSession ? 'photo' : 'login');
      return;
    }
    const admModalBtn = e.target.closest('[data-admin-modal]');
    if (admModalBtn) {
      openAdminModal(admModalBtn.dataset.adminModal);
      return;
    }
    const admLogoutBtn = e.target.closest('[data-admin-logout]');
    if (admLogoutBtn) {
      clearSession();
      state.adminSession = null;
      renderAdminBar();
      return;
    }
    const copyBtn = e.target.closest('[data-copy-slug]');
    if (copyBtn) {
      const url = new URL(`${BASE_PATH}p/${copyBtn.dataset.copySlug}/`, location.href).href;
      navigator.clipboard?.writeText(url).catch(() => {});
      copyBtn.textContent = '✓ Link Copied!';
      setTimeout(() => { copyBtn.textContent = '🔗 Copy Page Link'; }, 1800);
      return;
    }
    const shajraBtn = e.target.closest('[data-shajra-sec]');
    if (shajraBtn) {
      state.shajraSection = Number(shajraBtn.dataset.shajraSec) || 0;
      renderWelcome();
      return;
    }
    const bookBtn = e.target.closest('[data-open-book]');
    if (bookBtn) {
      openBook(bookBtn.dataset.openBook);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const marBtn = e.target.closest('[data-open-marriage]');
    if (marBtn) {
      state.activeMarriageId = marBtn.dataset.openMarriage;
      state.activeFocusUid = null;
      renderFamilyPage();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const jumpBtn = e.target.closest('[data-jump-person]');
    if (jumpBtn) {
      e.preventDefault();
      jumpToPerson(jumpBtn.dataset.jumpPerson);
    }
  });

  document.getElementById('btnToggleUrdu').addEventListener('click', (e) => {
    state.showUrdu = !state.showUrdu;
    document.body.classList.toggle('hide-urdu', !state.showUrdu);
    e.target.classList.toggle('on', state.showUrdu);
    e.target.setAttribute('aria-pressed', String(state.showUrdu));
    e.target.textContent = `Urdu Names: ${state.showUrdu ? 'ON' : 'OFF'}`;
  });

  // Search across all canonical + external individuals
  const sInp = document.getElementById('storySearch');
  const sDrop = document.getElementById('storySearchResults');
  sInp.addEventListener('input', () => {
    const q = sInp.value.trim().toLowerCase();
    if (!q) { sDrop.hidden = true; return; }
    const hits = Object.values(state.model.individuals).filter(p =>
      p.name.toLowerCase().includes(q)
      || (p.ur && p.ur.includes(q))
      || (p.lineageId && p.lineageId.toLowerCase().includes(q))
    ).slice(0, 20);

    sDrop.innerHTML = hits.map(p => `
      <button type="button" class="search-item" data-search-uid="${escapeHtml(p.uid)}">
        <strong>${state.pakistanUids.has(p.uid) ? '🇵🇰 ' : ''}${escapeHtml(p.name)}</strong>${p.lineageId ? ` <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>` : ''}
        <div style="font-size:0.74rem;color:#6b4423;margin-top:2px;">${escapeHtml(getSearchSubtitle(p))}</div>
      </button>
    `).join('') || `<div class="search-item">No matching person</div>`;
    sDrop.hidden = false;
  });

  sDrop.addEventListener('click', (e) => {
    const item = e.target.closest('[data-search-uid]');
    if (!item) return;
    sDrop.hidden = true;
    jumpToPerson(item.dataset.searchUid);
  });
}

function scheduleWhatsAppPopup() {
  if (typeof sessionStorage === 'undefined') return;
  if (sessionStorage.getItem('jafri_wa_popup_seen') === '1') return;
  setTimeout(() => {
    if (state.adminSession) return;
    if (document.querySelector('.admin-modal-backdrop')) return;
    if (sessionStorage.getItem('jafri_wa_popup_seen') === '1') return;
    sessionStorage.setItem('jafri_wa_popup_seen', '1');

    const msg = encodeURIComponent('Assalam-o-Alaikum, I would like to share a family photo / update for Shajra Khandan-e-Saadat.');
    const waUrl = `https://wa.me/918777786086?text=${msg}`;

    const wrap = document.createElement('div');
    wrap.className = 'admin-modal-backdrop';
    wrap.setAttribute('id', 'waPopupBackdrop');
    wrap.innerHTML = `
      <div class="wa-modal" role="dialog" aria-modal="true" aria-label="Share family photos on WhatsApp">
        <button type="button" class="wa-close-btn" data-close-wa="1" aria-label="Close">&times;</button>
        <div class="wa-logo-ring">
          <img src="${ASSET_ROOT}logo.png" alt="Shajra Khandan-e-Saadat Logo" />
        </div>
        <h3>Help Us Grow Our Family Tree!</h3>
        <p>Do you have your family photos or want to get anything updated? Please send us a message on WhatsApp.</p>
        <a href="${waUrl}" target="_blank" rel="noopener" class="wa-cta-btn" data-close-wa="1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.95-.31-1.63-.61-2.86-1.24-4.73-4.12-4.87-4.31-.14-.19-1.16-1.55-1.16-2.95s.73-2.09.99-2.38c.26-.28.57-.35.76-.35.19 0 .38 0 .54.01.17.01.4-.07.63.48.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.43.5-.14.14-.29.29-.12.57.17.28.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.29 1.42.28.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.28.38-.24.64-.14.26.1 1.67.79 1.95.93.28.14.47.21.54.33.07.12.07.69-.17 1.37z"/>
          </svg>
          <span>Send on WhatsApp</span>
        </a>
        <button type="button" class="wa-later-btn" data-close-wa="1">Maybe Later</button>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || e.target.closest('[data-close-wa]')) {
        wrap.remove();
      }
    });
  }, 30000);
}

init();
scheduleWhatsAppPopup();
