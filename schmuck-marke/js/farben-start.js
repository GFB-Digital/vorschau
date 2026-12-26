// farben-start.js – läuft vor dem ersten Bild: setzt Palette und Schrift aus dem Link oder der letzten Auswahl.
// Link: ?palette=blau&schrift=bodoni   Eigene Farben: ?palette=eigene&farben=ffffff-222222-88bbaa (Hintergrund-Text-Fläche)
(function () {
  var h = document.documentElement;
  var P = ['mint', 'blau', 'gruen', 'puder', 'neutral', 'eigene'];
  var S = ['elsie', 'bodoni', 'cormorant', 'scoutie'];
  var wahl = { palette: 'mint', schrift: 'elsie', farben: ['ffffff', '222222', 'cde7dc'] };
  try {
    var alt = JSON.parse(localStorage.getItem('schmuck:farben') || '{}');
    if (P.indexOf(alt.palette) >= 0) wahl.palette = alt.palette;
    if (S.indexOf(alt.schrift) >= 0) wahl.schrift = alt.schrift;
    if (gueltig(alt.farben)) wahl.farben = alt.farben;
  } catch (e) { /* privater Modus */ }
  var q = new URLSearchParams(location.search);
  if (P.indexOf(q.get('palette')) >= 0) wahl.palette = q.get('palette');
  if (S.indexOf(q.get('schrift')) >= 0) wahl.schrift = q.get('schrift');
  var f = (q.get('farben') || '').toLowerCase().split('-');
  if (gueltig(f)) wahl.farben = f;

  function gueltig(f) { return Array.isArray(f) && f.length === 3 && f.every(function (x) { return /^[0-9a-f]{6}$/.test(x); }); }
  function hell(x) { // relative Helligkeit nach WCAG
    return [0, 2, 4].reduce(function (s, i, k) {
      var c = parseInt(x.substr(i, 2), 16) / 255;
      return s + (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)) * [0.2126, 0.7152, 0.0722][k];
    }, 0);
  }
  function kontrast(a, b) { var x = hell(a), y = hell(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  function anwenden() {
    h.dataset.palette = wahl.palette;
    h.dataset.schrift = wahl.schrift;
    var e = wahl.palette === 'eigene' ? wahl.farben : null;
    var auf = e && (kontrast(e[2], 'ffffff') > kontrast(e[2], '16191b') ? 'ffffff' : '16191b');
    var werte = { '--color-paper': e && e[0], '--color-ink': e && e[1], '--color-farbe': e && e[2], '--color-farbe-ink': auf };
    for (var n in werte) { if (werte[n]) h.style.setProperty(n, '#' + werte[n]); else h.style.removeProperty(n); }
    if (e) h.style.setProperty('--color-paper-2', 'color-mix(in oklab, #' + e[1] + ' 6%, #' + e[0] + ')'); else h.style.removeProperty('--color-paper-2');
    try { localStorage.setItem('schmuck:farben', JSON.stringify(wahl)); } catch (x) { /* privater Modus */ }
  }
  anwenden();
  window.farbwahl = { wahl: wahl, anwenden: anwenden, kontrast: kontrast };
})();
