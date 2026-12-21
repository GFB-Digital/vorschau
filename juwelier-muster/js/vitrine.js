// vitrine.js – 3D-Beispielstück auf Folie 1 der Produkt-Bühne (Vorbild „focal“)
//
// Wird von produkt.js erst bei Bedarf geladen (dynamischer Import), damit three.js die Seite nicht
// aufhält und der Slider auch ohne 3D funktioniert.
//
// Bedienung:
//   - Ziehen dreht das Stück; es schwingt über eine gedämpfte Feder sanft nach (Maus kippt auch senkrecht).
//   - Tippen/Klicken auf das Stück stellt dort scharf: Die Kamera schwenkt und zoomt auf die Stelle.
//     Tippen ins Leere (oder Escape) fährt zurück zur ganzen Ansicht.
//   - Handy: schnelles seitliches Wischen (< 260 ms, > 50 px) meldet `wischen(±1)` an den Slider,
//     langsames Ziehen dreht.
//   - Tastatur auf der Bühne: ↑ ↓ bzw. + − drehen, Enter stellt auf den Hauptstein scharf, Escape zurück.
//     ← → gehören dem Slider (produkt.js).
//
// Leistung:
//   - Gezeichnet wird nur, wenn Folie 1 aktiv UND die Bühne im Bild ist, und nur bei Bewegung
//     (Ziehen, Feder schwingt), sonst gar nicht (Render-on-demand).
//   - pixelRatio höchstens 1,75 (Handy) bzw. 2 (Desktop). Keine Nachbearbeitung.
//   - Licht ausschließlich über studioUmgebung({ zelt, funken }) aus studio-licht.js.
//   - prefers-reduced-motion: kein Nachschwingen, kein Schwung.

import * as THREE from 'three';
import { STUDIO, studioUmgebung, erzeugeGold, buehneMelden, buehneBedient, darfZeichnen } from './studio-licht.js';
import { erzeugeStueck } from './vitrine-stuecke.js';
import { wenigBewegung } from './reveal.js';

const ZIEH_SCHWELLE = 6;            // Pixel, ab denen ein Tippen ein Ziehen ist
const DREH_PRO_PIXEL = 0.0085;      // Bogenmaß je Pixel Zieh-Weg
const KIPP_GRENZE = [-0.45, 0.85];  // senkrechtes Kippen (nur Maus), Bogenmaß
const ZOOM_NAH = 0.42;              // Kameraabstand beim Scharfstellen (Anteil der Gesamtansicht)
const BLICK_VON_OBEN = THREE.MathUtils.degToRad(6);
const WISCH = { ms: 260, px: 50 };  // Handy: so schnell/weit = Folie wechseln statt drehen

/** Gedämpfte Feder: x läuft zum Ziel, v = Geschwindigkeit. daempfung < 1 schwingt nach. */
class Feder {
  constructor(wert, steifigkeit, daempfung) {
    this.x = wert;
    this.ziel = wert;
    this.v = 0;
    this.k = steifigkeit;
    this.c = 2 * daempfung * Math.sqrt(steifigkeit);
  }
  schritt(dt) {
    if (wenigBewegung) { this.setze(this.ziel); return; } // kein Nachschwingen
    const a = this.k * (this.ziel - this.x) - this.c * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  }
  ruhig() {
    // Grenzen weit unter einem Bildpunkt: danach wird nicht mehr gezeichnet
    if (Math.abs(this.ziel - this.x) < 5e-4 && Math.abs(this.v) < 5e-3) { this.setze(this.ziel); return true; }
    return false;
  }
  setze(w) { this.x = this.ziel = w; this.v = 0; }
}

/** Kurze Atempause zwischen den Aufbau-Schritten, damit Scrollen und Animationen flüssig bleiben. */
const atempause = () => new Promise((weiter) => {
  if (window.requestIdleCallback) requestIdleCallback(() => weiter(), { timeout: 150 });
  else setTimeout(weiter, 16);
});

/**
 * Baut die 3D-Bühne in `buehne` für das Stück `id`.
 * Optionen: `hinweis` (Element, blendet nach der ersten Benutzung aus), `wischen(richtung)` (Handy-Wischen),
 * `aktiv` (Folie 1 sichtbar?), `fehler()` (WebGL-Kontext verloren).
 * Rückgabe: { setzeAktiv(bool) }
 */
export async function starteVitrine(buehne, id, { hinweis, wischen, aktiv: startAktiv = true, fehler } = {}) {
  const t0 = performance.now();
  const handy = window.matchMedia('(pointer: coarse)').matches;

  // ---------- Renderer, Licht ----------
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, handy ? 1.75 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = STUDIO?.belichtung ?? 1;

  const scene = new THREE.Scene();
  await atempause();
  scene.environment = studioUmgebung(renderer, { zelt: 1, funken: 0 });  // Lichtzelt für das Gold
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 200);

  // ---------- Materialien und Stück ----------
  await atempause();
  const gold = erzeugeGold();
  // Stein: MeshStandardMaterial reicht (schneller zu übersetzen als Physical, kein Glas nötig)
  const stein = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.88,          // fast nur Spiegel, ein Hauch heller Körper: helle und dunkle Facetten wie beim Brillant
    roughness: 0,
    flatShading: true,
    envMap: studioUmgebung(renderer, { zelt: 0.6, funken: 70 }), // Lichtzelt plus viele Lichtpunkte: Funkeln
    envMapIntensity: 2.2,
  });
  await atempause();
  const stueck = erzeugeStueck(THREE, id, gold, stein);
  const halter = new THREE.Group(); // dreht das Stück (y) und kippt es (x)
  halter.add(stueck.gruppe);
  scene.add(halter);

  // ---------- Zustand: alles über Federn ----------
  const dreh = new Feder(stueck.ruhe.dreh, 90, 0.5);  // schwingt leicht nach
  const kipp = new Feder(stueck.ruhe.kipp, 90, 0.6);
  const fx = new Feder(0, 55, 1);               // Schärfepunkt (kritisch gedämpft: kein Überschwingen)
  const fy = new Feder(0, 55, 1);
  const fz = new Feder(0, 55, 1);
  const zoom = new Feder(1, 55, 1);
  const federn = [dreh, kipp, fx, fy, fz, zoom];
  let fokussiert = false;
  let abstand = 5;   // Kameraabstand für die ganze Ansicht (aus der Bühnengröße)

  function anwenden() {
    halter.rotation.set(kipp.x, dreh.x, 0, 'XYZ');
    const d = abstand * zoom.x;
    camera.position.set(fx.x, fy.x + Math.sin(BLICK_VON_OBEN) * d, fz.x + Math.cos(BLICK_VON_OBEN) * d);
    camera.lookAt(fx.x, fy.x, fz.x);
  }

  // ---------- Zeichnen nur bei Bedarf ----------
  let imBild = false;
  let aktiv = startAktiv;
  let bereit = false;
  let sichtbar = false;
  let veraltet = true;
  let angefordert = false;
  let letzte = 0;
  let zug = null;
  let gezeichnet = false; // erstes Bild darf immer kommen (sonst bliebe die Bühne leer)
  let anteil = 0;

  function anfordern() {
    if (angefordert) return;
    angefordert = true;
    requestAnimationFrame(bild);
  }
  function bild(t) {
    angefordert = false;
    if (!sichtbar) { veraltet = true; letzte = 0; return; }
    veraltet = false;
    const dt = letzte ? Math.min((t - letzte) / 1000, 0.1) : 1 / 60;
    letzte = t;
    // Teilschritte ≤ 1/120 s: stabil, und die Feder läuft in Echtzeit, auch wenn wenige Bilder kommen
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; i++) federn.forEach((f) => f.schritt(dt / n));
    anwenden();
    renderer.render(scene, camera);
    if (!gezeichnet) { gezeichnet = true; pruefen(); }
    const inRuhe = federn.every((f) => f.ruhig());
    if (!inRuhe || zug?.gezogen) anfordern();
    else { letzte = 0; buehne.dataset.drehung = dreh.x.toFixed(3); }
  }

  // Nur eine 3D-Bühne zeichnet (studio-licht.js): auf den Kategorie-Seiten der kleine Ring ODER die Vitrine
  const pruefen = () => {
    sichtbar = bereit && imBild && aktiv && (darfZeichnen('vitrine') || !gezeichnet);
    buehne.dataset.zeichnet = sichtbar ? 'ja' : 'nein';
    if (sichtbar && veraltet) anfordern();
  };
  // Sichtbar = im Bild UND nicht seitlich aus der Spur geschoben (die Spur schneidet ab)
  const melden = () => buehneMelden('vitrine', imBild && aktiv ? Math.max(anteil, 0.001) : 0, pruefen);
  new IntersectionObserver(([e]) => {
    imBild = e.isIntersecting;
    anteil = e.intersectionRatio;
    melden();
    pruefen();
  }, { threshold: [0, 0.01, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }).observe(buehne);
  ['pointerenter', 'pointerdown', 'focusin'].forEach((t) => buehne.addEventListener(t, () => buehneBedient('vitrine')));

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fehler?.(); // Ersatzbild zeigen statt einer leeren Fläche
  });

  // ---------- Größe ----------
  function groesse() {
    const w = buehne.clientWidth;
    const h = buehne.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tanHalb = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halb = Math.min(Math.atan(tanHalb), Math.atan(tanHalb * camera.aspect)); // engerer Bildwinkel
    abstand = 0.98 / Math.sin(halb); // Stücke passen in eine Kugel mit Radius 1
    veraltet = true;
    pruefen();
  }

  // ---------- Scharfstellen ----------
  const raycaster = new THREE.Raycaster();
  const zeiger = new THREE.Vector2();

  function fokusAuf(punkt) {
    fokussiert = true;
    buehne.dataset.fokus = 'ja';
    fx.ziel = punkt.x;
    fy.ziel = punkt.y;
    fz.ziel = punkt.z;
    zoom.ziel = ZOOM_NAH;
    benutzt();
    anfordern();
  }
  function zurueck() {
    if (!fokussiert) return;
    fokussiert = false;
    buehne.dataset.fokus = 'nein';
    fx.ziel = fy.ziel = fz.ziel = 0;
    zoom.ziel = 1;
    anfordern();
  }
  function tippen(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    zeiger.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    anwenden();
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    raycaster.setFromCamera(zeiger, camera);
    const treffer = raycaster.intersectObject(stueck.gruppe, true)[0];
    if (treffer) fokusAuf(treffer.point);
    else zurueck();
  }

  // ---------- Hinweis blendet nach der ersten Benutzung aus ----------
  let schonBenutzt = false;
  function benutzt() {
    if (schonBenutzt || !hinweis) return;
    schonBenutzt = true;
    hinweis.classList.add('benutzt');
  }

  // ---------- Ziehen / Tippen / Wischen ----------
  buehne.addEventListener('pointerdown', (e) => {
    if (!bereit || (e.pointerType === 'mouse' && e.button !== 0)) return;
    zug = { id: e.pointerId, typ: e.pointerType, x0: e.clientX, y0: e.clientY, t0: e.timeStamp,
      dreh0: dreh.ziel, kipp0: kipp.ziel, lx: e.clientX, lt: e.timeStamp, v: 0, gezogen: false };
  });
  buehne.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const dx = e.clientX - zug.x0;
    const dy = e.clientY - zug.y0;
    if (!zug.gezogen) {
      if (Math.hypot(dx, dy) < ZIEH_SCHWELLE) return;
      if (zug.typ !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { zug = null; return; } // Handy: senkrecht = Seite scrollen
      zug.gezogen = true;
      buehne.setPointerCapture(e.pointerId);
      buehne.classList.add('zieht');
      benutzt();
    }
    dreh.ziel = zug.dreh0 + dx * DREH_PRO_PIXEL;
    if (zug.typ === 'mouse') kipp.ziel = THREE.MathUtils.clamp(zug.kipp0 + dy * DREH_PRO_PIXEL * 0.6, ...KIPP_GRENZE);
    const dt = Math.max(1, e.timeStamp - zug.lt);
    zug.v = 0.8 * ((e.clientX - zug.lx) / dt) + 0.2 * zug.v; // px/ms, geglättet
    zug.lx = e.clientX;
    zug.lt = e.timeStamp;
    anfordern();
  });
  function zugEnde(e, abgebrochen) {
    if (!zug || e.pointerId !== zug.id) return;
    const war = zug;
    zug = null;
    buehne.classList.remove('zieht');
    if (war.gezogen) {
      const dx = e.clientX - war.x0;
      const dauer = e.timeStamp - war.t0;
      if (!abgebrochen && war.typ !== 'mouse' && dauer < WISCH.ms && Math.abs(dx) > WISCH.px && wischen) {
        dreh.ziel = war.dreh0;                  // schnelles Wischen = nächste/vorherige Folie
        anfordern();
        wischen(dx < 0 ? 1 : -1);
        return;
      }
      if (!wenigBewegung) dreh.ziel += war.v * 160 * DREH_PRO_PIXEL; // Schwung
      anfordern();
    } else if (!abgebrochen) {
      tippen(e.clientX, e.clientY);
    }
  }
  buehne.addEventListener('pointerup', (e) => zugEnde(e, false));
  buehne.addEventListener('pointercancel', (e) => zugEnde(e, true));

  // ---------- Tastatur (← → gehören dem Slider) ----------
  buehne.addEventListener('keydown', (e) => {
    if (!bereit) return;
    const taste = {
      ArrowUp: () => { dreh.ziel += 0.4; },
      ArrowDown: () => { dreh.ziel -= 0.4; },
      '+': () => { dreh.ziel += 0.4; },
      '-': () => { dreh.ziel -= 0.4; },
      Enter: () => fokusAuf(stueck.fokus.clone().applyMatrix4(stueck.gruppe.matrixWorld)),
      Escape: zurueck,
    }[e.key];
    if (!taste) return;
    e.preventDefault();
    benutzt();
    taste();
    anfordern();
  });

  // Shader einmal vorab übersetzen; wo möglich ohne die Seite anzuhalten
  anwenden();
  await atempause();
  if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);

  buehne.prepend(canvas);
  new ResizeObserver(groesse).observe(buehne);
  groesse();
  bereit = true;
  buehne.dataset.stueck = stueck.id;
  buehne.dataset.fokus = 'nein';
  buehne.dataset.bereit = 'ja';
  buehne.dataset.aufbauMs = String(Math.round(performance.now() - t0));
  // Zum Nachprüfen des Budgets (Konsole): document.getElementById('produkt-buehne').dataset.budget
  buehne.dataset.budget = `${stueck.id}: ${stueck.dreiecke} Dreiecke, ${stueck.drawCalls} Draw-Calls`;
  pruefen();

  return {
    setzeAktiv(an) {
      aktiv = an;
      if (!an) zug = null;
      melden();
      pruefen();
    },
  };
}
