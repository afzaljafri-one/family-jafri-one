import {
  getSavedSession,
  clearSession,
  signInAdmin,
  displayAdminId,
  fetchLiveAdditions,
  insertSpouse,
  insertChild,
  uploadMemberPhoto,
  submitPublicRequest,
  fetchPendingRequests,
  approvePendingRequest,
  rejectPendingRequest
} from './admin.js?v=20261214a';
import { t, detectInitialLang, saveLang, autoHindiName } from './i18n.js?v=20261214a';

function gaEvent(name, params = {}) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    }
  } catch {}
}

function gaPageView(pagePath, pageTitle) {
  gaEvent('page_view', {
    page_path: pagePath,
    page_title: pageTitle,
    page_location: (typeof location !== 'undefined' ? location.href : '')
  });
}

const BASE_PATH = (typeof window !== 'undefined' && window.__BASE_PATH__) ? window.__BASE_PATH__ : './';
const ASSET_ROOT = (typeof location !== 'undefined' && (location.protocol === 'https:' || location.protocol === 'http:')) ? '/' : BASE_PATH;

const state = {
  model: null,
  baseModelRaw: null,
  adminSession: null,
  pendingCount: 0,
  lastUpdatedAt: null,
  shajraPages: [],
  shajraSection: 0,
  activeBook: 'WELCOME',
  activeMarriageId: null,
  activeFocusUid: null,
  lang: 'en',
  showUrdu: false,
  marriagesByPerson: new Map(),
  pakistanUids: new Set(),
  bookOrder: {}
};

const BOOKS = [
  { id: 'WELCOME', cls: 'tab-welcome', label: 'Home (Shajra Preface)', mobileLabel: 'Home', rootUid: null, desc: 'Shajra Khandan-e-Saadat' },
  { id: 'ORIGINS', cls: 'tab-origins', label: 'Hazrat Ibraheem (AS) to Syed Naimatullah', mobileLabel: 'Origins', rootUid: 'G_IBRAHEEM', desc: 'Generations -22–30' },
  { id: 'HASANID_BRANCHES', cls: 'tab-origins', label: 'Hasanid & Ahl al-Bayt', mobileLabel: 'Hasanid', rootUid: 'G1_ALI_COL', desc: 'Hasan, Abbas & Al-Hanafiyyah' },
  { id: 'SADIQ_BRANCHES', cls: 'tab-origins', label: "Ja'far al-Sadiq's Other Branches", mobileLabel: 'Sadiq Branches', rootUid: 'G5_HUB', desc: 'Uraydi, Ismaili, Bohra, Ishaq & Ridhawi' },
  { id: 'TRUNK_1', cls: 'tab-trunk1', topFlags: '🇮🇶 → 🇮🇳', label: 'Qazi Syed Ibraheem to Qazi Syed Hafeez Ali', mobileLabel: 'Ibraheem–Hafeez', rootUid: 'K_31', desc: 'Generations 31–35' },
  { id: 'TRUNK_2', cls: 'tab-trunk2', label: 'Qazi Syed Hafeez Ali to Qazi Syed Shair Ali', mobileLabel: 'Hafeez–Shair', rootUid: 'K_35', desc: 'Generations 35–38' },
  { id: 'A', cls: 'tab-a', label: 'Syed Sarfaraz Ali (A)', mobileLabel: 'Branch A', rootUid: 'K_39.1', desc: 'Branch A · 235 People' },
  { id: 'B', cls: 'tab-b', label: 'Syed Asad Ali (B)', mobileLabel: 'Branch B', rootUid: 'K_39.2', desc: 'Branch B · 189 People' },
  { id: 'C', cls: 'tab-c', label: 'Aleemun-nisa (C)', mobileLabel: 'Branch C', rootUid: 'K_39.3', desc: 'Branch C · 1 Person' }
];

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function displayPersonName(p) {
  if (!p) return '';
  if (state.lang === 'ur') return p.ur || autoUrduName(p.name) || p.name;
  if (state.lang === 'hi') return autoHindiName(p.name) || p.name;
  return p.name;
}

function firstDisplayWord(p) {
  const n = displayPersonName(p);
  return String(n || '').trim().split(/\s+/)[0] || '';
}

function applyLanguageChrome() {
  const lang = state.lang || 'en';
  document.documentElement.lang = lang;
  document.body.classList.remove('lang-en', 'lang-hi', 'lang-ur');
  document.body.classList.add(`lang-${lang}`);
  state.showUrdu = lang === 'ur';
  document.body.classList.toggle('hide-urdu', lang !== 'ur');

  const titleMain = document.querySelector('.book-title-main');
  const titleSub = document.querySelector('.book-title-sub');
  if (titleMain && titleSub) {
    titleMain.textContent = t(lang, 'siteTitleMain');
    titleSub.textContent = t(lang, 'siteTitleSub');
  } else {
    const titleEl = document.querySelector('.book-title');
    if (titleEl) titleEl.textContent = t(lang, 'siteTitle');
  }

  const sInp = document.getElementById('storySearch');
  if (sInp) {
    sInp.placeholder = t(lang, 'searchPlaceholder');
    sInp.setAttribute('aria-label', t(lang, 'searchAria'));
  }

  const footSpan = document.querySelector('.storybook-footer > span');
  if (footSpan) footSpan.textContent = t(lang, 'footerText');

  const admBtn = document.getElementById('btnAdminAuth');
  if (admBtn) admBtn.textContent = state.adminSession ? `🔐 Admin: ${displayAdminId(state.adminSession.email)}` : t(lang, 'adminLogin');

  renderLastUpdatedBadge();

  const waInline = document.querySelector('.wa-inline-txt');
  if (waInline) waInline.textContent = t(lang, 'waInlineShort');
  const waBtnD = document.querySelector('.wa-btn-desktop');
  if (waBtnD) waBtnD.textContent = t(lang, 'waBarBtn');
  const waBtnM = document.querySelector('.wa-btn-mobile');
  if (waBtnM) waBtnM.textContent = t(lang, 'waBarBtnMobile');

  document.querySelectorAll('[data-set-lang]').forEach(btn => {
    const active = btn.dataset.setLang === lang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function setLanguage(lang, persist = true) {
  const next = (lang === 'hi' || lang === 'ur') ? lang : 'en';
  state.lang = next;
  if (persist) {
    saveLang(next);
    gaEvent('language_change', { language: next });
  }
  applyLanguageChrome();
  renderBookTabs();
  if (state.activeBook === 'WELCOME') renderWelcome();
  else renderFamilyPage();
}

function formatNameWithLineage(p) {
  if (!p) return '';
  const flag = state.pakistanUids.has(p.uid) ? '<span class="pk-flag-inline" title="Shifted to Pakistan">🇵🇰</span>' : '';
  const disp = escapeHtml(displayPersonName(p));
  return p.lineageId
    ? `${flag}${disp} <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>`
    : `${flag}${disp}`;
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
  if (!p.isCanonical) return t(state.lang, 'fromOutside');
  if (p.originBranch === 'Branch A') return t(state.lang, 'fromBranchA');
  if (p.originBranch === 'Branch B') return t(state.lang, 'fromBranchB');
  if (p.originBranch === 'Branch C') return t(state.lang, 'fromBranchC');
  if (p.originBranch === 'Central Trunk') return t(state.lang, 'fromTrunk');
  return t(state.lang, 'fromOrigins');
}

function renderParentsHtml(p) {
  if (!p.isCanonical) return escapeHtml(p.parentsText || '');
  const prefix = escapeHtml(t(state.lang, 'childOf'));
  const mkLink = (par) => `<a href="#${escapeHtml(par.uid)}" class="parent-jump-link" data-jump-person="${escapeHtml(par.uid)}">${escapeHtml(displayPersonName(par))}</a>`;
  const f = p.fatherUid ? state.model.individuals[p.fatherUid] : null;
  const m = p.motherUid ? state.model.individuals[p.motherUid] : null;
  if (f && m) return `${prefix} ${mkLink(f)} &amp; ${m.isCanonical ? mkLink(m) : escapeHtml(displayPersonName(m))}`;
  if (f) return `${prefix} ${f.isCanonical ? mkLink(f) : escapeHtml(displayPersonName(f))}`;
  if (m) return `${prefix} ${m.isCanonical ? mkLink(m) : escapeHtml(displayPersonName(m))}`;
  if (p.canonicalParentUid && state.model.individuals[p.canonicalParentUid]) {
    const cp = state.model.individuals[p.canonicalParentUid];
    return `${prefix} ${cp.isCanonical ? mkLink(cp) : escapeHtml(displayPersonName(cp))}`;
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
  },
  G2_HASAN: {
    badge: '📜 Hasanid (Banū al-Ḥasan)',
    title: '📜 Hasanid Lineage (Arabic: Ḥasanī / Banū al-Ḥasan)',
    text: 'The term Hasanid (Arabic: Ḥasanī or Banū al-Ḥasan) refers to the descendants of Hasan ibn Ali, who was the eldest son of Ali ibn Abi Talib and Fatimah, and the grandson of the Islamic prophet Muhammad.'
  }
};

function renderPakistanBadge(p) {
  if (!p || !state.pakistanUids.has(p.uid)) return '';
  return `<div class="pakistan-pill">🇵🇰 ${escapeHtml(t(state.lang, 'shiftedPakistan'))}</div>`;
}

function renderHistoryBadge(p) {
  const hn = p ? HISTORICAL_NOTES[p.uid] : null;
  if (!hn) return '';
  return `<div class="history-title-pill">${escapeHtml(hn.badge)}</div>`;
}

function isOurJafriTrunk(p) {
  if (!p || !p.isCanonical) return false;
  if (p.generation > 38) return false;
  if (['N_361', 'N_360', 'N_359'].includes(p.uid)) return false;
  if (['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'K_31', 'K_32', 'K_38'].includes(p.uid)) return true;
  if (p.generation < 1) return false;
  const n = p.notes || '';
  if (n.includes('[Beta Research') || n.includes('[Beta Reference')) return false;
  return true;
}

function renderOurJafriBadge(p) {
  if (!isOurJafriTrunk(p)) return '';
  const txt = p.uid === 'G6'
    ? '★ CONNECTS TO OUR JAFRI FAMILY TREE (466 MEMBERS)'
    : '★ OUR DIRECT JAFRI FAMILY LINE';
  return `<div class="our-jafri-badge">${txt}</div>`;
}

function getBetaSourceLabel(p) {
  if (!p) return '';
  const notes = p.notes || '';
  const ver = p.verificationStatus || '';
  const isBeta = notes.includes('[Beta') || ver.startsWith('Grade ') || ver.startsWith('Verified (');
  if (!isBeta) return '';
  const srcMatch = notes.match(/Source:\s*([^\n]+?)(?:\.\s|$)/i);
  if (srcMatch && srcMatch[1]) {
    const cleaned = srcMatch[1].replace(/https?:\/\/en\.wikipedia\.org\/wiki\/([^\s]+)/i, 'Wikipedia ($1)').replace(/_/g, ' ').trim();
    return `Source: ${cleaned}`;
  }
  return ver ? `Source: ${ver.replace(/^Verified\s*\((.+)\)$/i, '$1')}` : '';
}

function renderBetaSourceLine(p) {
  const lbl = getBetaSourceLabel(p);
  if (!lbl) return '';
  return `<div style="font-size:0.71rem;line-height:1.3;color:#64748b;margin:2px 0 3px;font-weight:500;">📚 ${escapeHtml(lbl)}</div>`;
}

function renderPersonTile(p, roleLabel) {
  const cls = p.originBranch === 'Branch A' ? 'branch-a' : (p.originBranch === 'Branch B' ? 'branch-b' : '');
  const ourCls = isOurJafriTrunk(p) ? 'our-jafri-line' : '';
  const parentsHtml = renderParentsHtml(p);
  const ext = getExternalDetails(p);
  const showSecondaryUrdu = state.lang !== 'ur' && p.ur;
  return `
    <article class="character-card ${cls} ${ourCls}">
      ${renderOurJafriBadge(p)}
      <div>${getCharacterSvg(p)}</div>
      <div class="role-label">${escapeHtml(roleLabel)}</div>
      <h3 class="char-name">${formatNameWithLineage(p)}</h3>
      ${renderBetaSourceLine(p)}
      ${showSecondaryUrdu ? `<div class="char-urdu urdu urdu-block" lang="ur">${escapeHtml(p.ur)}</div>` : ''}
      <div class="branch-pill">${escapeHtml(getFriendlyOriginTag(p))}</div>
      ${renderHistoryBadge(p)}
      ${renderPakistanBadge(p)}
      ${parentsHtml ? `<div class="char-parents">${parentsHtml}</div>` : ''}
      ${ext.location ? `<div class="char-parents"><strong>${escapeHtml(t(state.lang, 'location'))}</strong> ${escapeHtml(ext.location)}</div>` : ''}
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
  const L = state.lang;
  document.getElementById('storyProgress').textContent = t(L, 'homeProgress');
  const pText = (n) => (state.shajraPages.find(x => x.page === n)?.text || '');
  const secLabels = t(L, 'secLabels');
  const sections = [
    {
      label: secLabels[0],
      html: formatShajraParagraphs([pText(2), pText(3), pText(4).split('This part of our shajra')[0]].join('\n\n'))
    },
    {
      label: secLabels[1],
      html: formatShajraParagraphs(['This part of our shajra' + (pText(4).split('This part of our shajra')[1] || ''), pText(5)].join('\n\n'))
    },
    {
      label: secLabels[2],
      html: formatShajraParagraphs([pText(6), pText(7)].join('\n\n'))
    },
    {
      label: secLabels[3],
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
  const tabDict = t(L, 'tabs');

  document.getElementById('storybookPage').innerHTML = `
    <div class="mobile-home-hero" aria-label="Quick Branch Shortcuts">
      <div class="mobile-home-hero-title">Find Yourself in the Family Tree</div>
      <div class="mobile-home-hero-sub">733 Members · Tap a branch or search above</div>
      <div class="mobile-branch-grid">
        <button type="button" class="mobile-branch-tile" data-mobile-book="ORIGINS">
          <span>📜 Origins</span>
          <span>Hazrat Ali → Ibraheem</span>
        </button>
        <button type="button" class="mobile-branch-tile" data-mobile-book="BRANCH_A">
          <span>🔴 Branch A</span>
          <span>Syed Sarfaraz Ali</span>
        </button>
        <button type="button" class="mobile-branch-tile" data-mobile-book="BRANCH_B">
          <span>🟢 Branch B</span>
          <span>Syed Asad Ali</span>
        </button>
        <button type="button" class="mobile-branch-tile" data-mobile-book="BRANCH_C">
          <span>🟠 Branch C</span>
          <span>Aleemun-nisa</span>
        </button>
      </div>
      <a href="${escapeHtml(BASE_PATH)}flowchart/" class="mobile-flow-tile">
        <span>🌳 Open Interactive Flowchart (733)</span>
        <span>→</span>
      </a>
    </div>
    <div class="illuminated-book-shell">
      <div class="illuminated-spread">
        <section class="book-leaf left-leaf">
          ${renderCornerFiligree('tl')}
          ${renderCornerFiligree('bl')}
          <div class="book-inner-frame">
            <h2 class="chapter-title" style="font-size:1.75rem;text-align:center;margin-bottom:4px;">${escapeHtml(t(L, 'prefaceTitle'))}</h2>
            <div class="story-sub" style="text-align:center;font-style:italic;">${escapeHtml(t(L, 'prefaceSub'))}</div>
            <div class="shajra-author-pill">${escapeHtml(t(L, 'compiledBy'))}</div>

            <div class="shajra-tabs" role="tablist" aria-label="Shajra Preface Sections">
              ${sections.map((s, idx) => `
                <button type="button" id="shajraTab-${idx}" role="tab" aria-selected="${idx === secIdx ? 'true' : 'false'}" aria-controls="shajraPanel" class="shajra-tab ${idx === secIdx ? 'active' : ''}" data-shajra-sec="${idx}">
                  ${escapeHtml(s.label)}
                </button>
              `).join('')}
            </div>

            <div id="shajraPanel" class="shajra-scroll-body" role="tabpanel" aria-labelledby="shajraTab-${secIdx}"${L === 'ur' && secIdx < 3 ? ' dir="ltr"' : ''}>
              ${sections[secIdx].html}
            </div>

            <div style="margin-top:12px;">
              <button type="button" class="tap-cta" data-shajra-sec="${nextSecIdx}">
                ${escapeHtml(secIdx < sections.length - 1 ? t(L, 'readNextSec') : t(L, 'backSec1'))}
              </button>
            </div>
          </div>
        </section>

        <section class="book-leaf right-leaf">
          ${renderCornerFiligree('tr')}
          ${renderCornerFiligree('br')}
          <div class="book-inner-frame">
            <div class="shajra-photo-frame">
              <img src="${ASSET_ROOT}shajra-p5-0.webp" width="822" height="430" loading="eager" fetchpriority="high" style="width:100%;height:auto;aspect-ratio:822/430;" alt="Syed Rafiq Ali & Syed Zahoor Ali — Historical Photograph from Shajra Document" />
              <div class="shajra-photo-caption">${escapeHtml(t(L, 'photoCaption'))}</div>
            </div>

            <div class="home-tree-gateway">
              <h3 class="chapter-title" style="font-size:1.35rem;text-align:center;margin:0;">${escapeHtml(t(L, 'enterTree'))}</h3>
              <div class="home-branch-row">
                <button type="button" class="journey-dot tab-origins" data-open-book="ORIGINS">${escapeHtml(tabDict.ORIGINS.label)}</button>
                <button type="button" class="journey-dot tab-trunk1" data-open-book="TRUNK_1"><span class="tab-top-flags">🇮🇶 → 🇮🇳</span><span>${escapeHtml(tabDict.TRUNK_1.label)}</span></button>
                <button type="button" class="journey-dot tab-trunk2" data-open-book="TRUNK_2">${escapeHtml(tabDict.TRUNK_2.label)}</button>
                <button type="button" class="journey-dot tab-a" data-open-book="A">${escapeHtml(tabDict.A.label)}</button>
                <button type="button" class="journey-dot tab-b" data-open-book="B">${escapeHtml(tabDict.B.label)}</button>
                <button type="button" class="journey-dot tab-c" data-open-book="C">${escapeHtml(tabDict.C.label)}</button>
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
  const L = state.lang;
  const a1 = getDirectParent(person);
  const a2 = getDirectParent(a1);
  const a3 = getDirectParent(a2);
  const isF = (x) => x && (x.gender === 'F' || x.gender === 'female');
  const isM = (x) => x && (x.gender === 'M' || x.gender === 'male');
  const items = [
    a1 ? { person: a1, cls: 'gen1', label: isF(a1) ? t(L, 'mother') : (isM(a1) ? t(L, 'father') : t(L, 'parentLabel')) } : null,
    a2 ? { person: a2, cls: 'gen2', label: isF(a2) ? t(L, 'grandmother') : (isM(a2) ? t(L, 'grandfather') : t(L, 'grandparentLabel')) } : null,
    a3 ? { person: a3, cls: 'gen3', label: t(L, 'greatGrandparent') } : null
  ].filter(Boolean);

  if (!items.length) return '';
  return `
    <div class="ancestors-bar" aria-label="Previous 3 Generations">
      ${items.map(it => `
        <button type="button" class="anc-pill ${it.cls}" data-jump-person="${escapeHtml(it.person.uid)}">
          <span class="anc-rel">${escapeHtml(it.label)} ·</span>
          <span class="anc-name">${escapeHtml(displayPersonName(it.person))}</span>
        </button>
      `).join('')}
    </div>
  `;
}

function renderShareLinkButton(person) {
  if (!person || !person.slug) return '';
  return `<button type="button" class="share-link-btn" data-copy-slug="${escapeHtml(person.slug)}">🔗 ${escapeHtml(t(state.lang, 'copyLink'))}</button>`;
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
    ? t(state.lang, 'familyCount')(idx + 1, bookList.length)
    : `${p1.originBranch}`;

  const L = state.lang;
  const n1 = displayPersonName(p1);
  const n2 = p2 ? displayPersonName(p2) : '';
  const andWord = L === 'ur' ? 'اور' : (L === 'hi' ? 'और' : 'and');
  const bothInTreeWithLineage = Boolean(p1 && p2 && p1.isCanonical && p2.isCanonical && p1.lineageId && p2.lineageId);
  const bothCanonical = Boolean(p1 && p2 && p1.isCanonical && p2.isCanonical);
  let badgeText = t(L, 'family');
  let storyLead = '';
  if (bothInTreeWithLineage && m.marriageType === 'cross-branch') {
    badgeText = t(L, 'marriedSameFamily');
    storyLead = `${t(L, 'meetPrefix')} ${n1} ${andWord} ${n2}. ${t(L, 'bothInTree')}`;
  } else if (bothInTreeWithLineage && m.marriageType === 'same-bloodline') {
    badgeText = t(L, 'marriedSameFamily');
    storyLead = `${t(L, 'meetPrefix')} ${n1} ${andWord} ${n2}. ${t(L, 'bothInTreeSimple')}`;
  } else if (bothCanonical) {
    badgeText = t(L, 'marriedSameFamily');
    storyLead = `${t(L, 'meetPrefix')} ${n1} ${andWord} ${n2}. ${t(L, 'bothInTreeSimple')}`;
  } else if (p2) {
    badgeText = allMarriagesForP1.length > 1
      ? `${t(L, 'marriageWord')} ${m.marriageOrder} ${t(L, 'ofWord')} ${allMarriagesForP1.length} · ${t(L, 'marriedOutsideFamily')}`
      : t(L, 'marriedOutsideFamily');
    const ext = getExternalDetails(p2);
    const detailBits = [ext.parents, ext.location ? `${ext.location}` : ''].filter(Boolean).join(' · ');
    storyLead = `${t(L, 'meetPrefix')} ${n1} ${andWord} ${n2}. ${n2}${detailBits ? ` (${detailBits})` : ''} ${t(L, 'notInTree')}`;
  } else {
    badgeText = t(L, 'parentAndChildren');
    storyLead = `${t(L, 'meetPrefix')} ${n1}.`;
  }

  const isOurDirectAfterSadiq = isOurJafriTrunk(p1);
  const ourDirectBanner = isOurDirectAfterSadiq ? `
    <div style="background:linear-gradient(90deg,#065f46,#047857);color:#fef08a;padding:8px 12px;border-radius:10px;font-size:12.5px;font-weight:800;text-align:center;margin-bottom:12px;border:1.5px solid #c89b3c;box-shadow:0 3px 10px rgba(4,120,87,0.18);">
      ★ ${p1.uid === 'G6' ? 'DIRECT CONNECTION TO OUR JAFRI FAMILY TREE (Via Imam Moosa Kaazim → 466 Members)' : (p1.generation <= 5 ? 'OUR DIRECT JAFRI FAMILY LINEAGE (Hazrat Ali → Imam Jafar Sadiq → Imam Moosa Kaazim)' : 'OUR DIRECT JAFRI FAMILY LINEAGE (From Imam Jafar Sadiq → Imam Moosa Kaazim)')}
    </div>
  ` : '';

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

  const roleOf = (p) => p.gender === 'F' ? t(L, 'motherWife') : (p.gender === 'M' ? t(L, 'fatherHusband') : t(L, 'parentSpouse'));
  const missingSpouseRole = p1.gender === 'M' ? t(L, 'motherWife') : (p1.gender === 'F' ? t(L, 'fatherHusband') : t(L, 'spouse'));
  const missingSpouseCard = `
    <article class="character-card unrecorded-spouse">
      <div style="font-size:2rem;line-height:1;margin:8px 0 6px;color:#8b5a1e;" aria-hidden="true">📜</div>
      <div class="role-label">${escapeHtml(missingSpouseRole)}</div>
      <h3 class="char-name" style="font-size:1rem;color:#6b4423;">${escapeHtml(t(L, 'notRecorded'))}</h3>
      <div class="char-parents">${escapeHtml(t(L, 'notRecordedDesc'))}</div>
    </article>
  `;
  const coupleStageHtml = p2 ? `
    <div class="couple-stage">
      ${renderPersonTile(p1, roleOf(p1))}
      <div class="marriage-heart">
        <div class="heart-medallion" aria-hidden="true">♥</div>
        <div class="married-caption">${escapeHtml(t(L, 'married'))}</div>
      </div>
      ${renderPersonTile(p2, roleOf(p2))}
    </div>
  ` : `
    <div class="couple-stage">
      ${renderPersonTile(p1, roleOf(p1))}
      <div class="marriage-heart">
        <div class="heart-medallion" aria-hidden="true">♥</div>
        <div class="married-caption">${escapeHtml(t(L, 'family'))}</div>
      </div>
      ${missingSpouseCard}
    </div>
  `;

  const renderChildRow = (k) => {
    const kMarriages = state.marriagesByPerson.get(k.uid) || [];
    const kFirst = kMarriages.length ? state.model.marriages[kMarriages[0]] : null;
    const kSpouse = kFirst && kFirst.partner2Uid
      ? state.model.individuals[kFirst.partner1Uid === k.uid ? kFirst.partner2Uid : kFirst.partner1Uid]
      : null;
    const totalKChildren = kMarriages.reduce((sum, mid) => sum + state.model.marriages[mid].childrenUids.length, 0);
    const kFirstWord = firstDisplayWord(k);
    return `
      <article class="child-row-card ${isOurJafriTrunk(k) ? 'our-jafri-line' : ''}" data-jump-person="${escapeHtml(k.uid)}">
        <div class="child-avatar">${getCharacterSvg(k)}</div>
        <div class="child-info">
          ${renderOurJafriBadge(k)}
          <h4 class="char-name">${formatNameWithLineage(k)}</h4>
          ${renderBetaSourceLine(k)}
          ${state.lang !== 'ur' && k.ur ? `<div class="char-urdu urdu urdu-block" style="font-size:1.05rem;margin-bottom:2px;" lang="ur">${escapeHtml(k.ur)}</div>` : ''}
          ${renderHistoryBadge(k)}
          ${renderPakistanBadge(k)}
          ${kSpouse ? `<div style="font-size:0.78rem;color:#6b4423;margin-top:2px;">${escapeHtml(kSpouse.isCanonical ? t(L, 'marriedInSameShort') : t(L, 'marriedOutShort'))}: ${escapeHtml(displayPersonName(kSpouse))}${kSpouse.lineageId ? ` · ${escapeHtml(kSpouse.lineageId)}` : ''}${!kSpouse.isCanonical && kSpouse.parentsText ? ` (${escapeHtml(kSpouse.parentsText)})` : ''}</div>` : ''}
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:5px;">
            <button type="button" class="tap-cta" data-jump-person="${escapeHtml(k.uid)}">
              ${escapeHtml(kMarriages.length ? t(L, 'meetFamilyBtn')(kFirstWord) : t(L, 'viewBtn')(kFirstWord))}
            </button>
            ${totalKChildren > 0 ? `<span class="branch-pill" style="margin-top:0;">${totalKChildren} ${escapeHtml(totalKChildren === 1 ? t(L, 'childSingular') : t(L, 'childPlural'))}</span>` : ''}
          </div>
        </div>
      </article>
    `;
  };

  const otherMarriageSections = allMarriagesForP1
    .filter(mid => mid !== m.marriageId)
    .map(mid => {
      const om = state.model.marriages[mid];
      if (!om) return '';
      const okids = (om.childrenUids || []).map(uid => state.model.individuals[uid]).filter(Boolean);
      if (!okids.length) return '';
      const osp = om.partner2Uid ? state.model.individuals[om.partner2Uid] : null;
      const heading = osp
        ? `Children with ${osp.name.replace(/\s*\[Beta[^\]]*\]/g, '')} (${okids.length})`
        : `Other Documented Children (${okids.length})`;
      return `
        <h4 class="chapter-title" style="font-size:1.05rem;text-align:center;margin:18px 0 8px;color:#4a2511;">
          ${escapeHtml(heading)}
        </h4>
        <div class="children-stack">
          ${okids.map(renderChildRow).join('')}
        </div>
      `;
    }).join('');

  const childrenHtml = (kids.length || otherMarriageSections) ? `
    ${kids.length ? `
      <h3 class="chapter-title" style="font-size:1.35rem;text-align:center;margin:4px 0 8px;">
        ${escapeHtml(kids.length === 1 ? t(L, 'theirChild') : t(L, 'theirChildren')(kids.length))}
      </h3>
      <div class="children-stack">
        ${kids.map(renderChildRow).join('')}
      </div>
    ` : ''}
    ${otherMarriageSections}
  ` : `<p class="story-sub" style="text-align:center;margin:16px 0;">${escapeHtml(t(L, 'noChildrenRecorded'))}</p>`;

  const chronicleNote = HISTORICAL_NOTES[p1.uid] || (p2 && HISTORICAL_NOTES[p2.uid]) || null;
  const chronicleHtml = chronicleNote ? `
    <div class="historical-chronicle-box">
      <div class="historical-chronicle-title">${escapeHtml(chronicleNote.title)}</div>
      <div class="historical-chronicle-body">${escapeHtml(chronicleNote.text)}</div>
    </div>
  ` : '';

  const betaSources = [];
  if (p1.notes && p1.notes.includes('[Beta')) {
    const cleanP1Note = p1.notes.replace(/\[Beta[^\]]*\]:?\s*/gi, '').trim();
    betaSources.push(`<strong>${escapeHtml(p1.name)}:</strong> ${p1.verificationStatus ? `<em>${escapeHtml(p1.verificationStatus)}</em> — ` : ''}${escapeHtml(cleanP1Note)}`);
  }
  if (p2 && p2.notes && p2.notes.includes('[Beta')) {
    const cleanP2Note = p2.notes.replace(/\[Beta[^\]]*\]:?\s*/gi, '').trim();
    betaSources.push(`<strong>${escapeHtml(p2.name)}:</strong> ${p2.verificationStatus ? `<em>${escapeHtml(p2.verificationStatus)}</em> — ` : ''}${escapeHtml(cleanP2Note)}`);
  }
  const betaSourceHtml = betaSources.length ? `
    <div class="historical-chronicle-box" style="margin-top:12px;border-color:#d97706;background:#fffbeb;">
      <div class="historical-chronicle-title" style="color:#92400e;">📚 Historical Sources &amp; Research Notes</div>
      <div class="historical-chronicle-body" style="display:grid;gap:6px;">${betaSources.map(s => `<div>${s}</div>`).join('')}</div>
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
              <h2 class="chapter-title" style="font-size:1.55rem;">${escapeHtml(t(L, 'meetPrefix'))} ${escapeHtml(n1)}${p2 ? ` &amp; ${escapeHtml(n2)}` : ''}</h2>
              <p class="story-lead" style="font-size:0.96rem;">${escapeHtml(storyLead)}</p>
            </div>

            ${multiMarriageSwitcher}
            ${ourDirectBanner}
            ${unverifiedWarn}
            ${coupleStageHtml}
            ${renderShareLinkButton(p1)}
            ${chronicleHtml}
            ${betaSourceHtml}
          </div>
        </section>

        <section class="book-leaf right-leaf">
          ${renderCornerFiligree('tr')}
          ${renderCornerFiligree('br')}
          <div class="book-inner-frame">
            <div class="chapter-eyebrow">${escapeHtml(t(L, 'nextGen'))}</div>
            ${childrenHtml}
          </div>
        </section>
      </div>
    </div>
  `;
}

function attachModalA11y(wrap, onClose) {
  const prevFocus = document.activeElement;
  const focusables = () => Array.from(wrap.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!wrap.contains(document.activeElement) || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    if (typeof onClose === 'function') onClose();
    else wrap.remove();
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
  };
  document.addEventListener('keydown', onKeyDown);
  const firstItem = focusables()[0];
  if (firstItem) firstItem.focus();
  return close;
}

function openChaptersDrawer() {
  if (document.getElementById('chaptersDrawerBackdrop')) return;
  const tabDict = t(state.lang, 'tabs');
  const getLbl = (id) => {
    const b = BOOKS.find(x => x.id === id);
    const td = tabDict[id] || { label: b?.label || id };
    return `${b?.topFlags ? b.topFlags.replace(/\s+/g, '') + ' ' : ''}${td.label}`;
  };
  const groups = [
    { title: 'Main Family Tree', ids: ['WELCOME', 'ORIGINS', 'TRUNK_1', 'TRUNK_2'] },
    { title: 'Branches', ids: ['A', 'B', 'C'] },
    { title: 'Broad Research', ids: ['HASANID_BRANCHES', 'SADIQ_BRANCHES'] },
  ];
  const dotFor = (id) => id === 'A' ? '🔴 ' : (id === 'B' ? '🟢 ' : (id === 'C' ? '🟠 ' : (id.includes('BRANCHES') ? '🧪 ' : (id === 'WELCOME' ? '🏠 ' : ''))));
  const wrap = document.createElement('div');
  wrap.id = 'chaptersDrawerBackdrop';
  wrap.className = 'toc-drawer-backdrop';
  wrap.innerHTML = `
    <aside class="toc-drawer" role="dialog" aria-modal="true" aria-label="Shajra Chapters">
      <div class="toc-drawer-head">
        <span>📖 Shajra Chapters</span>
        <button type="button" class="toc-drawer-close" aria-label="Close">✕</button>
      </div>
      ${groups.map(g => `
        <div class="toc-drawer-group">${escapeHtml(g.title)}</div>
        ${g.ids.map(id => `
          <button type="button" class="toc-drawer-item ${state.activeBook === id ? 'active' : ''}" data-drawer-book="${id}">
            ${dotFor(id)}${escapeHtml(getLbl(id))}
          </button>
        `).join('')}
      `).join('')}
      <a href="${escapeHtml(ASSET_ROOT)}flowchart/" class="toc-drawer-item flow">🌳 Flowchart (All 733)</a>
      <a href="${escapeHtml(ASSET_ROOT)}directory/" class="toc-drawer-item flow">📖 A–Z Directory</a>
    </aside>
  `;
  document.body.appendChild(wrap);
  const close = attachModalA11y(wrap);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('.toc-drawer-close')) { close(); return; }
    const btn = e.target.closest('[data-drawer-book]');
    if (btn) {
      const bid = btn.getAttribute('data-drawer-book');
      close();
      openBook(bid);
    }
  });
}

let hasPlayedMenuHint = false;

function renderBookTabs() {
  const tabDict = t(state.lang, 'tabs');
  const activeB = BOOKS.find(b => b.id === state.activeBook) || BOOKS[0];
  const td = tabDict[activeB.id] || { label: activeB.label, mobile: activeB.mobileLabel || activeB.label };
  const flags = activeB.topFlags ? `${activeB.topFlags.replace(/\s+/g, '')} ` : '';
  const showHintNow = !hasPlayedMenuHint;
  hasPlayedMenuHint = true;

  let isFirstVisitTooltip = false;
  if (showHintNow) {
    try {
      isFirstVisitTooltip = !sessionStorage.getItem('jafriMenuHintShown');
      sessionStorage.setItem('jafriMenuHintShown', '1');
    } catch {
      isFirstVisitTooltip = true;
    }
  }

  const homeLbl = state.lang === 'ur' ? 'ہوم' : (state.lang === 'hi' ? 'होम' : 'Home');
  document.getElementById('bookTabs').innerHTML = `
    <div class="toc-strip-bar">
      <div class="toc-strip-left">
        <button type="button" id="tocHomeBtn" class="toc-home-btn${state.activeBook === 'WELCOME' ? ' is-home' : ''}" aria-label="Go to Home (Shajra Preface)">
          <span aria-hidden="true">🏠</span>
          <span>${homeLbl}</span>
        </button>
        <div class="toc-menu-wrap">
          <button type="button" id="toggleChaptersBtn" class="toc-toggle-btn${showHintNow ? ' toc-toggle-pulse' : ''}" aria-label="Open Menu for Chapters and Branches">
            <span aria-hidden="true">☰</span>
            <span>Menu</span>
            <span class="toc-menu-badge" aria-hidden="true"></span>
          </button>
          ${isFirstVisitTooltip ? '<div id="tocMenuTooltip" class="toc-menu-tooltip" role="status">Tap for Chapters &amp; Branches</div>' : ''}
        </div>
        <span class="toc-current-crumb">
          <span class="tab-label-desktop">${escapeHtml(flags + td.label)}</span>
          <span class="tab-label-mobile">${escapeHtml(flags + (td.mobile || td.label))}</span>
        </span>
      </div>
      <a href="${escapeHtml(ASSET_ROOT)}flowchart/" class="toc-flow-btn">
        <span class="tab-label-desktop">🌳 Flowchart (All 733)</span>
        <span class="tab-label-mobile">🌳 733</span>
      </a>
    </div>
  `;
  const homeBtn = document.getElementById('tocHomeBtn');
  if (homeBtn) {
    homeBtn.addEventListener('click', () => {
      openBook('WELCOME');
    });
  }
  ensureMobileBottomNav();
  const brandArea = document.querySelector('.brand-area');
  if (brandArea && !brandArea.dataset.homeWired) {
    brandArea.dataset.homeWired = '1';
    brandArea.setAttribute('role', 'button');
    brandArea.setAttribute('tabindex', '0');
    brandArea.setAttribute('title', 'Go to Home');
    brandArea.addEventListener('click', () => openBook('WELCOME'));
    brandArea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook('WELCOME'); }
    });
  }
  if (!document.body.dataset.shajraTabKeyWired) {
    document.body.dataset.shajraTabKeyWired = '1';
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.matches?.('.shajra-tab[role="tab"]')) {
        const tabs = Array.from(document.querySelectorAll('.shajra-tab[role="tab"]'));
        const cur = tabs.indexOf(e.target);
        if (cur >= 0 && tabs.length) {
          e.preventDefault();
          const next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          const sec = Number(tabs[next].getAttribute('data-shajra-sec'));
          if (!Number.isNaN(sec)) {
            state.shajraSec = sec;
            renderFamilyPage();
            document.getElementById(`shajraTab-${sec}`)?.focus();
          }
        }
      }
    });
  }
  const tog = document.getElementById('toggleChaptersBtn');
  const tip = document.getElementById('tocMenuTooltip');
  const dismissTooltip = () => {
    if (!tip || !tip.parentNode) return;
    tip.classList.add('is-hiding');
    setTimeout(() => { if (tip.parentNode) tip.remove(); }, 380);
  };
  if (tip) {
    setTimeout(dismissTooltip, 3800);
  }
  if (tog) {
    tog.addEventListener('click', () => {
      dismissTooltip();
      openChaptersDrawer();
    });
  }
}

function openBook(bookId, opts = { pushUrl: true }) {
  state.activeBook = bookId;
  renderBookTabs();
  if (bookId === 'WELCOME') {
    state.activeMarriageId = null;
    state.activeFocusUid = null;
    if (opts.pushUrl && typeof history !== 'undefined') {
      const homeUrl = new URL(ASSET_ROOT, location.href).pathname;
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
    const targetPath = new URL(`${ASSET_ROOT}p/${p.slug}/`, location.href).pathname;
    if (location.pathname !== targetPath) {
      history.pushState({ uid: p.uid }, '', targetPath);
      gaPageView(targetPath, `${p.name}${p.lineageId ? ` · ${p.lineageId}` : ''} — Shajra Khandan-e-Saadat`);
    }
    document.title = `${p.name}${p.lineageId ? ` · ${p.lineageId}` : ''} — Shajra Khandan-e-Saadat`;
  }
  renderFamilyPage();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function buildBookOrders() {
  const roots = { ORIGINS: 'G_IBRAHEEM', HASANID_BRANCHES: 'G1_ALI_COL', SADIQ_BRANCHES: 'G5_HUB', TRUNK_1: 'K_31', TRUNK_2: 'K_35', A: 'K_39.1', B: 'K_39.2', C: 'K_39.3' };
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

  // Merge approved name overrides (latest per member)
  for (const row of (additions.nameOverrides || [])) {
    const ind = state.model.individuals[row.member_uid];
    if (ind && row.new_name) {
      ind.name = row.new_name;
      ind.ur = row.new_urdu || autoUrduName(row.new_name);
    }
  }

  state.lastUpdatedAt = additions.lastUpdatedAt || null;
  renderLastUpdatedBadge();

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

function renderLastUpdatedBadge() {
  const el = document.getElementById('lastUpdatedBadge');
  if (!el) return;
  const dt = state.lastUpdatedAt ? new Date(state.lastUpdatedAt) : new Date('2026-12-14T19:15:00+05:30');
  const formatted = dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
  el.textContent = `🕒 ${t(state.lang, 'lastUpdatedPrefix')} ${formatted}`;
}

async function refreshPendingCount() {
  if (!state.adminSession) { state.pendingCount = 0; return; }
  try {
    const rows = await fetchPendingRequests(state.adminSession);
    state.pendingCount = rows.length;
    renderAdminBar();
  } catch {}
}

function renderAdminBar() {
  const root = document.getElementById('adminRoot');
  const authBtn = document.getElementById('btnAdminAuth');
  if (!root) return;
  if (!state.adminSession) {
    root.innerHTML = '';
    if (authBtn) authBtn.textContent = t(state.lang, 'adminLogin');
    return;
  }
  const shortId = displayAdminId(state.adminSession.email);
  if (authBtn) authBtn.textContent = `🔐 Admin: ${shortId}`;
  const pendCls = state.pendingCount > 0 ? 'admin-act-btn pending-alert' : 'admin-act-btn';
  root.innerHTML = `
    <div class="admin-bar">
      <div style="font-size:0.8rem;font-weight:700;">
        🔐 Admin Mode (${escapeHtml(shortId)}) · <span style="color:#f7e3ab;">Additions &amp; Photos Only</span>
      </div>
      <div class="admin-bar-actions">
        <button type="button" class="${pendCls}" data-open-queue="1">📥 Pending (${state.pendingCount})</button>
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
        refreshPendingCount();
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

  const closeAdmin = attachModalA11y(wrap);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close-modal]')) closeAdmin();
  });
}

async function init() {
  const additionsPromise = fetchLiveAdditions().catch(() => ({ spouses: [], children: [], photos: [] }));
  const [resp, shajraResp] = await Promise.all([
    fetch(`${BASE_PATH}storybook-model.json?v=20261215u`),
    fetch(`${BASE_PATH}shajra-preface.json`)
  ]);
  state.baseModelRaw = await resp.json();
  state.shajraPages = await shajraResp.json();
  state.adminSession = getSavedSession();

  rebuildDerivedState({ spouses: [], children: [], photos: [] });
  renderAdminBar();

  try {
    state.lang = localStorage.getItem('jafri_lang') || 'en';
  } catch {
    state.lang = 'en';
  }
  applyLanguageChrome();
  renderBookTabs();

  const urlPerson = new URLSearchParams(location.search).get('person');
  const initialUid = (typeof window !== 'undefined' && window.__INITIAL_PERSON_UID__) || urlPerson;
  if (initialUid && state.model.individuals[initialUid]) {
    jumpToPerson(initialUid, { pushUrl: false });
  } else {
    renderWelcome();
  }

  // Hydrate live Supabase additions & geo language detection in the background without blocking LCP
  additionsPromise.then((additions) => {
    const hasLive = (additions.spouses?.length || additions.children?.length || additions.photos?.length);
    if (!hasLive) return;
    rebuildDerivedState(additions);
    if (state.activeBook === 'WELCOME') {
      renderWelcome();
    } else if (state.activeFocusUid && state.model.individuals[state.activeFocusUid]) {
      jumpToPerson(state.activeFocusUid, { pushUrl: false });
    }
  });
  refreshPendingCount();
  detectInitialLang().then((detected) => {
    if (detected && detected !== state.lang) {
      state.lang = detected;
      applyLanguageChrome();
      renderBookTabs();
      if (state.activeBook === 'WELCOME') renderWelcome();
      else renderFamilyPage();
    }
  });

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
    const queueBtn = e.target.closest('[data-open-queue]');
    if (queueBtn) {
      openPendingQueueModal();
      return;
    }
    const admLogoutBtn = e.target.closest('[data-admin-logout]');
    if (admLogoutBtn) {
      clearSession();
      state.adminSession = null;
      renderAdminBar();
      return;
    }
    const waFlowBtn = e.target.closest('[data-open-wa-flow]');
    if (waFlowBtn) {
      openPublicSubmitModal();
      return;
    }
    const langBtn = e.target.closest('[data-set-lang]');
    if (langBtn) {
      setLanguage(langBtn.dataset.setLang, true);
      return;
    }
    const copyBtn = e.target.closest('[data-copy-slug]');
    if (copyBtn) {
      const url = new URL(`${ASSET_ROOT}p/${copyBtn.dataset.copySlug}/`, location.href).href;
      navigator.clipboard?.writeText(url).catch(() => {});
      copyBtn.textContent = `✓ ${t(state.lang, 'copiedLink')}`;
      setTimeout(() => { copyBtn.textContent = `🔗 ${t(state.lang, 'copyLink')}`; }, 1800);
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
      || autoHindiName(p.name).includes(q)
    ).slice(0, 20);

    sDrop.innerHTML = hits.map(p => `
      <button type="button" class="search-item" data-search-uid="${escapeHtml(p.uid)}">
        <strong>${state.pakistanUids.has(p.uid) ? '🇵🇰 ' : ''}${escapeHtml(displayPersonName(p))}</strong>${p.lineageId ? ` <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>` : ''}
        <div style="font-size:0.74rem;color:#6b4423;margin-top:2px;">${escapeHtml(getSearchSubtitle(p))}</div>
      </button>
    `).join('') || `<div class="search-item">${escapeHtml(t(state.lang, 'noMatch'))}</div>`;
    sDrop.hidden = false;
  });

  sDrop.addEventListener('click', (e) => {
    const item = e.target.closest('[data-search-uid]');
    if (!item) return;
    sDrop.hidden = true;
    jumpToPerson(item.dataset.searchUid);
  });
}

function buildWhatsAppMessage(updateType, person) {
  const nameLine = person.lineageId ? `${person.name} · ${person.lineageId}` : person.name;
  const famLine = getSearchSubtitle(person);
  if (updateType === 'name') {
    return `Assalam-o-Alaikum,\nI would like to request a *Name Update*:\n• *Person:* ${nameLine}\n• *Family:* ${famLine}\n• *Corrected Name / Details:* `;
  }
  if (updateType === 'child') {
    return `Assalam-o-Alaikum,\nI would like to request a *Child Update*:\n• *Parent:* ${nameLine}\n• *Family:* ${famLine}\n• *Child Name / Birth Date / Details:* `;
  }
  if (updateType === 'spouse') {
    return `Assalam-o-Alaikum,\nI would like to request a *Spouse Update*:\n• *Member:* ${nameLine}\n• *Family:* ${famLine}\n• *Spouse Name / Parents / City:* `;
  }
  return `Assalam-o-Alaikum,\nI would like to request a *Photo Update*:\n• *Person:* ${nameLine}\n• *Family:* ${famLine}\n• I am attaching the photo below.`;
}

const JAFRI_TREE_BRANCHES = new Set(['Central Trunk', 'Branch A', 'Branch B', 'Branch C']);
const VERIFY_LOCK_KEY = 'jafri_verify_lock_until';

function getVerifyLockRemainingMs() {
  try {
    const until = Number(localStorage.getItem(VERIFY_LOCK_KEY) || 0);
    return until > Date.now() ? (until - Date.now()) : 0;
  } catch { return 0; }
}

function normalizeVerifyTokens(str) {
  const generic = new Set(['syed', 'sayyid', 'qazi', 'haji', 'hazrat', 'mirza', 'begum', 'bibi', 'khan', 'shah', 'died', 'ra', 'as', 'saw', 'ali', 'jafri', 'zaidi', 'rizvi', 'naqvi', 'mohammad', 'muhammad', 'mohd', 'md', 'khatoon', 'fatima', 'bano']);
  const cleaned = String(str || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9\s]/g, ' ').trim();
  const all = cleaned.split(/\s+/).filter(Boolean);
  const sig = all.filter(w => w.length >= 4 && !generic.has(w));
  return { cleaned, all, sig };
}

function matchesAncestorName(typed, ancestor) {
  if (!typed || !ancestor) return false;
  const raw = String(typed).trim();
  if (raw.length < 4) return false;
  if (ancestor.ur && raw.includes(ancestor.ur.trim())) return true;
  const inp = normalizeVerifyTokens(raw);
  const ans = normalizeVerifyTokens(ancestor.name);
  if (!inp.all.length || !ans.all.length) return false;
  if (inp.cleaned === ans.cleaned) return true;
  if (ans.sig.length > 0) {
    const matchedSig = inp.all.filter(w => ans.sig.includes(w));
    return matchedSig.length >= 1 && inp.all.every(w => ans.all.includes(w));
  }
  return inp.all.length >= 2 && inp.all.every(w => ans.all.includes(w));
}

function createTreeChallenge(person) {
  if (!person || !state.model?.individuals) return null;
  const a1 = getDirectParent(person);
  const a2 = getDirectParent(a1);
  if (!a1) return null;
  const useGrand = Boolean(a2 && Math.random() < 0.5);
  const answer = useGrand ? a2 : a1;
  const altAnswer = useGrand ? a1 : a2;
  const isFem = (x) => x && (x.gender === 'F' || x.gender === 'female');
  const L = state.lang;
  const relLabel = (ans, isG) => isG
    ? (isFem(ans) ? t(L, 'grandmother') : t(L, 'grandfather'))
    : (isFem(ans) ? t(L, 'mother') : t(L, 'father'));

  return {
    personName: person.name,
    relLabel: relLabel(answer, useGrand),
    answer,
    altRelLabel: altAnswer ? relLabel(altAnswer, !useGrand) : '',
    altAnswer: altAnswer || null,
    attemptsLeft: 2,
    passed: false
  };
}

function mountTreeChallenge(mountEl, challenge) {
  if (!mountEl) return;
  if (!challenge) {
    mountEl.innerHTML = '';
    return;
  }
  const L = state.lang;
  const lockMs = getVerifyLockRemainingMs();
  if (lockMs > 0) {
    const mins = Math.ceil(lockMs / 60000);
    mountEl.innerHTML = `
      <div class="tree-verify-box">
        <div class="tree-verify-status err" style="margin-top:0;">🔒 Too many incorrect attempts. Please try again in ${mins} minute(s).</div>
      </div>
    `;
    return;
  }
  const qText = L === 'ur'
    ? `🔒 تصدیق: ${challenge.personName} کے ${challenge.relLabel} کا نام لکھیں:`
    : (L === 'hi'
      ? `🔒 सत्यापन: ${challenge.personName} के ${challenge.relLabel} का नाम लिखें:`
      : `🔒 Family Check: Type the ${challenge.relLabel}'s name of ${challenge.personName}:`);
  const btnLbl = L === 'ur' ? 'تصدیق کریں' : (L === 'hi' ? 'सत्यापित करें' : 'Verify');
  mountEl.innerHTML = `
    <div class="tree-verify-box">
      <div class="tree-verify-q" id="treeVerifyQ">${escapeHtml(qText)}</div>
      <div class="tree-verify-input-row">
        <input type="text" id="treeVerifyInput" autocomplete="off" placeholder="Type full or first name..." />
        <button type="button" id="treeVerifyBtn" class="tree-verify-btn">${escapeHtml(btnLbl)}</button>
      </div>
      <div class="tree-verify-status" id="treeVerifyStatus"></div>
    </div>
  `;
  const vInp = mountEl.querySelector('#treeVerifyInput');
  const vBtn = mountEl.querySelector('#treeVerifyBtn');
  const st = mountEl.querySelector('#treeVerifyStatus');
  const qEl = mountEl.querySelector('#treeVerifyQ');

  const checkAnswer = () => {
    if (challenge.passed) return;
    const val = (vInp?.value || '').trim();
    if (matchesAncestorName(val, challenge.answer)) {
      challenge.passed = true;
      if (vInp) vInp.disabled = true;
      if (vBtn) vBtn.disabled = true;
      if (st) {
        st.className = 'tree-verify-status ok';
        st.textContent = L === 'ur' ? '✓ تصدیق مکمل' : (L === 'hi' ? '✓ सत्यापन सफल' : '✓ Verified');
      }
      return;
    }
    challenge.attemptsLeft -= 1;
    if (challenge.attemptsLeft <= 0) {
      try { localStorage.setItem(VERIFY_LOCK_KEY, String(Date.now() + 15 * 60 * 1000)); } catch {}
      if (vInp) vInp.disabled = true;
      if (vBtn) vBtn.disabled = true;
      if (st) {
        st.className = 'tree-verify-status err';
        st.textContent = '🔒 Too many incorrect attempts. Locked for 15 minutes.';
      }
      return;
    }
    if (challenge.altAnswer) {
      challenge.answer = challenge.altAnswer;
      challenge.relLabel = challenge.altRelLabel;
      challenge.altAnswer = null;
      if (qEl) {
        qEl.textContent = L === 'ur'
          ? `🔒 تصدیق: ${challenge.personName} کے ${challenge.relLabel} کا نام لکھیں:`
          : (L === 'hi'
            ? `🔒 सत्यापन: ${challenge.personName} के ${challenge.relLabel} का नाम लिखें:`
            : `🔒 Family Check: Type the ${challenge.relLabel}'s name of ${challenge.personName}:`);
      }
    }
    if (vInp) { vInp.value = ''; vInp.focus(); }
    if (st) {
      st.className = 'tree-verify-status err';
      st.textContent = L === 'ur'
        ? `✗ غلط نام — ${challenge.attemptsLeft} موقع باقی ہے`
        : (L === 'hi'
          ? `✗ गलत नाम — ${challenge.attemptsLeft} प्रयास शेष`
          : `✗ Incorrect — ${challenge.attemptsLeft} attempt remaining`);
    }
  };

  vBtn?.addEventListener('click', checkAnswer);
  vInp?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      checkAnswer();
    }
  });
}

function openPublicSubmitModal() {
  gaEvent('public_submit_open', { language: state.lang });
  document.getElementById('waFlowBackdrop')?.remove();
  const L = state.lang;
  const TYPES = [
    { id: 'photo', emoji: '📸', label: t(L, 'waTypePhoto') },
    { id: 'name', emoji: '✏️', label: t(L, 'waTypeName') },
    { id: 'spouse', emoji: '💍', label: t(L, 'waTypeSpouse') },
    { id: 'child', emoji: '👶', label: t(L, 'waTypeChild') }
  ];

  let activeType = 'photo';
  let chosenPerson = null;

  const wrap = document.createElement('div');
  wrap.className = 'admin-modal-backdrop';
  wrap.id = 'waFlowBackdrop';

  const renderModal = () => {
    let extraFields = '';
    if (activeType === 'photo') {
      extraFields = `
        <div class="admin-field">
          <label for="pubPhotoFile">${escapeHtml(t(L, 'subPhotoLbl'))}</label>
          <input type="file" id="pubPhotoFile" accept="image/jpeg,image/png,image/webp" required />
        </div>
      `;
    } else if (activeType === 'name') {
      extraFields = `
        <div class="admin-field">
          <label>${escapeHtml(t(L, 'subNewNameLbl'))}</label>
          <input type="text" id="pubNewName" placeholder="e.g. Anabia Danish" required />
        </div>
      `;
    } else if (activeType === 'spouse') {
      extraFields = `
        <div class="admin-field">
          <label>${escapeHtml(t(L, 'subSpouseNameLbl'))}</label>
          <input type="text" id="pubSpouseName" placeholder="e.g. Sadaf Ambar" required />
        </div>
        <div class="admin-field">
          <label>${escapeHtml(t(L, 'subSpouseParLbl'))}</label>
          <input type="text" id="pubSpouseParents" placeholder="e.g. Daughter of ..." />
        </div>
        <div class="admin-field">
          <label>${escapeHtml(t(L, 'subSpouseLocLbl'))}</label>
          <input type="text" id="pubSpouseLoc" placeholder="e.g. Delhi / Karachi" />
        </div>
      `;
    } else if (activeType === 'child') {
      extraFields = `
        <div class="admin-field">
          <label>${escapeHtml(t(L, 'subChildNameLbl'))}</label>
          <input type="text" id="pubChildName" placeholder="e.g. Hamza Ali Jafri" required />
        </div>
        <div class="admin-field" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div>
            <label>${escapeHtml(t(L, 'subGenderLbl'))}</label>
            <select id="pubChildGender">
              <option value="male">${escapeHtml(t(L, 'subBoy'))}</option>
              <option value="female">${escapeHtml(t(L, 'subGirl'))}</option>
            </select>
          </div>
          <div>
            <label>${escapeHtml(t(L, 'subDobLbl'))}</label>
            <input type="text" id="pubChildDob" placeholder="e.g. 14 Dec 2026" />
          </div>
        </div>
      `;
    }

    const waBackupUrl = 'https://wa.me/918777786086?text=' + encodeURIComponent('Assalam-o-Alaikum, I would like to share a family photo / update for Shajra Khandan-e-Saadat.');
    wrap.innerHTML = `
      <div class="wa-flow-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(t(L, 'subTitle'))}">
        <button type="button" class="wa-close-btn" data-close-waflow="1" aria-label="Close">&times;</button>
        <div style="margin-bottom:8px;">
          <span class="sub-safe-pill">${escapeHtml(t(L, 'subBadge'))}</span>
        </div>
        <h3 class="wa-flow-title" style="text-align:left;margin-bottom:12px;">${escapeHtml(t(L, 'subTitle'))}</h3>
        <div class="sub-tabs-4">
          ${TYPES.map(tp => `
            <button type="button" class="sub-tab-btn ${activeType === tp.id ? 'active' : ''}" data-pub-type="${tp.id}">
              ${tp.emoji}<br/><span>${escapeHtml(tp.label.replace(/\s*(Update|अपडेट|اپ ڈیٹ)$/i, ''))}</span>
            </button>
          `).join('')}
        </div>

        <form id="pubSubmitForm">
          <div class="admin-field">
            <label>${escapeHtml(t(L, 'subMemberLbl'))}</label>
            <input type="search" id="pubMemberSearch" autocomplete="off" placeholder="${escapeHtml(t(L, 'waPickPlaceholder'))}" value="${chosenPerson ? escapeHtml(displayPersonName(chosenPerson)) : ''}" required />
            <div id="pubMemberDrop" class="wa-picker-drop" hidden></div>
          </div>

          ${extraFields}

          <div class="admin-field" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:end;">
            <div>
              <label>${escapeHtml(t(L, 'subByLbl'))}</label>
              <input type="text" id="pubSubmitter" placeholder="Your Name" required />
            </div>
            <div>
              <label>${escapeHtml(t(L, 'subContactLbl'))}</label>
              <input type="text" id="pubContact" placeholder="+91 / +92..." />
            </div>
          </div>

          <div id="pubVerifyMount"></div>
          <div id="pubMsg" class="admin-msg"></div>
          <button type="submit" id="pubSubmitBtn" class="nav-btn next" style="width:100%;">${escapeHtml(t(L, 'subBtn'))}</button>
          <div class="sub-note-ok">${escapeHtml(t(L, 'subNote'))}</div>
          <a href="${waBackupUrl}" target="_blank" rel="noopener" class="sub-wa-alt">${escapeHtml(t(L, 'subOrWa'))}</a>
        </form>
      </div>
    `;

    const inp = wrap.querySelector('#pubMemberSearch');
    const drop = wrap.querySelector('#pubMemberDrop');
    const verifyMount = wrap.querySelector('#pubVerifyMount');
    let pubChallenge = chosenPerson ? createTreeChallenge(chosenPerson) : null;
    mountTreeChallenge(verifyMount, pubChallenge);

    inp?.addEventListener('input', () => {
      chosenPerson = null;
      pubChallenge = null;
      mountTreeChallenge(verifyMount, null);
      const q = inp.value.trim().toLowerCase();
      if (!q) { drop.hidden = true; return; }
      const hits = Object.values(state.model.individuals).filter(p =>
        p.name.toLowerCase().includes(q)
        || (p.ur && p.ur.includes(q))
        || (p.lineageId && p.lineageId.toLowerCase().includes(q))
        || autoHindiName(p.name).includes(q)
      ).slice(0, 15);
      drop.innerHTML = hits.map(p => `
        <button type="button" class="search-item" data-pub-pick="${escapeHtml(p.uid)}">
          <strong>${state.pakistanUids.has(p.uid) ? '🇵🇰 ' : ''}${escapeHtml(displayPersonName(p))}</strong>${p.lineageId ? ` <span class="lineage-num">· ${escapeHtml(p.lineageId)}</span>` : ''}
          <div style="font-size:0.74rem;color:#6b4423;margin-top:2px;">${escapeHtml(p.originBranch || '')}</div>
        </button>
      `).join('') || `<div class="search-item">${escapeHtml(t(L, 'noMatch'))}</div>`;
      drop.hidden = false;
    });

    wrap.querySelector('#pubSubmitForm')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const msg = wrap.querySelector('#pubMsg');
      const btn = wrap.querySelector('#pubSubmitBtn');
      if (!chosenPerson) {
        msg.className = 'admin-msg err';
        msg.textContent = 'Please select a family member from the dropdown list.';
        return;
      }
      if (pubChallenge && !pubChallenge.passed) {
        msg.className = 'admin-msg err';
        msg.textContent = 'Please answer the Family Check question above to verify.';
        return;
      }
      const submittedBy = wrap.querySelector('#pubSubmitter').value.trim();
      const submitterContact = wrap.querySelector('#pubContact').value.trim();
      if (!submittedBy) {
        msg.className = 'admin-msg err';
        msg.textContent = 'Please enter your name.';
        return;
      }

      btn.disabled = true;
      btn.textContent = t(L, 'submitting');
      msg.textContent = '';

      try {
        let payload = {};
        let file = null;
        if (activeType === 'photo') {
          file = wrap.querySelector('#pubPhotoFile')?.files?.[0];
          if (!file) throw new Error('Please choose a photo file.');
        } else if (activeType === 'name') {
          const nn = wrap.querySelector('#pubNewName')?.value.trim();
          if (!nn) throw new Error('Please enter the corrected name.');
          payload = { old_name: chosenPerson.name, new_name: nn, new_urdu: autoUrduName(nn) };
        } else if (activeType === 'spouse') {
          const sn = wrap.querySelector('#pubSpouseName')?.value.trim();
          if (!sn) throw new Error('Please enter spouse name.');
          payload = {
            spouse_name: sn,
            spouse_parents: wrap.querySelector('#pubSpouseParents')?.value.trim() || null,
            spouse_location: wrap.querySelector('#pubSpouseLoc')?.value.trim() || null
          };
        } else if (activeType === 'child') {
          const cn = wrap.querySelector('#pubChildName')?.value.trim();
          if (!cn) throw new Error('Please enter child name.');
          payload = {
            child_name: cn,
            child_urdu: autoUrduName(cn),
            gender: wrap.querySelector('#pubChildGender')?.value || 'male',
            birth_date: wrap.querySelector('#pubChildDob')?.value.trim() || null
          };
        }

        await submitPublicRequest({
          requestType: activeType,
          targetUid: chosenPerson.uid,
          targetName: chosenPerson.name,
          payload,
          file,
          submittedBy,
          submitterContact
        });
        gaEvent('public_submit_sent', { request_type: activeType });
        msg.className = 'admin-msg ok';
        msg.textContent = t(L, 'subSuccess');
        btn.style.display = 'none';
        setTimeout(() => wrap.remove(), 2200);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = t(L, 'subBtn');
        msg.className = 'admin-msg err';
        msg.textContent = err.message || 'Could not submit request.';
      }
    });
  };

  let closeWaFlow = () => wrap.remove();
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close-waflow]')) {
      closeWaFlow();
      return;
    }
    const tpBtn = e.target.closest('[data-pub-type]');
    if (tpBtn) {
      activeType = tpBtn.dataset.pubType;
      renderModal();
      return;
    }
    const pickBtn = e.target.closest('[data-pub-pick]');
    if (pickBtn) {
      chosenPerson = state.model.individuals[pickBtn.dataset.pubPick] || null;
      renderModal();
    }
  });

  renderModal();
  document.body.appendChild(wrap);
  closeWaFlow = attachModalA11y(wrap);
}

async function openPendingQueueModal() {
  if (!state.adminSession) return;
  document.getElementById('pendingQueueBackdrop')?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'admin-modal-backdrop';
  wrap.id = 'pendingQueueBackdrop';
  wrap.innerHTML = `<div class="admin-modal" style="max-width:540px;"><h3>📥 Pending Approvals</h3><p style="font-size:0.84rem;">Loading pending requests...</p></div>`;
  document.body.appendChild(wrap);

  const renderList = async () => {
    const rows = await fetchPendingRequests(state.adminSession).catch(() => []);
    state.pendingCount = rows.length;
    renderAdminBar();
    const cardsHtml = rows.length ? rows.map(r => {
      const p = r.payload || {};
      const when = new Date(r.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
      let detail = '';
      if (r.request_type === 'photo') {
        detail = `${r.photo_url ? `<img class="queue-thumb" src="${escapeHtml(r.photo_url)}" alt="Pending photo" />` : ''}<div><strong>For:</strong> ${escapeHtml(r.target_name)}</div>`;
      } else if (r.request_type === 'name') {
        detail = `<div><strong>Member:</strong> ${escapeHtml(r.target_name)} → <strong style="color:#15803d;">${escapeHtml(p.new_name || '')}</strong></div>`;
      } else if (r.request_type === 'spouse') {
        detail = `<div><strong>Member:</strong> ${escapeHtml(r.target_name)}<br/><strong>New Spouse:</strong> ${escapeHtml(p.spouse_name || '')} ${p.spouse_location ? `(${escapeHtml(p.spouse_location)})` : ''}</div>`;
      } else if (r.request_type === 'child') {
        detail = `<div><strong>Parent:</strong> ${escapeHtml(r.target_name)}<br/><strong>New Child:</strong> ${escapeHtml(p.child_name || '')} (${escapeHtml(p.gender || 'male')}${p.birth_date ? ` · ${escapeHtml(p.birth_date)}` : ''})</div>`;
      }
      return `
        <div class="queue-card" data-req-id="${escapeHtml(r.id)}">
          <div class="queue-head">
            <span class="queue-type-badge">${escapeHtml(r.request_type.toUpperCase())}</span>
            <span class="queue-meta">By ${escapeHtml(r.submitted_by || 'Visitor')}${r.submitter_contact ? ` (${escapeHtml(r.submitter_contact)})` : ''} · ${escapeHtml(when)}</span>
          </div>
          <div class="queue-body">${detail}</div>
          <div class="queue-actions">
            <button type="button" class="btn-approve" data-approve-id="${escapeHtml(r.id)}">✅ Approve &amp; Publish</button>
            <button type="button" class="btn-reject" data-reject-id="${escapeHtml(r.id)}">✕ Reject</button>
          </div>
        </div>
      `;
    }).join('') : `<p style="font-size:0.86rem;color:#4b5d75;text-align:center;margin:18px 0;">All caught up — no pending requests!</p>`;

    wrap.innerHTML = `
      <div class="admin-modal" style="max-width:540px;position:relative;">
        <button type="button" class="wa-close-btn" data-close-q="1" aria-label="Close">&times;</button>
        <h3>📥 Pending Approvals (${rows.length})</h3>
        <div id="queueMsg" class="admin-msg"></div>
        <div class="queue-list">${cardsHtml}</div>
      </div>
    `;
    wrap._rows = rows;
  };

  wrap.addEventListener('click', async (e) => {
    if (e.target === wrap || e.target.closest('[data-close-q]')) {
      wrap.remove();
      return;
    }
    const appBtn = e.target.closest('[data-approve-id]');
    const rejBtn = e.target.closest('[data-reject-id]');
    if (!appBtn && !rejBtn) return;
    const id = (appBtn || rejBtn).dataset.approveId || (appBtn || rejBtn).dataset.rejectId;
    const req = (wrap._rows || []).find(x => String(x.id) === String(id));
    if (!req) return;
    const msg = wrap.querySelector('#queueMsg');
    (appBtn || rejBtn).disabled = true;
    try {
      if (appBtn) {
        await approvePendingRequest(state.adminSession, req);
        const additions = await fetchLiveAdditions();
        rebuildDerivedState(additions);
        if (state.activeBook === 'WELCOME') renderWelcome();
        else renderFamilyPage();
        msg.className = 'admin-msg ok';
        msg.textContent = 'Approved & published live!';
      } else {
        await rejectPendingRequest(state.adminSession, req);
        msg.className = 'admin-msg ok';
        msg.textContent = 'Request rejected.';
      }
      await renderList();
    } catch (err) {
      if (msg) {
        msg.className = 'admin-msg err';
        msg.textContent = err.message || 'Action failed';
      }
      (appBtn || rejBtn).disabled = false;
    }
  });

  await renderList();
}

function scheduleWhatsAppPopup() {
  if (typeof sessionStorage === 'undefined') return;
  if (sessionStorage.getItem('jafri_wa_popup_seen') === '1') return;
  setTimeout(() => {
    if (state.adminSession) return;
    if (document.querySelector('.admin-modal-backdrop')) return;
    if (sessionStorage.getItem('jafri_wa_popup_seen') === '1') return;
    sessionStorage.setItem('jafri_wa_popup_seen', '1');

    const L = state.lang;
    const msg = encodeURIComponent('Assalam-o-Alaikum, I would like to share a family photo / update for Shajra Khandan-e-Saadat.');
    const waUrl = `https://wa.me/918777786086?text=${msg}`;

    const wrap = document.createElement('div');
    wrap.className = 'admin-modal-backdrop';
    wrap.setAttribute('id', 'waPopupBackdrop');
    wrap.innerHTML = `
      <div class="wa-modal" role="dialog" aria-modal="true" aria-label="Share family photos on WhatsApp">
        <button type="button" class="wa-close-btn" data-close-wa="1" aria-label="Close">&times;</button>
        <div class="wa-logo-ring">
          <img src="${ASSET_ROOT}logo.webp?v=20261215u" width="40" height="40" alt="Shajra Khandan-e-Saadat Logo" />
        </div>
        <h3>${escapeHtml(t(L, 'waTitle'))}</h3>
        <p>${escapeHtml(t(L, 'waBody'))}</p>
        <a href="${waUrl}" target="_blank" rel="noopener" class="wa-cta-btn" data-close-wa="1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.95-.31-1.63-.61-2.86-1.24-4.73-4.12-4.87-4.31-.14-.19-1.16-1.55-1.16-2.95s.73-2.09.99-2.38c.26-.28.57-.35.76-.35.19 0 .38 0 .54.01.17.01.4-.07.63.48.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.43.5-.14.14-.29.29-.12.57.17.28.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.29 1.42.28.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.28.38-.24.64-.14.26.1 1.67.79 1.95.93.28.14.47.21.54.33.07.12.07.69-.17 1.37z"/>
          </svg>
          <span>${escapeHtml(t(L, 'waCta'))}</span>
        </a>
        <button type="button" class="wa-later-btn" data-close-wa="1">${escapeHtml(t(L, 'waLater'))}</button>
      </div>
    `;
    document.body.appendChild(wrap);
    const closeWa = attachModalA11y(wrap);
    wrap.addEventListener('click', (e) => {
      const cta = e.target.closest('.wa-cta-btn');
      if (cta) {
        e.preventDefault();
        closeWa();
        openSmartWaPrompt();
        return;
      }
      if (e.target === wrap || e.target.closest('[data-close-wa]')) {
        closeWa();
      }
    });
  }, 30000);
}

function getCurrentViewedPerson() {
  const inds = state.model && state.model.individuals;
  if (!inds) return null;
  if (state.activeFocusUid && inds[state.activeFocusUid]) return inds[state.activeFocusUid];
  if (state.activeMarriageId && state.model.marriages && state.model.marriages[state.activeMarriageId]) {
    const m = state.model.marriages[state.activeMarriageId];
    if (m.partner1Uid && inds[m.partner1Uid]) return inds[m.partner1Uid];
  }
  return null;
}

function buildSmartWaUrl(senderName, senderLineageId, targetName, targetLineageId) {
  const lines = ['Assalam-o-Alaikum, I would like to share a family photo / update for Shajra Khandan-e-Saadat.'];
  const sName = String(senderName || '').trim();
  const sLin = String(senderLineageId || '').trim();
  if (sName) {
    lines.push(sLin ? `From: ${sName} (Lineage: ${sLin})` : `From: ${sName}`);
  }
  const tName = String(targetName || '').trim();
  const tLin = String(targetLineageId || '').trim();
  if (tName) {
    lines.push(tLin ? `Update For: ${tName} (Lineage: ${tLin})` : `Update For: ${tName}`);
  } else {
    const viewed = getCurrentViewedPerson();
    if (viewed && viewed.name) {
      lines.push(viewed.lineageId ? `Update For: ${viewed.name} (Lineage: ${viewed.lineageId})` : `Update For: ${viewed.name}`);
    }
  }
  lines.push(`Page: ${location.href}`);
  return 'https://wa.me/918777786086?text=' + encodeURIComponent(lines.join('\n'));
}

function openSmartWaPrompt() {
  const existing = document.getElementById('waSenderPromptBackdrop');
  if (existing) existing.remove();

  let saved = { name: '', lineageId: '', uid: '' };
  try {
    const raw = localStorage.getItem('jafri_wa_sender');
    if (raw) saved = { ...saved, ...JSON.parse(raw) };
  } catch {}

  const viewed = getCurrentViewedPerson();
  const L = state.lang;
  const titleTxt = L === 'ur' ? 'واٹس ایپ پر ایڈمن کو پیغام بھیجیں' : (L === 'hi' ? 'व्हाट्सएप पर एडमिन को संदेश भेजें' : 'Message Admin on WhatsApp');
  const nameLbl = L === 'ur' ? 'آپ کا نام (اگر شجرے میں ہیں تو منتخب کریں)' : (L === 'hi' ? 'आपका नाम (यदि शजरे में हैं तो चुनें)' : 'Your Name (select from tree if listed)');
  const targetLbl = L === 'ur' ? 'کس کی تصویر یا تفصیل اپ ڈیٹ کرنی ہے؟ (اختیاری)' : (L === 'hi' ? 'किसकी फ़ोटो या जानकारी अपडेट करनी है? (वैकल्पिक)' : 'Whose photo / details to update? (optional)');
  const goLbl = L === 'ur' ? 'واٹس ایپ کھولیں ←' : (L === 'hi' ? 'व्हाट्सएप खोलें →' : 'Continue to WhatsApp →');

  let pickedLineage = saved.lineageId || '';
  let pickedUid = saved.uid || '';
  let targetLineage = (viewed && viewed.lineageId) || '';
  let targetUid = (viewed && viewed.uid) || '';

  const wrap = document.createElement('div');
  wrap.className = 'admin-modal-backdrop';
  wrap.id = 'waSenderPromptBackdrop';
  wrap.innerHTML = `
    <div class="wa-flow-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(titleTxt)}" style="max-width:430px;">
      <button type="button" class="wa-close-btn" data-close-waprompt="1" aria-label="Close">&times;</button>
      <h3 class="wa-flow-title" style="text-align:left;margin-bottom:10px;">💬 ${escapeHtml(titleTxt)}</h3>
      <form id="waSenderForm">
        <div class="admin-field" style="position:relative;">
          <label for="waSenderNameInp">${escapeHtml(nameLbl)}</label>
          <input type="search" id="waSenderNameInp" autocomplete="off" placeholder="Type your name..." value="${escapeHtml(saved.name || '')}" />
          <div id="waSenderDrop" class="wa-picker-drop" hidden></div>
          <div id="waSenderLinBadge" style="font-size:0.75rem;color:#0e4f63;margin-top:4px;font-weight:700;">${pickedLineage ? `✓ Auto-picked Lineage: ${escapeHtml(pickedLineage)}` : ''}</div>
        </div>
        <div class="admin-field" style="position:relative;">
          <label for="waTargetNameInp">${escapeHtml(targetLbl)}</label>
          <input type="search" id="waTargetNameInp" autocomplete="off" placeholder="Search person to update..." value="${escapeHtml(viewed ? viewed.name : '')}" />
          <div id="waTargetDrop" class="wa-picker-drop" hidden></div>
          <div id="waTargetLinBadge" style="font-size:0.75rem;color:#065f46;margin-top:4px;font-weight:700;">${targetLineage ? `✓ Update For Lineage: ${escapeHtml(targetLineage)}` : ''}</div>
        </div>
        <div id="waVerifyMount"></div>
        <div id="waPromptMsg" class="admin-msg"></div>
        <button type="submit" class="wa-cta-btn" style="width:100%;justify-content:center;border:none;cursor:pointer;margin-top:6px;">
          <span>${escapeHtml(goLbl)}</span>
        </button>
      </form>
    </div>
  `;
  document.body.appendChild(wrap);

  const inp = wrap.querySelector('#waSenderNameInp');
  const drop = wrap.querySelector('#waSenderDrop');
  const badge = wrap.querySelector('#waSenderLinBadge');
  const tInp = wrap.querySelector('#waTargetNameInp');
  const tDrop = wrap.querySelector('#waTargetDrop');
  const tBadge = wrap.querySelector('#waTargetLinBadge');
  const verifyMount = wrap.querySelector('#waVerifyMount');
  const promptMsg = wrap.querySelector('#waPromptMsg');

  const inds = (state.model && state.model.individuals)
    ? Object.values(state.model.individuals).filter(p => JAFRI_TREE_BRANCHES.has(p.originBranch))
    : [];

  let waChallenge = null;
  const refreshWaChallenge = () => {
    const p = (pickedUid && state.model?.individuals?.[pickedUid]) || (targetUid && state.model?.individuals?.[targetUid]) || null;
    waChallenge = p ? createTreeChallenge(p) : null;
    mountTreeChallenge(verifyMount, waChallenge);
    if (promptMsg) promptMsg.textContent = '';
  };
  refreshWaChallenge();

  const wirePicker = (inputEl, dropEl, attrName, onClear) => {
    inputEl?.addEventListener('input', () => {
      onClear();
      const q = inputEl.value.trim().toLowerCase();
      if (!q || !inds.length) { dropEl.hidden = true; return; }
      const hits = inds.filter(p =>
        p.name.toLowerCase().includes(q)
        || (p.ur && p.ur.includes(q))
        || (p.lineageId && p.lineageId.toLowerCase().includes(q))
        || (typeof autoHindiName === 'function' && autoHindiName(p.name).includes(q))
      ).slice(0, 12);
      if (!hits.length) { dropEl.hidden = true; return; }
      dropEl.innerHTML = hits.map(p => `
        <button type="button" class="search-item" ${attrName}="${escapeHtml(p.uid)}">
          <span>${escapeHtml(p.name)}</span>
          <span style="font-size:0.72rem;color:#64748b;margin-left:6px;">${escapeHtml(p.lineageId || ('Gen ' + p.generation))} · ${escapeHtml(p.originBranch || '')}</span>
        </button>
      `).join('');
      dropEl.hidden = false;
    });
  };

  wirePicker(inp, drop, 'data-wa-pick', () => {
    pickedLineage = '';
    pickedUid = '';
    if (badge) badge.textContent = '';
    refreshWaChallenge();
  });
  wirePicker(tInp, tDrop, 'data-wa-target-pick', () => {
    targetLineage = '';
    targetUid = '';
    if (tBadge) tBadge.textContent = '';
    refreshWaChallenge();
  });

  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close-waprompt]')) {
      wrap.remove();
      return;
    }
    const pick = e.target.closest('[data-wa-pick]');
    if (pick) {
      const p = state.model?.individuals?.[pick.getAttribute('data-wa-pick')];
      if (p) {
        inp.value = p.name;
        pickedLineage = p.lineageId || '';
        pickedUid = p.uid || '';
        if (badge) badge.textContent = pickedLineage ? `✓ Auto-picked Lineage: ${pickedLineage}` : '';
        drop.hidden = true;
        refreshWaChallenge();
      }
      return;
    }
    const tPick = e.target.closest('[data-wa-target-pick]');
    if (tPick) {
      const p = state.model?.individuals?.[tPick.getAttribute('data-wa-target-pick')];
      if (p) {
        tInp.value = p.name;
        targetLineage = p.lineageId || '';
        targetUid = p.uid || '';
        if (tBadge) tBadge.textContent = targetLineage ? `✓ Update For Lineage: ${targetLineage}` : '';
        tDrop.hidden = true;
        refreshWaChallenge();
      }
      return;
    }
  });

  wrap.querySelector('#waSenderForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!waChallenge) {
      if (promptMsg) {
        promptMsg.className = 'admin-msg err';
        promptMsg.textContent = 'Please select your name (or the person to update) from the Jafri Family Tree dropdown.';
      }
      return;
    }
    if (!waChallenge.passed) {
      if (promptMsg) {
        promptMsg.className = 'admin-msg err';
        promptMsg.textContent = 'Please answer the Family Check question above to verify.';
      }
      return;
    }
    const sName = (inp?.value || '').trim();
    const tName = (tInp?.value || '').trim();
    try {
      localStorage.setItem('jafri_wa_sender', JSON.stringify({ name: sName, lineageId: pickedLineage, uid: pickedUid }));
    } catch {}
    const url = buildSmartWaUrl(sName, pickedLineage, tName, targetLineage);
    wrap.remove();
    window.open(url, '_blank', 'noopener');
  });

  setTimeout(() => (saved.name ? tInp : inp)?.focus(), 60);
}

function ensureMobileBottomNav() {
  let nav = document.getElementById('mobileBottomNav');
  const L = state.lang;
  const lblHome = L === 'ur' ? 'ہوم' : (L === 'hi' ? 'होम' : 'Home');
  const lblMenu = L === 'ur' ? 'فہرست' : (L === 'hi' ? 'मेनू' : 'Menu');
  const lblTree = L === 'ur' ? 'فلو چارٹ' : (L === 'hi' ? 'फ़्लोचार्ट' : 'Flowchart');
  const lblUpd = L === 'ur' ? 'اپ ڈیٹ' : (L === 'hi' ? 'अपडेट' : 'Update');
  if (!nav) {
    nav = document.createElement('nav');
    nav.id = 'mobileBottomNav';
    nav.className = 'mobile-bottom-nav';
    nav.setAttribute('aria-label', 'Mobile Navigation');
    document.body.appendChild(nav);
  }
  nav.innerHTML = `
    <button type="button" class="mbn-btn ${state.activeBook === 'WELCOME' ? 'active' : ''}" data-mbn="home">
      <span class="mbn-ico">🏠</span><span>${escapeHtml(lblHome)}</span>
    </button>
    <button type="button" class="mbn-btn" data-mbn="menu">
      <span class="mbn-ico">☰</span><span>${escapeHtml(lblMenu)}</span>
    </button>
    <a href="${escapeHtml(BASE_PATH)}flowchart/" class="mbn-btn">
      <span class="mbn-ico">🌳</span><span>${escapeHtml(lblTree)}</span>
    </a>
    <button type="button" class="mbn-btn" data-mbn="update">
      <span class="mbn-ico">✏️</span><span>${escapeHtml(lblUpd)}</span>
    </button>
  `;
}

document.addEventListener('click', (e) => {
  const mb = e.target.closest('[data-mobile-book]');
  if (mb) {
    openBook(mb.getAttribute('data-mobile-book'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const mbn = e.target.closest('[data-mbn]');
  if (mbn) {
    const act = mbn.getAttribute('data-mbn');
    if (act === 'home') { openBook('WELCOME'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (act === 'menu') openChaptersDrawer();
    else if (act === 'update') openPublicSubmitModal();
    return;
  }
  const floatBtn = e.target.closest('.whatsapp-float, .sub-wa-alt');
  if (!floatBtn) return;
  e.preventDefault();
  const submitWrap = floatBtn.closest('#waFlowBackdrop');
  if (submitWrap) submitWrap.remove();
  openSmartWaPrompt();
});

init();
scheduleWhatsAppPopup();
