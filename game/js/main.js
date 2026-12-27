// Game start, main loop and saving (browser; signed-in users of the claude.ai version also get a private cloud save).
function intro() { UI.letter({ title: 'Pandí údolí', chap: 1, text: 'Tahle záchranná stanice byla sedm let zavřená. Všichni odjeli, jen panda Bao odmítla nastoupit do vozu a zůstala tu i se synem Močim.\n\nNadace ti dala klíče a 3 500 ¥. Postav pandám domov, zasaď bambus a jednou, až bude údolí zase plné, otevři jim cestu zpátky do hor.', a: { t: 'Odemknout bránu', f: () => { S.intro = 1; } } }); }
let cloud = null;
async function cloudInit() {
  try {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    const ref = db.doc(`data/users/${id}/save`), s = await ref.get(); if (!s.exists && s.metadata?.fromCache) return; const d = s.exists ? JSON.parse(s.data().json) : null;
    if (d?.saved > (bootSaved || 0) + 5000) UI.letter({ title: 'Nalezena novější hra', ev: 1, text: `Na jiném zařízení je uložená novější hra: ${new Date(d.saved).toLocaleString(LOC[LANG], { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}. Den ${Math.floor(d.t / 24) + 1}, ${d.pandas.length} pand.`, a: { t: 'Pokračovat v ní', f: () => { if (loadGame(d)) { V.reset(); letters.length = 0; cloud = ref; } } }, b: { t: 'Zůstat u této hry', f: () => { cloud = ref; } } }); else cloud = ref;
  } catch (e) { }
}
let busySave = false; async function cloudSave() { if (!cloud || busySave || !S.intro) return; busySave = true; try { await cloud.set({ json: JSON.stringify(S) }); } catch (e) { } busySave = false; }
let bootSaved = 0;
function start(data) {
  let ok = false; try { ok = loadGame(data?.save?.v ? data.save : JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { } bootSaved = ok ? S.saved : 0; if (!ok) newGame(); V.reset(); if (!S.intro) intro(); render(true); $('#boot').classList.add('off'); setTimeout(() => $('#boot').remove(), 900); try { sessionStorage.removeItem('udoli-znovu'); } catch (e) { }
  let last = performance.now(), ui = 0, sv = 0, cl = 0;
  const loop = now => {
    requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; let s = paused() ? 0 : dt * speed; const tot = s; while (s > 0) { const k = Math.min(.05, s); step(k); s -= k; if (!$('#modal').hidden) break; }
    V.frame(dt, Math.min(tot, dt * 2)); pumpPhotos(); ui += dt; sv += dt; cl += dt; if (ui > .5) { ui = 0; if (isDirty) render(); ambience(); } if (sv > 10) { sv = 0; saveGame(); } if (cl > 90) { cl = 0; cloudSave(); }
  }; requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(); cloudSave(); } last = performance.now(); }); addEventListener('pagehide', saveGame); window.claude?.hot?.snapshot(() => ({ save: S })); cloudInit();
}
trStatic(); speedUI();
(async () => { try { await Promise.race([document.fonts.load('700 20px Gabarito'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { } if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {}); })();
