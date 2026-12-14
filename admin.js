export const SUPABASE_URL = 'https://zhakbrtswzkoaqnaiyed.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_t8e96E0O3kCG1xtif5RAGA_2KVAzy3Q';

// Owner email for login alerts (activated on first FormSubmit confirmation)
export const ALERT_EMAIL = 'afzaljafri@gmail.com';

const SESSION_KEY = 'jafri_family_admin_session_v1';

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s?.access_token || (s.expires_at && Date.now() / 1000 > s.expires_at - 30)) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function normalizeAdminEmail(rawId) {
  const clean = String(rawId || '').trim().toLowerCase();
  return clean.includes('@') ? clean : `${clean}@admin.jafri.one`;
}

export function displayAdminId(email) {
  return String(email || '').replace(/@admin\.jafri\.one$/i, '');
}

export async function signInAdmin(adminId, password) {
  const email = normalizeAdminEmail(adminId);
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Invalid Admin ID or Password');
  }
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || null,
    email: data.user?.email || email,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600)
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  // Record login audit in Supabase + fire login email alert (non-blocking)
  logAdminLogin(session).catch(() => {});
  return session;
}

async function ensureValidSession(session) {
  if (!session?.access_token) throw new Error('Admin session expired — please Logout and log in again.');
  if (!session.expires_at || Date.now() / 1000 < session.expires_at - 60) return session;
  if (!session.refresh_token) {
    clearSession();
    throw new Error('Admin session expired — please click Logout and log in again.');
  }
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: session.refresh_token })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.access_token) {
    clearSession();
    throw new Error('Admin session expired — please click Logout and log in again.');
  }
  session.access_token = data.access_token;
  session.refresh_token = data.refresh_token || session.refresh_token;
  session.expires_at = Math.floor(Date.now() / 1000) + (data.expires_in || 3600);
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

async function logAdminLogin(session) {
  const nowStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  await fetch(`${SUPABASE_URL}/rest/v1/admin_login_logs`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({
      admin_email: session.email,
      user_agent: navigator.userAgent.slice(0, 220)
    })
  });

  if (ALERT_EMAIL) {
    const shortId = displayAdminId(session.email);
    await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ALERT_EMAIL)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Shajra Admin Login Alert: ${shortId}`,
        admin_id: shortId,
        login_time_ist: nowStr,
        site: 'https://family.jafri.one/',
        device: navigator.userAgent.slice(0, 140)
      })
    }).catch(() => {});
  }
}

export async function fetchLiveAdditions() {
  const headers = { apikey: SUPABASE_ANON_KEY };
  const [spousesR, childrenR, photosR, namesR] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/added_spouses?select=*&order=created_at.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/added_children?select=*&order=created_at.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/member_photos?select=*&order=created_at.asc`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/name_overrides?select=*&order=created_at.asc`, { headers }).catch(() => ({ ok: false }))
  ]);
  const spouses = spousesR.ok ? await spousesR.json() : [];
  const children = childrenR.ok ? await childrenR.json() : [];
  const photos = photosR.ok ? await photosR.json() : [];
  const nameOverrides = namesR.ok ? await namesR.json() : [];
  const allTimes = [...spouses, ...children, ...photos, ...nameOverrides]
    .map(r => Date.parse(r.created_at))
    .filter(n => Number.isFinite(n));
  const lastUpdatedAt = allTimes.length ? new Date(Math.max(...allTimes)).toISOString() : null;
  return { spouses, children, photos, nameOverrides, lastUpdatedAt };
}

export async function insertSpouse(session, payload) {
  session = await ensureValidSession(session);
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/added_spouses`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({
      member_uid: payload.member_uid,
      spouse_name: payload.spouse_name.trim(),
      spouse_gender: payload.spouse_gender || null,
      spouse_parents: payload.spouse_parents?.trim() || null,
      spouse_location: payload.spouse_location?.trim() || null,
      added_by: session.email
    })
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.message || 'Could not save spouse');
  }
  return resp.json();
}

export async function insertChild(session, payload) {
  session = await ensureValidSession(session);
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/added_children`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({
      parent_uid: payload.parent_uid,
      marriage_ref: payload.marriage_ref || null,
      child_name: payload.child_name.trim(),
      child_urdu: payload.child_urdu?.trim() || null,
      gender: payload.gender || 'male',
      birth_date: payload.birth_date?.trim() || null,
      added_by: session.email
    })
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.message || 'Could not save child');
  }
  return resp.json();
}

function resizeImageToJpegBlob(file, maxSize = 480) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Image compression failed'))),
        'image/jpeg',
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image file'));
    };
    img.src = url;
  });
}

export async function uploadMemberPhoto(session, memberUid, file) {
  session = await ensureValidSession(session);
  if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image.');
  }
  const blob = await resizeImageToJpegBlob(file, 480);
  const safeUid = memberUid.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = `${safeUid}_${Date.now()}.jpg`;

  const upResp = await fetch(`${SUPABASE_URL}/storage/v1/object/family-photos/${filePath}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'image/jpeg'
    },
    body: blob
  });
  if (!upResp.ok) {
    const err = await upResp.json().catch(() => ({}));
    throw new Error(err.message || 'Photo upload failed');
  }

  const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/family-photos/${filePath}`;
  const dbResp = await fetch(`${SUPABASE_URL}/rest/v1/member_photos`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({
      member_uid: memberUid,
      photo_url: publicUrl,
      uploaded_by: session.email
    })
  });
  if (!dbResp.ok) {
    const err = await dbResp.json().catch(() => ({}));
    throw new Error(err.message || 'Could not link photo to member');
  }
  return publicUrl;
}

export async function submitPublicRequest({ requestType, targetUid, targetName, payload, file, submittedBy, submitterContact }) {
  let photoUrl = null;
  if (requestType === 'photo') {
    if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      throw new Error('Please choose a JPG, PNG, or WebP image.');
    }
    const blob = await resizeImageToJpegBlob(file, 480);
    const safeUid = String(targetUid || 'member').replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `pending/${safeUid}_${Date.now()}.jpg`;
    const upResp = await fetch(`${SUPABASE_URL}/storage/v1/object/family-photos/${filePath}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'image/jpeg'
      },
      body: blob
    });
    if (!upResp.ok) {
      const err = await upResp.json().catch(() => ({}));
      throw new Error(err.message || 'Could not upload photo for review');
    }
    photoUrl = `${SUPABASE_URL}/storage/v1/object/public/family-photos/${filePath}`;
  }

  const resp = await fetch(`${SUPABASE_URL}/rest/v1/pending_requests`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({
      request_type: requestType,
      target_uid: targetUid,
      target_name: targetName,
      payload: payload || {},
      photo_url: photoUrl,
      submitted_by: (submittedBy || '').trim() || 'Family Visitor',
      submitter_contact: (submitterContact || '').trim() || null,
      status: 'pending'
    })
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.message || 'Could not submit request');
  }

  if (ALERT_EMAIL) {
    fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ALERT_EMAIL)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Shajra Approval Needed: ${requestType.toUpperCase()} for ${targetName}`,
        request_type: requestType,
        for_member: targetName,
        submitted_by: (submittedBy || '').trim() || 'Family Visitor',
        contact: (submitterContact || '').trim() || 'Not provided',
        review_at: 'https://family.jafri.one/'
      })
    }).catch(() => {});
  }
}

export async function fetchPendingRequests(session) {
  session = await ensureValidSession(session);
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/pending_requests?status=eq.pending&order=created_at.desc`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`
    }
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function approvePendingRequest(session, req) {
  session = await ensureValidSession(session);
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal'
  };
  const p = req.payload || {};

  if (req.request_type === 'photo' && req.photo_url) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/member_photos`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        member_uid: req.target_uid,
        photo_url: req.photo_url,
        uploaded_by: `${session.email} (approved from ${req.submitted_by || 'visitor'})`
      })
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Failed to publish photo');
  } else if (req.request_type === 'name') {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/name_overrides`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        member_uid: req.target_uid,
        new_name: String(p.new_name || '').trim(),
        new_urdu: p.new_urdu || null,
        approved_by: session.email
      })
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Failed to publish name change');
  } else if (req.request_type === 'spouse') {
    await insertSpouse(session, {
      member_uid: req.target_uid,
      spouse_name: p.spouse_name,
      spouse_gender: p.spouse_gender || null,
      spouse_parents: p.spouse_parents || null,
      spouse_location: p.spouse_location || null
    });
  } else if (req.request_type === 'child') {
    await insertChild(session, {
      parent_uid: req.target_uid,
      child_name: p.child_name,
      child_urdu: p.child_urdu || null,
      gender: p.gender || 'male',
      birth_date: p.birth_date || null
    });
  }

  const upd = await fetch(`${SUPABASE_URL}/rest/v1/pending_requests?id=eq.${encodeURIComponent(req.id)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      status: 'approved',
      reviewed_at: new Date().toISOString(),
      reviewed_by: session.email
    })
  });
  if (!upd.ok) throw new Error((await upd.json().catch(() => ({}))).message || 'Published, but failed to mark request approved');
}

export async function rejectPendingRequest(session, req) {
  session = await ensureValidSession(session);
  const upd = await fetch(`${SUPABASE_URL}/rest/v1/pending_requests?id=eq.${encodeURIComponent(req.id)}`, {
    method: 'PATCH',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({
      status: 'rejected',
      reviewed_at: new Date().toISOString(),
      reviewed_by: session.email
    })
  });
  if (!upd.ok) throw new Error((await upd.json().catch(() => ({}))).message || 'Could not reject request');
}
