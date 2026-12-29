// Rollstuhl-Check: vergleicht die eingegebene Breite mit den Maßen im Haus. Ohne JavaScript bleibt die Tabelle stehen.
(() => {
  const rechner = document.querySelector('[data-rechner]');
  if (!rechner) return;
  const TUER = 80;
  const regler = rechner.querySelector('input');
  const zahl = rechner.querySelector('output');
  const urteil = document.getElementById('urteil');
  const tuer = document.querySelector('[data-tuer]');
  const stuhl = tuer.querySelector('.tuer__stuhl');
  const zeilen = [...document.querySelectorAll('[data-platz]')].map((tr) => ({ platz: +tr.dataset.platz, td: tr.insertCell() }));

  const zeigen = () => {
    const b = +regler.value;
    const luft = TUER - b;
    const jeSeite = String(luft / 2).replace('.', ',');
    zahl.textContent = `${b} cm`;
    regler.setAttribute('aria-valuetext', `${b} Zentimeter`);
    tuer.querySelector('[data-stuhl]').textContent = `${b} cm`;
    stuhl.style.setProperty('--anteil', `${(b / TUER) * 100}%`);
    tuer.dataset.stand = luft > 0 ? 'passt' : 'zu-breit';
    if (luft >= 10) urteil.textContent = `Ja. An einer 80 cm breiten Tür bleiben ${jeSeite} cm auf jeder Seite.`;
    else if (luft > 0) urteil.textContent = `Es wird knapp: nur ${jeSeite} cm auf jeder Seite. Rufen Sie uns vor der Buchung bitte an.`;
    else urteil.textContent = 'Nein, die Türen sind für diese Breite zu schmal. Rufen Sie uns gern an.';
    zeilen.forEach(({ platz, td }) => { td.textContent = platz > b ? `${platz - b} cm` : 'zu schmal'; });
  };
  document.querySelector('[data-spalte]').hidden = false;
  rechner.hidden = tuer.hidden = false;
  regler.addEventListener('input', zeigen);
  zeigen();
})();

// Anfrageformular: prüft die Felder, rechnet den Preis aus und schickt die Anfrage an anfrage.php.
(() => {
  const form = document.querySelector('[data-anfrage]');
  if (!form) return;
  const { anreise, abreise } = form.elements;
  const knopf = form.querySelector('button');
  const meldung = form.querySelector('[data-meldung]');
  const info = form.querySelector('[data-preisinfo]');
  const { preis, reinigung, minimum, mail } = form.dataset;
  const TAG = 86400000;
  const iso = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const naechte = () => (anreise.value && abreise.value ? Math.round((Date.parse(abreise.value) - Date.parse(anreise.value)) / TAG) : null);

  form.noValidate = true;
  anreise.min = abreise.min = iso(new Date());

  const preisZeigen = () => {
    const n = naechte();
    if (n === null || n <= 0) info.textContent = `Mindestaufenthalt: ${minimum} Nächte.`;
    else if (n < +minimum) info.textContent = `${n} ${n === 1 ? 'Nacht' : 'Nächte'} gewählt. Der Mindestaufenthalt beträgt ${minimum} Nächte.`;
    else info.textContent = `${n} Nächte kosten ${(n * preis + +reinigung).toLocaleString('de-DE')} Euro, mit Endreinigung.`;
  };
  anreise.addEventListener('change', () => {
    if (anreise.value) abreise.min = iso(new Date(Date.parse(anreise.value) + minimum * TAG));
    preisZeigen();
  });
  abreise.addEventListener('change', preisZeigen);

  const fehlertext = (feld) => {
    if (feld === abreise && naechte() !== null) {
      if (naechte() <= 0) return 'Die Abreise muss nach der Anreise liegen.';
      if (naechte() < +minimum) return `Bitte wählen Sie mindestens ${minimum} Nächte.`;
    }
    if (feld === anreise && feld.validity.rangeUnderflow) return 'Die Anreise liegt in der Vergangenheit.';
    if (feld.validity.valid) return '';
    const name = form.querySelector(`label[for="${feld.id}"]`).textContent;
    return feld.type === 'email' && feld.value ? 'Bitte prüfen Sie die Adresse, zum Beispiel name@beispiel.de.' : `Bitte ausfüllen: ${name}.`;
  };
  const pruefen = (feld) => {
    const text = fehlertext(feld);
    const id = `${feld.id}-fehler`;
    let p = document.getElementById(id);
    if (!text) { p?.remove(); feld.removeAttribute('aria-invalid'); feld.removeAttribute('aria-describedby'); return true; }
    if (!p) { p = document.createElement('p'); p.id = id; p.className = 'feld__fehler'; feld.after(p); }
    p.textContent = text;
    feld.setAttribute('aria-invalid', 'true');
    feld.setAttribute('aria-describedby', id);
    return false;
  };
  const felder = [...form.querySelectorAll('.feld input, .feld select, .feld textarea')];
  felder.forEach((f) => f.addEventListener('change', () => { if (f.hasAttribute('aria-invalid')) pruefen(f); }));

  const melden = (...absaetze) => {
    meldung.replaceChildren(...absaetze.map((a) => { const p = document.createElement('p'); p.append(...[].concat(a)); return p; }));
    meldung.focus();
  };
  const perMail = () => {
    const zeilen = felder.filter((f) => f.value).map((f) => `${form.querySelector(`label[for="${f.id}"]`).textContent.replace(' (freiwillig)', '')}: ${f.value}`);
    const a = document.createElement('a');
    a.href = `mailto:${mail}?subject=${encodeURIComponent('Buchungsanfrage Ferienhaus Thiele')}&body=${encodeURIComponent(zeilen.join('\r\n'))}`;
    a.textContent = 'Anfrage als E-Mail öffnen';
    return a;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const falsch = felder.filter((f) => !pruefen(f));
    if (falsch.length) { falsch[0].focus(); return; }
    knopf.disabled = true;
    knopf.setAttribute('aria-busy', 'true');
    let antwort = null;
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      antwort = await r.json();
    } catch { /* kein Netz oder kein PHP auf dem Server: Ausweg per E-Mail, siehe unten */ }
    knopf.disabled = false;
    knopf.removeAttribute('aria-busy');
    if (antwort?.ok) {
      form.reset();
      preisZeigen();
      melden('Danke, Ihre Anfrage ist verschickt. Wir melden uns bei Ihnen.');
    } else {
      melden(antwort?.fehler || 'Das Formular konnte die Anfrage gerade nicht verschicken. Ihre Angaben sind noch da.', [perMail()]);
    }
  });
})();
