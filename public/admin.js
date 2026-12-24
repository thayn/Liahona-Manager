import { FRAMINGS, frameRect, FRAMING_CODE, POSITION_CODE } from '/shared/framing.js';
// Screens added for the cloud manager: Sign-ups, Users, Event settings,
// the camp laptop panel, sign-in codes, person details, and media uploads.

let H = null;           // helpers from app.js: api, act, toast, esc, state, me, cfg, can, refresh, rerender
const X = {
  signupFilter: 'pending',
  openSignup: null,
  users: null,          // cloud user list, loaded on demand
  usersError: '',
  camp: null,           // cloud: {lock, keys} | laptop: {link, codes}
  newKey: null          // a sync key shown once after it's created
};
export function initExtra(helpers) { H = helpers; }

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (iso) => iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
const fieldLabel = (key) => (H.state().form || []).find(f => f.key === key)?.label?.split('(')[0].trim() || key;

// ================================================================ Sign-ups

export function renderSignups(root) {
  const S = H.state(), esc = H.esc;
  const regs = [...S.registrations].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const r of regs) counts[r.status]++;
  const shown = regs.filter(r => X.signupFilter === 'all' || r.status === X.signupFilter);
  const ev = S.settings.event || {};
  const link = `${location.origin}/register`;
  root.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content:space-between">
        <h3>Sign-ups</h3>
        <div class="row">
          ${[['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Not accepted'], ['all', 'All']].map(([k, label]) => `<button class="small${X.signupFilter === k ? ' primary' : ''}" data-sfilter="${k}">${label}${k === 'all' ? '' : ` (${counts[k]})`}</button>`).join('')}
        </div>
      </div>
      <p class="hint">The sign-up form is ${ev.registrationOpen ? '<strong>open</strong>' : '<strong>closed</strong>'}: <a href="/register" target="_blank" rel="noopener">${esc(link)}</a>.
        ${H.can('admin') ? 'Open or close it in Settings → Event.' : ''} Approving a sign-up adds the youth to People.</p>
      ${shown.length ? `<table>
        <thead><tr><th>Youth</th><th>Ward</th><th>Parent</th><th>Sent</th><th>Status</th><th></th></tr></thead>
        <tbody>${shown.map(r => `
          <tr>
            <td><button class="linklike" data-signup="${r.id}">${esc(r.answers.firstName)} ${esc(r.answers.lastName)}</button>${r.duplicateOf ? ' <span class="tag warn" title="Same name and birth date as another sign-up">possible duplicate</span>' : ''}</td>
            <td>${esc(r.answers.ward)}</td>
            <td>${esc(r.answers.parentName)}<br><span class="hint">${esc(r.answers.parentPhone)}</span></td>
            <td class="nowrap">${fmt(r.submittedAt)}</td>
            <td>${r.status === 'pending' ? '<span class="tag">pending</span>' : r.status === 'approved' ? '<span class="tag ok">approved</span>' : '<span class="tag warn">not accepted</span>'}</td>
            <td class="nowrap">${r.status === 'pending' ? `<button class="small primary" data-approve="${r.id}">Approve</button> <button class="small" data-reject="${r.id}">Don't accept</button>` : ''}</td>
          </tr>
          ${X.openSignup === r.id ? `<tr class="expanded"><td colspan="6">${answersHtml(r)}</td></tr>` : ''}`).join('')}
        </tbody></table>` : `<p class="hint">No ${X.signupFilter === 'all' ? '' : X.signupFilter + ' '}sign-ups.</p>`}
    </div>`;
}

function answersHtml(r) {
  const esc = H.esc;
  const form = H.state().form || [];
  const rows = [];
  for (const f of form) {
    if (f.type === 'heading') { rows.push(`<dt class="sect">${esc(f.label)}</dt>`); continue; }
    const v = r.answers[f.key];
    if (v === undefined || v === '' || v === false && f.type !== 'agree') continue;
    rows.push(`<dt>${esc(f.label.length > 60 ? f.label.slice(0, 58) + '…' : f.label)}</dt><dd>${v === true ? 'Yes' : v === false ? 'No' : esc(v)}</dd>`);
  }
  rows.push(`<dt>Signed by</dt><dd>${esc(r.signedBy)} · ${fmt(r.signedAt)}</dd>`);
  if (r.decidedBy) rows.push(`<dt>${r.status === 'approved' ? 'Approved' : 'Not accepted'} by</dt><dd>${esc(r.decidedBy)} · ${fmt(r.decidedAt)}${r.reason ? ` · ${esc(r.reason)}` : ''}</dd>`);
  return `<dl class="answers">${rows.join('')}</dl>`;
}

// ================================================================ Users

export function renderUsers(root) {
  const esc = H.esc, S = H.state();
  if (!X.users && !X.usersError) {
    root.innerHTML = '<div class="panel"><p class="hint">Loading users…</p></div>';
    H.api('GET', '/api/users').then(u => { X.users = u; H.rerender(); }).catch(e => { X.usersError = e.message; H.rerender(); });
    return;
  }
  const roleBoxes = (u) => S.roles.map(r => `<label class="nowrap"><input type="checkbox" data-user-role="${esc(u.username)}" value="${r.id}"${u.roles.includes(r.id) ? ' checked' : ''}> ${r.label}</label>`).join(' ');
  root.innerHTML = `
    <div class="two">
      <div class="panel">
        <h3>Invite someone</h3>
        <form id="invite-user" class="stack">
          <input name="email" type="email" placeholder="Email" required>
          <input name="name" placeholder="Name">
          <div class="row">${S.roles.map(r => `<label class="nowrap"><input type="checkbox" name="roles" value="${r.id}"${r.id === 'planner' ? ' checked' : ''}> ${r.label}</label>`).join(' ')}</div>
          <button class="primary">Send invite</button>
        </form>
        <p class="hint">They get an email with a temporary password and choose their own on first sign-in. Leaders also need the same email on their People entry, so they see their own team.</p>
      </div>
      <div class="panel">
        <h3>What each role can do</h3>
        <dl class="answers">
          <dt>Admin</dt><dd>Everything: users, event settings, deleting data, the camp laptop</dd>
          <dt>Planner</dt><dd>Journeys, places, media, teams, cards. Sees names, ward, age and team, not private details</dd>
          <dt>Registrar</dt><dd>Sign-ups and full participant details (contacts, health, permission)</dd>
          <dt>Leader</dt><dd>Read-only. Sees private details only for their own team</dd>
        </dl>
      </div>
    </div>
    <div class="panel">
      <div class="row" style="justify-content:space-between"><h3>${X.users ? X.users.length : ''} users</h3><button class="small" id="users-reload">Reload</button></div>
      ${X.usersError ? `<p class="error-text">${esc(X.usersError)}</p>` : `<table>
        <thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th></th></tr></thead>
        <tbody>${X.users.map(u => `
          <tr class="${u.enabled ? '' : 'muted'}">
            <td>${esc(u.name)}</td><td>${esc(u.email)}</td>
            <td>${roleBoxes(u)}</td>
            <td>${!u.enabled ? 'Disabled' : u.status === 'FORCE_CHANGE_PASSWORD' ? 'Invited' : 'Active'}</td>
            <td class="nowrap">
              ${u.status === 'FORCE_CHANGE_PASSWORD' ? `<button class="small" data-user-resend="${esc(u.username)}">Resend invite</button>` : ''}
              <button class="small" data-user-enable="${esc(u.username)}" data-on="${u.enabled ? '0' : '1'}">${u.enabled ? 'Disable' : 'Enable'}</button>
              <button class="small danger" data-user-del="${esc(u.username)}" title="Delete">✕</button>
            </td>
          </tr>`).join('')}</tbody></table>`}
    </div>`;
}

const reloadUsers = async () => { X.users = null; X.usersError = ''; H.rerender(); };

// ================================================================ Settings panels

export function renderAdminPanels(root) {
  const S = H.state(), esc = H.esc;
  const e = S.settings.event || {};
  const local = S.mode === 'local';
  root.innerHTML = `
    <div class="two">
      <div class="panel">
        <h3>Event</h3>
        <form id="event-form" class="stack">
          <label>Name <input name="name" value="${esc(e.name)}" placeholder="e.g. Covenant Path"></label>
          <label>Tagline <input name="tagline" value="${esc(e.tagline)}" placeholder="e.g. Make promises · Keep promises"></label>
          <div class="row">
            <label class="grow">Dates shown <input name="dates" value="${esc(e.dates)}" placeholder="July 12–15, 2027"></label>
            <label>First day <input name="startDate" type="date" value="${esc(e.startDate || '')}"></label>
          </div>
          <label>Location <input name="location" value="${esc(e.location)}"></label>
          <label>Sign-up page message <textarea name="intro">${esc(e.intro)}</textarea></label>
          <div class="row">
            <label>Colour <input name="color" type="color" value="${esc(e.color || '#B98F3E')}"></label>
            <label class="nowrap"><input name="registrationOpen" type="checkbox"${e.registrationOpen ? ' checked' : ''}> Sign-up form is open</label>
          </div>
          <button class="primary">Save event</button>
        </form>
        <p class="hint">The theme can change any time: these settings feed the sign-up page and the header. Ages on sign-ups are worked out for the first day.</p>
      </div>
      <div class="panel" id="camp-panel">${local ? laptopCampHtml() : cloudCampHtml()}</div>
    </div>
    ${local ? `<div class="panel" id="codes-panel">${codesHtml()}</div>` : ''}`;
  if (!X.camp) loadCamp();
}

async function loadCamp() {
  try {
    if (H.state().mode === 'local') {
      const [link, codes] = await Promise.all([H.api('GET', '/api/camp/link'), H.api('GET', '/api/local/codes')]);
      X.camp = { link, codes };
    } else {
      X.camp = await H.api('GET', '/api/camp/status');
    }
  } catch (e) { X.camp = { error: e.message }; }
  if (H.state() && document.getElementById('camp-panel')) H.rerender();
}

function cloudCampHtml() {
  const esc = H.esc;
  if (!X.camp) return '<h3>Camp laptop</h3><p class="hint">Loading…</p>';
  if (X.camp.error) return `<h3>Camp laptop</h3><p class="error-text">${esc(X.camp.error)}</p>`;
  const { lock, keys } = X.camp;
  return `
    <h3>Camp laptop</h3>
    <p class="hint">Before camp, the laptop downloads everything and this cloud copy becomes read-only, so all changes happen on the laptop (it works with no internet). After camp it uploads, and this copy opens again.</p>
    ${lock ? `<div class="result show bad">Checked out to <strong>${esc(lock.laptop || 'a laptop')}</strong> since ${fmt(lock.at)}.<br>
      <button class="small" id="camp-unlock">Unlock without the laptop</button> <span class="hint">Only if the laptop is lost or broken: its camp changes won't come back.</span></div>`
      : '<div class="result show good">Not checked out. This is the live copy.</div>'}
    <h4>Sync keys</h4>
    <p class="hint">The laptop needs a key to download and upload. Create one, then paste it into the laptop's Settings. Keys last 30 days.</p>
    ${X.newKey ? `<div class="result show good">New key (shown once, copy it now):<br><code class="mono selectable">${esc(X.newKey)}</code><br>Cloud address: <code class="mono selectable">${esc(location.origin)}</code></div>` : ''}
    <div class="row"><input id="key-label" placeholder="Which laptop? e.g. HP laptop"><button class="small primary" id="key-create">Create key</button></div>
    ${keys.length ? `<table><tbody>${keys.map(k => `<tr class="${k.expired ? 'muted' : ''}"><td>${esc(k.label || k.id)}</td><td class="hint">by ${esc(k.createdBy)}, ${k.expired ? 'expired' : `until ${fmt(k.expiresAt)}`}</td><td><button class="small danger" data-key-del="${esc(k.id)}">Remove</button></td></tr>`).join('')}</tbody></table>` : ''}`;
}

function laptopCampHtml() {
  const esc = H.esc;
  if (!X.camp) return '<h3>Cloud</h3><p class="hint">Loading…</p>';
  if (X.camp.error) return `<h3>Cloud</h3><p class="error-text">${esc(X.camp.error)}</p>`;
  const l = X.camp.link;
  return `
    <h3>Cloud</h3>
    <p class="hint">Connect this laptop to the cloud manager. An Admin creates a sync key in the cloud (Settings → Camp laptop).</p>
    <form id="link-form" class="stack">
      <label>Cloud address <input name="cloudUrl" value="${esc(l.cloudUrl || '')}" placeholder="https://d123abc.cloudfront.net"></label>
      <label>Sync key <input name="key" type="password" placeholder="${l.hasKey ? 'saved (paste a new one to replace it)' : 'lhk_…'}" autocomplete="off"></label>
      <button class="small">Save</button>
    </form>
    ${l.lockId
      ? `<div class="result show good">This laptop has the camp copy (downloaded ${fmt(l.checkedOutAt)}). Edit freely here; upload when camp is over.</div>
         <button class="primary" id="camp-upload">Upload after camp</button>`
      : `<button class="primary" id="camp-download"${l.cloudUrl && l.hasKey ? '' : ' disabled'}>Download for camp</button>
         <p class="hint">Replaces what's on this laptop with the cloud copy (a backup is kept), fetches the Journey media, and makes the cloud read-only until you upload.</p>
         <details class="hint"><summary>First-time setup: move this laptop's data into the cloud</summary>
           <p>Use this once, to start the cloud from what's already on this laptop (people, teams, cards, places, Journeys and media). It replaces whatever the cloud has.</p>
           <button class="small" id="camp-seed"${l.cloudUrl && l.hasKey ? '' : ' disabled'}>Copy this laptop to the cloud</button>
         </details>`}
    ${l.lastUploadAt ? `<p class="hint">Last upload ${fmt(l.lastUploadAt)}.</p>` : ''}
    <div class="result" id="camp-result"></div>`;
}

function codesHtml() {
  const S = H.state(), esc = H.esc;
  const codes = X.camp?.codes || {};
  return `
    <h3>Sign-in codes for phones and iPads</h3>
    <p class="hint">Whoever uses this laptop is an Admin. Other devices on the camp Wi-Fi sign in with their email and one of these codes, which decides their role. Leaders see their own team (their email must be on their People entry).</p>
    <table><tbody>${S.roles.map(r => `
      <tr><td>${r.label}</td><td>${codes[r.id] ? '<span class="tag ok">set</span>' : '<span class="hint">none</span>'}</td>
        <td><input type="password" id="code-${r.id}" placeholder="New code (6+ characters)" autocomplete="new-password"></td>
        <td class="nowrap"><button class="small" data-code-set="${r.id}">Set</button>${codes[r.id] ? ` <button class="small" data-code-clear="${r.id}">Remove</button>` : ''}</td></tr>`).join('')}
    </tbody></table>`;
}

// ================================================================ Person details

export function personDialog(pid) {
  const S = H.state(), esc = H.esc;
  const p = S.people.find(x => x.id === pid);
  if (!p) return;
  const form = S.form || [];
  const canEdit = H.can('people');
  const canSee = H.can('private') || (S.me.teamId && p.teamId === S.me.teamId);
  const rows = [];
  for (const f of form) {
    if (f.type === 'heading') { rows.push(`<h4>${esc(f.label)}</h4>`); continue; }
    if (['firstName', 'lastName', 'ward'].includes(f.key)) continue;
    const src = f.private ? p.private : p.profile;
    if (f.private && !canSee) continue;
    const v = src?.[f.key];
    if (!canEdit) { if (v !== undefined && v !== '') rows.push(`<p><span class="hint">${esc(f.label.split('(')[0])}</span><br>${v === true ? 'Yes' : esc(v)}</p>`); continue; }
    if (['agree', 'signature', 'checkbox'].includes(f.type)) { if (v !== undefined) rows.push(`<p><span class="hint">${esc(f.label.split('(')[0])}</span><br>${v === true ? 'Yes' : esc(v)}</p>`); continue; }
    const name = `${f.private ? 'private' : 'profile'}.${f.key}`;
    const input = f.type === 'textarea' ? `<textarea name="${name}">${esc(v ?? '')}</textarea>`
      : f.options ? `<select name="${name}"><option value=""></option>${f.options.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input name="${name}" type="${f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}" value="${esc(v ?? '')}">`;
    rows.push(`<label>${esc(f.label.split('(')[0])} ${input}</label>`);
  }
  if (canSee && p.private?.signedBy) rows.push(`<p class="hint">Permission signed by ${esc(p.private.signedBy)} on ${fmt(p.private.signedAt)}</p>`);
  const team = S.teams.find(t => t.id === p.teamId);
  const d = document.getElementById('dialog');
  d.innerHTML = `
    <form method="dialog" id="person-form" data-pid="${p.id}" class="stack">
      <div class="row" style="justify-content:space-between"><h3>${esc(p.name)}</h3><button value="close" class="small">Close</button></div>
      <p class="hint">${p.role === 'leader' ? 'Leader' : `Youth${p.age ? `, ${p.age}` : ''}`}${p.ward ? ` · ${esc(p.ward)}` : ''}${team ? ` · ${esc(team.name)}` : ''}</p>
      ${!canSee ? '<p class="hint">Contact and health details are only shown to Registrars, Admins and this person\'s team leaders.</p>' : ''}
      ${rows.join('') || '<p class="hint">No details yet.</p>'}
      ${canEdit ? '<button class="primary" value="save">Save details</button>' : ''}
    </form>`;
  d.showModal();
}

// ================================================================ Media (cloud)

/**
 * Pictures for the balls: shrink to fit 600 px, turn upright (phone EXIF), and
 * save as baseline JPEG, which the ball's hardware decoder needs. Other files
 * pass through untouched. A PNG/GIF/WebP comes back renamed to .jpg.
 */
const BALL_IMAGE_MAX = 600;
async function ballImage(file) {
  if (!/^image\/(jpeg|png|gif|webp)$/i.test(file.type) || typeof createImageBitmap !== 'function') return file;
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return file; }
  const k = Math.min(1, BALL_IMAGE_MAX / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);             // transparent PNG areas become black, like the screen
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
  if (!blob) return file;
  const name = /\.jpe?g$/i.test(file.name) ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg';
  return new File([blob], name, { type: 'image/jpeg' });
}

/**
 * Videos for the balls: frames as JPEG (12 per second) packed into one .lmv file,
 * plus the soundtrack as 22 kHz mono WAV. Each frame is cut and sized for the round
 * screen as chosen on upload (Fill / Balanced / Whole picture, see shared/framing.js);
 * the ball shows it centred. The ball's hardware decodes the JPEGs; see the
 * firmware's video.c for the layout. Returns [lmv, wav?] Files.
 */
const VIDEO_FPS = 12, VIDEO_MAX_S = 180, VIDEO_RATE = 22050;
export async function ballVideo(file, progress, choice = { framing: 'balanced', position: 'centre' }) {
  const base = file.name.replace(/\.[^.]+$/, '');
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('this browser can\'t open that video')); });
    const dur = Math.min(v.duration || 0, VIDEO_MAX_S);
    if (!dur) throw new Error('the video has no length');
    const r = frameRect(v.videoWidth, v.videoHeight, choice.framing, choice.position);
    const w = r.w, h = r.h;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const n = Math.max(1, Math.ceil(dur * VIDEO_FPS));
    const frames = [];
    for (let i = 0; i < n; i++) {
      const t = Math.min(dur - 0.001, i / VIDEO_FPS);
      await new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 1500); });
      g.drawImage(v, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
      const b = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.72));
      frames.push(new Uint8Array(await b.arrayBuffer()));
      if (i % 24 === 0) progress?.(Math.round(i * 100 / n));
    }
    // .lmv: 32-byte header, index (offset, size) per frame, then the JPEGs
    const indexOff = 32, dataOff = indexOff + n * 8;
    const total = dataOff + frames.reduce((a, f) => a + f.length, 0);
    const out = new Uint8Array(total), dv = new DataView(out.buffer);
    out.set([76, 77, 86, 49], 0);                           // "LMV1"
    dv.setUint16(4, w, true); dv.setUint16(6, h, true); dv.setUint16(8, VIDEO_FPS, true);
    dv.setUint32(12, n, true); dv.setUint32(16, Math.round(dur * 1000), true); dv.setUint32(20, indexOff, true);
    out[24] = FRAMING_CODE[choice.framing] || 0; out[25] = POSITION_CODE[choice.position] ?? 1;   // the ball ignores these
    let off = dataOff;
    frames.forEach((f, i) => { dv.setUint32(indexOff + i * 8, off, true); dv.setUint32(indexOff + i * 8 + 4, f.length, true); out.set(f, off); off += f.length; });
    const files = [new File([out], `${base}.lmv`, { type: 'application/octet-stream' })];
    // soundtrack (a silent video simply has none)
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const buf = await ac.decodeAudioData(await file.arrayBuffer());
      ac.close?.();
      const len = Math.ceil(Math.min(buf.duration, dur) * VIDEO_RATE);
      const oc = new OfflineAudioContext(1, len, VIDEO_RATE);
      const src = oc.createBufferSource(); src.buffer = buf; src.connect(oc.destination); src.start();
      const pcm = (await oc.startRendering()).getChannelData(0);
      const wav = new DataView(new ArrayBuffer(44 + pcm.length * 2));
      const str = (o, s) => [...s].forEach((ch, i) => wav.setUint8(o + i, ch.charCodeAt(0)));
      str(0, 'RIFF'); wav.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt ');
      wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
      wav.setUint32(24, VIDEO_RATE, true); wav.setUint32(28, VIDEO_RATE * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
      str(36, 'data'); wav.setUint32(40, pcm.length * 2, true);
      for (let i = 0; i < pcm.length; i++) wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
      files.push(new File([wav.buffer], `${base}.lmv.wav`, { type: 'audio/wav' }));
    } catch { /* no soundtrack */ }
    return files;
  } finally { URL.revokeObjectURL(url); }
}

const isVideo = (f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name);

async function putMedia(folder, f) {
  H.toast(`Uploading ${f.name}…`);
  const { url } = await H.api('POST', `/api/media/${encodeURIComponent(folder)}/upload-url`, { name: f.name, type: f.type });
  const res = await fetch(url, { method: 'PUT', body: f, headers: f.type ? { 'Content-Type': f.type } : {} });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
  await H.api('POST', `/api/media/${encodeURIComponent(folder)}/uploaded`, { name: f.name });
}

/** Convert a video for the balls with the chosen framing and upload the ball copy. */
async function makeBallCopy(folder, orig, choice) {
  H.toast(`Preparing ${orig.name} for the balls… (keep this tab open)`);
  const extra = await ballVideo(orig, p => H.toast(`Preparing ${orig.name}: ${p}%`), choice);
  for (const f of extra) await putMedia(folder, f);
  if (extra.length < 2) H.toast(`${orig.name}: no soundtrack could be made in this browser, so the ball will play it silent. If it has sound, upload it again from Chrome on a computer.`, true);
}

export async function uploadMedia(input) {
  const folder = input.dataset.folder;
  const files = [...input.files];
  input.value = '';
  if (!folder) return H.toast('Set the Journey\'s media folder name first, and save', true);
  let done = 0;
  for (const orig of files) {
    try {
      if (isVideo(orig)) {
        const choice = await chooseFraming(orig);
        if (!choice) continue;                             // cancelled
        await putMedia(folder, orig);                      // the original: kept for previews and re-framing
        await makeBallCopy(folder, orig, choice);
        done++;
        continue;
      }
      const f = await ballImage(orig);
      if (f !== orig && f.name !== orig.name) H.toast(`${orig.name} is saved as ${f.name} (the balls show JPEG)`);
      await putMedia(folder, f);
      done++;
    } catch (e) { H.toast(`${orig.name}: ${e.message}`, true); }
  }
  if (done) { H.toast(`Uploaded ${done} file${done > 1 ? 's' : ''}`); document.dispatchEvent(new CustomEvent('media-uploaded')); }
}

/** Re-frame a clip that's already uploaded: fetch its kept original and convert again. */
export async function reframeMedia(folder, name) {
  try {
    H.toast(`Opening ${name}…`);
    const { url } = await H.api('GET', `/api/media/${encodeURIComponent(folder)}/${encodeURIComponent(name)}`);
    const current = await currentFraming(folder, name);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`couldn't fetch the original (${res.status})`);
    const blob = await res.blob();
    const orig = new File([blob], name, { type: blob.type || 'video/mp4' });
    const choice = await chooseFraming(orig, current);
    if (!choice) return;
    await makeBallCopy(folder, orig, choice);
    H.toast(`${name}: new ball copy saved (${FRAMINGS[choice.framing].label})`);
    document.dispatchEvent(new CustomEvent('media-uploaded'));
  } catch (e) { H.toast(`${name}: ${e.message}`, true); }
}

/** What the clip's ball copy was made with, read from the first bytes of its .lmv. */
async function currentFraming(folder, name) {
  try {
    const lmv = name.replace(/\.[^.]+$/, '') + '.lmv';
    const { url } = await H.api('GET', `/api/media/${encodeURIComponent(folder)}/${encodeURIComponent(lmv)}`);
    const res = await fetch(url, { headers: { Range: 'bytes=0-31' } });
    if (!res.ok) return null;
    const b = new Uint8Array(await res.arrayBuffer());
    const framing = Object.keys(FRAMING_CODE).find(k => FRAMING_CODE[k] === b[24]);
    const position = Object.keys(POSITION_CODE).find(k => POSITION_CODE[k] === b[25]);
    return framing ? { framing, position: position || 'centre' } : { old: true };
  } catch { return null; }
}

// ---------------------------------------------------------------- framing dialog

const LAST = 'liahona.framing';
const PREVIEW = 220;                                         // canvas size of each round preview

/**
 * Ask how a video should be framed on the round screen. Shows the three choices as
 * round previews from one frame (scrub to pick the frame). Resolves {framing, position}
 * or null if cancelled.
 */
export function chooseFraming(file, current = null) {
  const esc = H.esc;
  let pick;
  try { pick = JSON.parse(localStorage.getItem(LAST)) || {}; } catch { pick = {}; }
  if (current?.framing) pick = { ...current };
  pick.framing = FRAMINGS[pick.framing] ? pick.framing : 'balanced';
  pick.position = ['start', 'centre', 'end'].includes(pick.position) ? pick.position : 'centre';

  const url = URL.createObjectURL(file);
  const d = document.getElementById('dialog');
  d.innerHTML = `
    <div class="framing">
      <div class="row" style="justify-content:space-between"><h3>How should “${esc(file.name)}” look on the ball?</h3></div>
      ${current?.old ? '<p class="hint">Its ball copy was made the old way (shrunk to fit 560 px). Pick a framing to make a new one.</p>'
        : current?.framing ? `<p class="hint">Its ball copy now uses <strong>${FRAMINGS[current.framing].label}</strong>.</p>` : ''}
      <div class="framing-choices">
        ${Object.entries(FRAMINGS).map(([k, f]) => `
          <label class="framing-choice" data-fr="${k}">
            <canvas width="${PREVIEW}" height="${PREVIEW}" data-canvas="${k}"></canvas>
            <span><input type="radio" name="framing" value="${k}"${k === pick.framing ? ' checked' : ''}> <strong>${f.label}</strong></span>
            <span class="hint">${f.help}</span>
            <span class="hint" data-size="${k}"></span>
          </label>`).join('')}
      </div>
      <div class="row framing-pos" id="fr-pos">
        <span class="hint" id="fr-pos-label">Keep the</span>
        ${['start', 'centre', 'end'].map(p => `<button type="button" class="small" data-pos="${p}"></button>`).join('')}
      </div>
      <label class="framing-scrub"><span class="hint">Preview at <span id="fr-time">0:00</span></span>
        <input type="range" id="fr-scrub" min="0" max="1" step="0.1" value="0"></label>
      <p class="hint" id="fr-note"></p>
      <div class="row" style="justify-content:flex-end">
        <button type="button" class="small" id="fr-cancel">Cancel</button>
        <button type="button" class="primary" id="fr-ok" disabled>Make the ball copy</button>
      </div>
    </div>`;

  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  const $d = (sel) => d.querySelector(sel);
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  function draw() {
    if (!v.videoWidth) return;
    for (const k of Object.keys(FRAMINGS)) {
      const c = $d(`[data-canvas="${k}"]`), g = c.getContext('2d');
      const r = frameRect(v.videoWidth, v.videoHeight, k, pick.position);
      const s = PREVIEW / 720;
      g.fillStyle = '#000'; g.fillRect(0, 0, PREVIEW, PREVIEW);
      g.drawImage(v, r.sx, r.sy, r.sw, r.sh, (720 - r.w) / 2 * s, (720 - r.h) / 2 * s, r.w * s, r.h * s);
      $d(`[data-size="${k}"]`).textContent = `${r.w} × ${r.h}${r.cropped ? '' : ', nothing cut'}`;
    }
    const r = frameRect(v.videoWidth, v.videoHeight, pick.framing, pick.position);
    const tall = v.videoHeight > v.videoWidth;
    const names = tall ? { start: 'Top', centre: 'Middle', end: 'Bottom' } : { start: 'Left', centre: 'Centre', end: 'Right' };
    $d('#fr-pos').hidden = !r.cropped;
    for (const b of d.querySelectorAll('[data-pos]')) {
      b.textContent = names[b.dataset.pos];
      b.classList.toggle('primary', b.dataset.pos === pick.position);
    }
    $d('#fr-pos-label').textContent = tall ? 'Keep the' : 'Keep the';
    for (const el of d.querySelectorAll('.framing-choice')) el.classList.toggle('on', el.dataset.fr === pick.framing);
    const mins = Math.min(v.duration || 0, VIDEO_MAX_S) / 60;
    const mbPerMin = (r.w * r.h) / (720 * 720) * 45;          // rough: a full 720 frame ~65 KB at 12 fps
    $d('#fr-note').textContent = `Roughly ${Math.max(1, Math.round(mbPerMin * mins))} MB on the ball${v.duration > VIDEO_MAX_S ? `; only the first ${VIDEO_MAX_S / 60} minutes are used` : ''}.`;
  }

  return new Promise((resolve) => {
    let result = null;
    const live = new AbortController();                       // the dialog element is shared: drop our listeners on close
    const signal = live.signal;
    const finish = () => { live.abort(); URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); resolve(result); };
    d.addEventListener('close', finish, { once: true });

    v.addEventListener('loadeddata', () => {
      const scrub = $d('#fr-scrub');
      scrub.max = String(Math.max(0.1, (v.duration || 1) - 0.1));
      const start = Math.min((v.duration || 0) * 0.25, 20);
      scrub.value = String(start);
      v.currentTime = start;
      $d('#fr-ok').disabled = false;
    }, { once: true });
    v.addEventListener('seeked', () => { $d('#fr-time').textContent = mmss(v.currentTime); draw(); });
    v.addEventListener('error', () => { $d('#fr-note').textContent = 'This browser can\'t open that video. Try Chrome on a computer.'; });

    d.addEventListener('input', (ev) => {
      ev.stopPropagation();
      if (ev.target.id === 'fr-scrub') v.currentTime = Number(ev.target.value);
      if (ev.target.name === 'framing') { pick.framing = ev.target.value; draw(); }
    }, { signal });
    d.addEventListener('change', (ev) => ev.stopPropagation(), { signal });   // keep the page's own handlers out of it
    d.addEventListener('click', (ev) => {
      const t = ev.target.closest('button');
      if (!t) return;
      if (t.dataset.pos) { pick.position = t.dataset.pos; draw(); }
      if (t.id === 'fr-cancel') d.close();
      if (t.id === 'fr-ok') {
        result = { framing: pick.framing, position: pick.position };
        try { localStorage.setItem(LAST, JSON.stringify(result)); } catch { /* private mode */ }
        d.close();
      }
    }, { signal });
    d.showModal();
  });
}

// ================================================================ Events

export async function extraClick(t) {
  const S = H.state();
  if (t.dataset.reframe) { await reframeMedia(t.dataset.folder, t.dataset.reframe); return true; }
  if (t.dataset.sfilter) { X.signupFilter = t.dataset.sfilter; H.rerender(); return true; }
  if (t.dataset.signup) { X.openSignup = X.openSignup === t.dataset.signup ? null : t.dataset.signup; H.rerender(); return true; }
  if (t.dataset.approve) {
    await H.act(() => H.api('POST', `/api/registrations/${t.dataset.approve}/approve`), r => `${r.person.name} added to People`).catch(() => {});
    return true;
  }
  if (t.dataset.reject) {
    const reason = prompt('Not accepting this sign-up. Reason (optional, only leaders see it):');
    if (reason === null) return true;
    await H.act(() => H.api('POST', `/api/registrations/${t.dataset.reject}/reject`, { reason }), 'Marked as not accepted').catch(() => {});
    return true;
  }

  // users
  if (t.id === 'users-reload') { await reloadUsers(); return true; }
  if (t.dataset.userEnable) {
    await H.api('PATCH', `/api/users/${encodeURIComponent(t.dataset.userEnable)}`, { enabled: t.dataset.on === '1' }).catch(e => H.toast(e.message, true));
    await reloadUsers(); return true;
  }
  if (t.dataset.userResend) {
    await H.api('PATCH', `/api/users/${encodeURIComponent(t.dataset.userResend)}`, { resendInvite: true }).then(() => H.toast('Invite sent again')).catch(e => H.toast(e.message, true));
    return true;
  }
  if (t.dataset.userDel) {
    if (!confirm(`Delete the account for ${t.dataset.userDel}? They won't be able to sign in.`)) return true;
    await H.api('DELETE', `/api/users/${encodeURIComponent(t.dataset.userDel)}`).catch(e => H.toast(e.message, true));
    await reloadUsers(); return true;
  }

  // camp: cloud
  if (t.id === 'key-create') {
    const r = await H.api('POST', '/api/camp/keys', { label: $('#key-label').value }).catch(e => { H.toast(e.message, true); });
    if (r) { X.newKey = r.key; X.camp = null; await loadCamp(); }
    return true;
  }
  if (t.dataset.keyDel) { X.camp = await H.api('DELETE', `/api/camp/keys/${t.dataset.keyDel}`); X.newKey = null; H.rerender(); return true; }
  if (t.id === 'camp-unlock') {
    if (!confirm('Unlock the cloud copy without the laptop? Anything changed on the laptop at camp will NOT come back if you do this.')) return true;
    X.camp = await H.api('POST', '/api/camp/unlock'); await H.refresh(); return true;
  }

  // camp: laptop
  if (t.id === 'camp-seed') {
    if (!confirm('Copy everything on this laptop to the cloud? Whatever the cloud has now is replaced (it stays in the cloud history).')) return true;
    const out = $('#camp-result');
    out.className = 'result show'; out.textContent = 'Copying… media can take a few minutes.';
    try {
      const r = await H.api('POST', '/api/camp/upload', { force: true });
      out.className = `result show ${r.mediaFailed.length ? 'bad' : 'good'}`;
      out.innerHTML = `Done: ${r.journeys} Journeys and ${r.mediaUploaded} media files copied. Open the cloud address to check.${r.mediaFailed.length ? `<br>Failed: ${H.esc(r.mediaFailed.join(', '))}` : ''}`;
      X.camp = null;
    } catch (e) { out.className = 'result show bad'; out.textContent = e.message; }
    return true;
  }
  if (t.id === 'camp-download' || t.id === 'camp-upload') {
    const down = t.id === 'camp-download';
    if (down && !confirm('Download the cloud copy onto this laptop? What\'s on the laptop now is replaced (a backup is kept), and the cloud becomes read-only until you upload.')) return true;
    if (!down && !confirm('Upload this laptop\'s copy to the cloud? It becomes the cloud copy (earlier versions are kept in the cloud history).')) return true;
    const out = $('#camp-result');
    t.disabled = true;
    out.className = 'result show'; out.textContent = down ? 'Downloading… media can take a few minutes.' : 'Uploading…';
    try {
      const r = await H.api('POST', down ? '/api/camp/download' : '/api/camp/upload', {});
      out.className = `result show ${(r.mediaFailed || []).length ? 'bad' : 'good'}`;
      out.innerHTML = down
        ? `Done: ${r.files} files, ${r.mediaFetched} media downloaded (${r.mediaAlreadyHere} already here).${r.mediaFailed.length ? `<br>Failed: ${H.esc(r.mediaFailed.join(', '))}` : ''}`
        : `Done. The cloud is editable again.${r.keptSignups ? ` ${r.keptSignups} sign-up(s) that arrived during camp were kept.` : ''} ${r.mediaUploaded} new media file(s) uploaded.${r.mediaFailed.length ? `<br>Failed: ${H.esc(r.mediaFailed.join(', '))}` : ''}`;
      X.camp = null;
      await H.refresh();
    } catch (e) {
      out.className = 'result show bad';
      out.textContent = e.message;
      if (e.status === 409 && down && e.data?.lock && confirm(`${e.message}\n\nTake it over anyway? Changes on the other laptop would be lost.`)) {
        await H.api('POST', '/api/camp/download', { force: true }).then(() => { X.camp = null; return H.refresh(); }).catch(err => H.toast(err.message, true));
      }
    } finally { t.disabled = false; }
    return true;
  }
  if (t.dataset.codeSet || t.dataset.codeClear) {
    const role = t.dataset.codeSet || t.dataset.codeClear;
    const code = t.dataset.codeSet ? $(`#code-${role}`).value : '';
    try { X.camp.codes = await H.api('PUT', '/api/local/codes', { role, code }); H.toast(code ? 'Code set' : 'Code removed'); H.rerender(); }
    catch (e) { H.toast(e.message, true); }
    return true;
  }
  void S;
  return false;
}

export function extraChange(el) {
  if (el.dataset.userRole) {
    const username = el.dataset.userRole;
    const roles = [...document.querySelectorAll(`input[data-user-role="${CSS.escape(username)}"]:checked`)].map(i => i.value);
    H.api('PATCH', `/api/users/${encodeURIComponent(username)}`, { roles }).then(() => H.toast('Roles saved')).catch(e => { H.toast(e.message, true); reloadUsers(); });
    return true;
  }
  return false;
}

export function extraSubmit(ev) {
  const f = ev.target;
  if (f.id === 'invite-user') {
    ev.preventDefault();
    const fd = new FormData(f);
    const body = { email: fd.get('email'), name: fd.get('name'), roles: fd.getAll('roles') };
    H.api('POST', '/api/users', body).then(() => { H.toast(`Invite sent to ${body.email}`); reloadUsers(); }).catch(e => H.toast(e.message, true));
    return true;
  }
  if (f.id === 'event-form') {
    ev.preventDefault();
    const fd = new FormData(f);
    const body = Object.fromEntries(fd.entries());
    body.registrationOpen = fd.has('registrationOpen');
    H.act(() => H.api('PATCH', '/api/event', body), 'Event saved').catch(() => {});
    return true;
  }
  if (f.id === 'link-form') {
    ev.preventDefault();
    const fd = Object.fromEntries(new FormData(f).entries());
    if (!fd.key) delete fd.key;
    H.api('PUT', '/api/camp/link', fd).then(link => { X.camp.link = link; H.toast('Saved'); H.rerender(); }).catch(e => H.toast(e.message, true));
    return true;
  }
  if (f.id === 'person-form') {
    if (ev.submitter?.value !== 'save') return false;
    ev.preventDefault();
    const body = { profile: {}, private: {} };
    for (const [k, v] of new FormData(f).entries()) {
      const [group, key] = k.split('.');
      body[group][key] = v;
    }
    H.act(() => H.api('PATCH', `/api/people/${f.dataset.pid}`, body), 'Details saved').then(() => document.getElementById('dialog').close()).catch(() => {});
    return true;
  }
  return false;
}
