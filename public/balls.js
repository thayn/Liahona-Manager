// Settings → Balls over Wi-Fi: which Journey the balls get, the ball key, the
// wifi.json for each ball's SD card, and the firmware the balls install.
// The balls fetch all of this themselves when the Field dashboard sends Update.

let H;   // helpers from app.js: api, toast, esc, can
export function initBalls(helpers) { H = helpers; }

const kb = (n) => n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.round(n / 1024)} KB`;

export async function renderBalls(root) {
  const { esc, can } = H;
  root.innerHTML = '<div class="panel"><h3>Balls over Wi-Fi</h3><p class="muted">Loading…</p></div>';
  let ball, journeys;
  try {
    [ball, journeys] = await Promise.all([H.api('GET', '/api/ball'), H.api('GET', '/api/journeys')]);
  } catch (e) {
    root.innerHTML = `<div class="panel"><h3>Balls over Wi-Fi</h3><p class="bad-text">${esc(e.message)}</p></div>`;
    return;
  }
  const admin = can('admin');
  const boards = ball.boards || [{ project: 'liahona_fw', label: '4C board (175 mm ball)', firmware: ball.firmware }];
  root.innerHTML = `
    <div class="panel">
      <h3>Balls over Wi-Fi</h3>
      <p class="hint">Press <strong>Update</strong> on the Field tab and each ball joins Wi-Fi, downloads the Journey, roster and audio below, and installs new firmware if there is one. It reports back over the radio.</p>
      <div class="row">
        <label class="grow">Journey on the balls
          <select id="ball-journey">
            <option value="">None yet</option>
            ${journeys.map(j => `<option value="${esc(j.id)}"${j.id === ball.journeyId ? ' selected' : ''}>${esc(j.title || j.id)}</option>`).join('')}
          </select>
        </label>
      </div>
      <p class="hint">Audio, pictures and clips in the Journey's media folder go too.</p>
      <div class="row">
        <button class="small" id="ball-sd-zip"${ball.journeyId ? '' : ' disabled'}>Download for SD card (.zip)</button>
      </div>
      <p class="hint">Everything a ball would download over Wi-Fi, in one zip: unzip it onto the card so <span class="mono">liahona/journey.json</span> lands in the card's <span class="mono">liahona</span> folder. Keep the card's own <span class="mono">wifi.json</span> and <span class="mono">ball_id.txt</span>.</p>

      <h4>Firmware</h4>
      <p class="hint">Each board needs its own build. Upload either one here: the Manager tells them apart, and a ball only ever gets the build for its own board.</p>
      ${boards.map(bd => `<p><strong>${esc(bd.label)}</strong>: ${bd.firmware
        ? `version <strong class="mono">${esc(bd.firmware.version)}</strong>, ${kb(bd.firmware.size)}, uploaded ${esc(new Date(bd.firmware.at).toLocaleString())}
           ${admin ? `<button class="small ghost" data-fw-clear="${esc(bd.project)}">Stop offering it</button>` : ''}`
        : '<span class="muted">none uploaded; these balls keep what they have</span>'}</p>`).join('')}
      ${admin ? `<div class="row">
        <input type="file" id="ball-fw-file" accept=".bin" class="grow">
        <button class="primary" id="ball-fw-upload">Upload</button>
      </div>
      <p class="hint">Use <span class="mono">firmware/build/liahona_fw.bin</span> (4C) or <span class="mono">firmware/build/liahona_fw_34c.bin</span> (3.4C). A ball installs it only if the version differs from what it runs, and goes back to its old firmware if the new one doesn't start.</p>` : ''}

      ${admin ? `<h4>Wi-Fi file for the SD cards</h4>
      <p class="hint">Each ball reads <span class="mono">liahona/wifi.json</span> on its SD card. Make it once and copy it to every ball. Use a 2.4 GHz network; the balls can't see 5 GHz.</p>
      <div class="row">
        <label class="grow">Network name <input id="ball-ssid" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. Thayn's iPhone"></label>
        <label class="grow">Password <input id="ball-pass" type="password" autocomplete="new-password"></label>
      </div>
      <div class="row">
        <label class="grow">Backup network <span class="muted">(optional, e.g. a phone hotspot)</span> <input id="ball-ssid2" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="grow">Password <input id="ball-pass2" type="password" autocomplete="new-password"></label>
      </div>
      <div class="row">
        <label class="grow">Manager address <input id="ball-url" value="${esc(location.origin)}" autocomplete="off" spellcheck="false"></label>
      </div>
      <p class="hint">${H.mode() === 'local' ? 'On the camp laptop, use the laptop\'s address on the camp Wi-Fi (like http://192.168.1.20:3000), not localhost.' : 'The cloud address works anywhere the network reaches the internet, including a phone hotspot.'}</p>
      <div class="row">
        <span class="grow muted">Ball key: ${ball.hasKey ? 'set' : 'not made yet'}</span>
        <button class="small ghost" id="ball-newkey">${ball.hasKey ? 'Make a new key' : 'Make a key'}</button>
        <button class="primary" id="ball-wifi" ${ball.hasKey ? '' : 'disabled'}>Download wifi.json</button>
      </div>
      <p class="hint">Downloading wifi.json also sends these networks to the balls with their next update, so a closed-up ball learns a new network as long as it can still reach one it knows.</p>
      <p class="hint">The key lets a ball download your Journey and roster. Treat the file like a password. A new key locks out every wifi.json made before it.</p>` : ''}

      <h4>Ball logs</h4>
      <p class="hint">Each update sends the ball's recent log ("now"). After a crash or brownout, the ball also saves what happened just before it restarted and sends that on its next update.</p>
      ${(ball.logs || []).length ? `<ul class="ball-logs">${ball.logs.map(l => `<li>
        <a href="#" data-log="${esc(l.file)}">Ball ${esc(String(l.ball))} · ${l.crash ? `<strong>${esc(l.reason || 'restart')}</strong> (${esc(l.name)})` : 'now'}</a>
        <span class="muted">${esc(new Date(l.at).toLocaleString())}, ${kb(l.size)}${!l.crash && l.reason && l.reason !== 'power on' ? `, last reset: ${esc(l.reason)}` : ''}</span>
      </li>`).join('')}</ul>` : '<p class="muted">No logs yet. They arrive with the next update.</p>'}
    </div>`;

  const $ = (s) => root.querySelector(s);
  root.querySelectorAll('[data-log]').forEach(a => a.addEventListener('click', async (e) => {
    e.preventDefault();
    const w = window.open('', '_blank');          // open now, so pop-up blockers allow it
    try { const r = await H.api('GET', `/api/ball/logs/${encodeURIComponent(a.dataset.log)}`); if (w) w.location = r.url; else location.href = r.url; }
    catch (err) { if (w) w.close(); H.toast(err.message, true); }
  }));
  $('#ball-journey').addEventListener('change', async (e) => {
    try { await H.api('PATCH', '/api/ball', { journeyId: e.target.value || null }); H.toast('The balls will get this Journey on their next update'); const z = $('#ball-sd-zip'); if (z) z.disabled = !e.target.value; }
    catch (err) { H.toast(err.message, true); renderBalls(root); }
  });
  $('#ball-sd-zip')?.addEventListener('click', async () => {
    const btn = $('#ball-sd-zip');
    btn.disabled = true;
    try {
      const pkg = await H.api('GET', '/api/ball/sd');
      const enc = new TextEncoder(), out = [];
      let i = 0;
      for (const f of pkg.files) {
        btn.textContent = `Getting ${++i} of ${pkg.files.length}…`;
        let data;
        if (f.text != null) data = enc.encode(f.text);
        else {
          const r = await fetch(f.url);
          if (!r.ok) throw new Error(`Couldn't get ${f.path} (${r.status})`);
          data = new Uint8Array(await r.arrayBuffer());
        }
        out.push({ path: `liahona/${f.path}`, data });
      }
      btn.textContent = 'Zipping…';
      const { makeZip } = await import('./zip.js');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(makeZip(out));
      a.download = `liahona-sd-${(pkg.journey || 'journey').replace(/[^\w-]+/g, '_')}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      H.toast(`${pkg.files.length} files for "${pkg.journeyTitle}"`);
    } catch (err) { H.toast(err.message, true); }
    btn.disabled = false; btn.textContent = 'Download for SD card (.zip)';
  });

  if (!admin) return;

  $('#ball-fw-upload').addEventListener('click', async () => {
    const f = $('#ball-fw-file').files[0];
    if (!f) return H.toast('Choose liahona_fw.bin first', true);
    if (f.size > 8 * 1048576) return H.toast('That file is over 8 MB', true);
    const btn = $('#ball-fw-upload');
    btn.disabled = true; btn.textContent = 'Uploading…';
    try {
      const data = await toBase64(f);
      const r = await H.api('POST', '/api/ball/firmware', { name: f.name, data });
      const got = (r.boards || []).filter(b => b.firmware).sort((a, b) => b.firmware.at.localeCompare(a.firmware.at))[0];
      H.toast(got ? `Firmware ${got.firmware.version} is ready for the ${got.label}` : 'Firmware uploaded');
      renderBalls(root);
    } catch (err) { H.toast(err.message, true); btn.disabled = false; btn.textContent = 'Upload'; }
  });
  root.querySelectorAll('[data-fw-clear]').forEach(btn => btn.addEventListener('click', async () => {
    if (!confirm('Stop offering this firmware? Balls keep what they already have.')) return;
    try { await H.api('DELETE', `/api/ball/firmware?project=${encodeURIComponent(btn.dataset.fwClear)}`); renderBalls(root); } catch (err) { H.toast(err.message, true); }
  }));
  $('#ball-newkey').addEventListener('click', async () => {
    if (ball.hasKey && !confirm('Make a new ball key? Every wifi.json made before stops working until you copy the new one to the balls.')) return;
    try { await H.api('POST', '/api/ball/key'); renderBalls(root); } catch (err) { H.toast(err.message, true); }
  });
  $('#ball-wifi').addEventListener('click', async () => {
    const ssid = $('#ball-ssid').value.trim(), password = $('#ball-pass').value;
    const manager = $('#ball-url').value.trim().replace(/\/+$/, '');
    if (!ssid) return H.toast('Type the network name', true);
    if (!/^https?:\/\/[^\s/]+/.test(manager)) return H.toast('The Manager address starts with http:// or https://', true);
    if (/localhost|127\.0\.0\.1/.test(manager)) return H.toast('Use the laptop\'s address on the Wi-Fi, not localhost; the balls can\'t reach localhost', true);
    let key;
    try { key = (await H.api('GET', '/api/ball')).key; } catch (err) { return H.toast(err.message, true); }
    const ssid2 = $('#ball-ssid2').value.trim(), password2 = $('#ball-pass2').value;
    const networks = ssid2 ? [{ ssid: ssid2, password: password2 }] : undefined;
    const body = JSON.stringify({ ssid, password, networks, manager, key }, null, 2) + '\n';
    // also send the list to the balls with their next update (closed-up balls can't get a new wifi.json)
    try { await H.api('PUT', '/api/ball/networks', { networks: [{ ssid, password }, ...(networks || [])] }); } catch { /* the file still works */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    a.download = 'wifi.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('Couldn\'t read that file'));
    r.readAsDataURL(file);
  });
}
