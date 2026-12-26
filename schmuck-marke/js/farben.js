// farben.js – Farbwähler für den Entwurf: färbt die ganze Website um, das Layout bleibt gleich.
// Vor der Veröffentlichung entfernen: diese Datei, farben-start.js, farben.html und die Links darauf (siehe NOTIZEN.md).
const { wahl, anwenden, kontrast } = window.farbwahl;
const basis = document.documentElement.dataset.basis || '';

const PALETTEN = [['mint', 'Silber und Mint', '#cde7dc'], ['blau', 'Silber und Dunkelblau', '#17264c'], ['gruen', 'Silber und Dunkelgrün', '#0f3f3b'],
  ['puder', 'Silber und Puderrosa', '#efd6d1'], ['neutral', 'Nur Silber und Weiß', '#dfe1e3'], ['eigene', 'Eigene Farben', '']];
const SCHRIFTEN = [['elsie', 'Elsie Swash Caps', '"Elsie Swash Caps"'], ['bodoni', 'Bodoni Moda', '"Bodoni Moda"'], ['cormorant', 'Cormorant', 'Cormorant'], ['scoutie', 'Scoutie Sans', '"Scoutie Sans"']];

const knopf = document.createElement('button');
knopf.type = 'button';
knopf.className = 'farben-knopf';
knopf.textContent = 'Farben';
knopf.setAttribute('aria-expanded', 'false');
knopf.setAttribute('aria-controls', 'farben-leiste');

const leiste = document.createElement('section');
leiste.id = 'farben-leiste';
leiste.className = 'farben-leiste';
leiste.hidden = true;
leiste.setAttribute('aria-label', 'Farben und Schrift ausprobieren');
leiste.dataset.lenisPrevent = '';
leiste.innerHTML = `
  <div class="farben-kopf"><h2>Farben und Schrift ausprobieren</h2><button type="button" data-tun="zu">Schließen</button></div>
  <fieldset><legend>Farben</legend>
    ${PALETTEN.map(([id, name, f]) => `<label><input type="radio" name="palette" value="${id}">${name}<span class="farbtupfer" style="--f:${f || 'conic-gradient(#e8a0a0,#e8dca0,#a0e8b4,#a0c4e8,#cba0e8,#e8a0a0)'}"></span></label>`).join('')}
  </fieldset>
  <div class="farben-eigene" hidden>
    <label>Hintergrund<input type="color" data-nr="0"></label><label>Text<input type="color" data-nr="1"></label><label>Flächen<input type="color" data-nr="2"></label>
  </div>
  <p class="farben-warnung" role="status" hidden>Text und Hintergrund sind sich zu ähnlich. So ist die Seite schwer zu lesen.</p>
  <fieldset><legend>Schrift für Logo und Überschriften</legend>
    ${SCHRIFTEN.map(([id, name, f]) => `<label style='font-family:${f}'><input type="radio" name="schrift" value="${id}">${name}</label>`).join('')}
  </fieldset>
  <div class="farben-fuss"><button type="button" data-tun="link">Link zu dieser Auswahl kopieren</button><a href="${basis}farben.html">Alle Farben nebeneinander ansehen</a></div>`;
document.body.append(knopf, leiste);

const eigene = leiste.querySelector('.farben-eigene');
const warnung = leiste.querySelector('.farben-warnung');
const kopieren = leiste.querySelector('[data-tun="link"]');

function zeigen() {
  leiste.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = wahl[r.name] === r.value; });
  leiste.querySelectorAll('input[type="color"]').forEach((c) => { c.value = `#${wahl.farben[c.dataset.nr]}`; });
  eigene.hidden = wahl.palette !== 'eigene';
  warnung.hidden = eigene.hidden || kontrast(wahl.farben[0], wahl.farben[1]) >= 4.5;
}

function setzen(aenderung) {
  Object.assign(wahl, aenderung);
  anwenden();
  zeigen();
  // Alte Angaben im Link würden die neue Auswahl beim Neuladen überschreiben
  const url = new URL(window.location.href);
  ['palette', 'schrift', 'farben'].forEach((n) => url.searchParams.delete(n));
  window.history.replaceState(null, '', url);
}

function oeffnen(auf) {
  leiste.hidden = !auf;
  knopf.setAttribute('aria-expanded', String(auf));
  (auf ? leiste.querySelector('input:checked') : knopf).focus({ preventScroll: true });
}

knopf.addEventListener('click', () => oeffnen(true));
leiste.querySelector('[data-tun="zu"]').addEventListener('click', () => oeffnen(false));
leiste.addEventListener('keydown', (e) => { if (e.key === 'Escape') oeffnen(false); });
leiste.addEventListener('input', (e) => {
  const feld = e.target;
  if (feld.type === 'radio') setzen({ [feld.name]: feld.value });
  if (feld.type === 'color') {
    const farben = [...wahl.farben];
    farben[feld.dataset.nr] = feld.value.slice(1);
    setzen({ farben });
  }
});
kopieren.addEventListener('click', async () => {
  const url = new URL(window.location.href);
  url.searchParams.set('palette', wahl.palette);
  url.searchParams.set('schrift', wahl.schrift);
  if (wahl.palette === 'eigene') url.searchParams.set('farben', wahl.farben.join('-'));
  try {
    await navigator.clipboard.writeText(url.href);
    kopieren.textContent = 'Link kopiert';
  } catch (e) {
    window.prompt('Diesen Link kopieren:', url.href);
  }
  setTimeout(() => { kopieren.textContent = 'Link zu dieser Auswahl kopieren'; }, 2500);
});

// Knöpfe „Ausprobieren“ auf farben.html
document.addEventListener('click', (e) => {
  const k = e.target.closest('[data-setze]');
  if (!k) return;
  setzen({ [k.dataset.setze]: k.value });
  document.querySelectorAll(`[data-setze="${k.dataset.setze}"]`).forEach((b) => { b.textContent = b.value === k.value ? 'Ausgewählt' : 'Ausprobieren'; });
});
document.querySelectorAll('[data-setze]').forEach((b) => { if (wahl[b.dataset.setze] === b.value) b.textContent = 'Ausgewählt'; });
zeigen();
