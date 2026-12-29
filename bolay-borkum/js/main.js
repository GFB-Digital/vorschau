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
