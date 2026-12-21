// studio-licht.js – gemeinsames Licht für den Hero-Ring und die Vitrine
//
// Enthält:
//   STUDIO            alle Lichtwerte an einer Stelle
//   studioUmgebung()  Lichtzelt der Vitrine → PMREM-Umgebung für die Spiegelungen
//   heroUmgebung()    warmes Licht auf Schwarz für den Hero-Ring (wie im GIF, siehe STUDIO.hero)
//   erzeugeGold()     das Gold-Material (gleich für Ring und Vitrine)
//   erzeugeLichter()  warme Bokeh-Lichter der Vitrine (ein THREE.Points, ein Draw-Call)
//   erzeugeGlanz()    Lichtschein bzw. Glanzsterne an echten Glanzpunkten (ein Mesh, 1 Draw-Call, additiv)
//   buehneMelden() / buehneBedient() / darfZeichnen()  Abstimmung: es zeichnet immer nur EINE 3D-Bühne
//
// Licht wie bei der Schmuckfotografie im Lichtzelt: eine große, weiche, gebogene Lichtfläche
// umgibt das Stück vorne und seitlich (neutral weiß, die Goldfarbe kommt nur vom Material).
// Links oben ist sie etwas heller, damit die Lichtrichtung erkennbar bleibt. Nur oben und hinten
// bleibt es dunkel, damit das Gold Tiefe und Kontrast behält. So spiegelt die Vorderseite des
// Bandes überall Licht und die (matte, dunklere) Gravur bleibt lesbar.

import * as THREE from 'three';

// Winkel in Grad. Azimut 0 = vorne (Kamera, +z), negativ = links. Höhe 0 = Horizont.
export const STUDIO = {
  zelt: {
    radius: 7, hoehe: 16,           // gebogene Fläche (Zylinderstück) um das Stück herum
    von: -170, bis: 170,             // Azimut-Bereich der Fläche
    voll: 100, rand: 165,            // bis ±voll volle Helligkeit, bis ±rand weich auslaufend
    hintenRest: 0.18,                // hinten bleibt ein Hauch Licht (Wörter bei ±72° spiegeln dorthin)
    oben: [28, 46],                  // ab 28° Höhe wird es dunkler, ab 46° schwarz (Tiefe im Gold)
    unten: [-46, -20],               // unten weich auslaufend
    verlauf: 0.25,                   // nach rechts bis zu 25 % dunkler: Licht von links, Schatten rechts (Tiefe)
    staerke: 1.3,                    // > 1 = heller als Weiß (Umgebung wird in Fließkomma berechnet)
  },
  hell: { winkel: -50, hoehe: 16, breite: 32, staerke: 1.1 },   // hellere Zone links oben
  licht: { pos: [-3, 4, 3], staerke: 1.0 },                      // DirectionalLight
  belichtung: 1.05,
  rauheit: 0.11,                     // seidig klar (Vitrine; der Hero-Ring nutzt STUDIO.hero.rauheit)
  farbe: [1.0, 0.7, 0.29],           // Gold als lineare Reflexionsfarbe

  // Hero-Ring (Plan Nachtrag 6, Vorbild „Goldring in eleganter Drehung.gif“): reines Schwarz, warmes Licht von
  // links oben vorne, weiche breite Lichtflächen, kein Wechsel zu weißem Licht. Die Flächen sieht man nur in den
  // Spiegelungen: [Azimut, Höhe, Breite, Höhe (Grad), Farbe (linear), Stärke]. Der liegende Ring spiegelt in
  // seinem Band den Horizont (Mitte = vorne, ±45° Bandlage = ±90° seitlich): links hell, Mitte mittel, Ränder dunkel.
  hero: {
    farbe: [1.0, 0.67, 0.41],                         // warmes Gold mit leichtem Rotgold-Ton (linear, am GIF abgeglichen)
    rauheit: 0.15,                                     // glatt poliert, aber weiche, breite Spiegelungen
    belichtung: 0.82,
    flaechen: [
      [-58, 37, 66, 48, [1.0, 0.88, 0.7], 3.4],        // Hauptlicht links oben vorne (groß: breite Lichtfläche, heller Bogen am „O“)
      [-80, 4, 30, 56, [1.0, 0.8, 0.56], 2.2],         // helle Fläche links (Lichtfläche im liegenden Band links)
      [0, 6, 120, 54, [1.0, 0.76, 0.5], 0.75],         // breites, warmes Aufhelllicht von vorne (Gravur, keine schwarzen Flächen)
      [62, 2, 34, 46, [1.0, 0.78, 0.52], 1.25],        // schwächer rechts
      [0, 66, 90, 22, [1.0, 0.82, 0.6], 0.9],          // oben (Kanten und Innenseite)
      [0, -60, 90, 26, [1.0, 0.7, 0.42], 0.55],        // unten, warm (Innenseite des frontalen Rings)
      [180, 8, 120, 50, [1.0, 0.76, 0.5], 1.1],        // hinten: der frontale Rand glüht warm (streifende Spiegelung)
      [-125, 20, 40, 50, [1.0, 0.8, 0.56], 1.2],       // hinten links: Glühen am Rand des frontalen „O“
    ],
    // Gerichtetes Hauptlicht (gleiche Richtung wie die Fläche links oben): erzeugt den hellen Lichtblitz am Rand.
    licht: { richtung: [-0.68, 0.6, 0.42], farbe: [1.0, 0.88, 0.72], staerke: 3.2 },
    aufhell: { farbe: [1.0, 0.8, 0.58], staerke: 0.35 },  // weiches Umgebungslicht: wirkt nur auf die matte Gravur
  },
};

/** Gold wie beim Hero-Ring: fast spiegelnd, Farbe nur aus dem Material. */
export function erzeugeGold(werte = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color().setRGB(...STUDIO.farbe),
    metalness: 1,
    roughness: STUDIO.rauheit,
    ...werte,
  });
}

// ---------- Studio-Umgebung für die Spiegelungen ----------

/**
 * Baut das Lichtzelt (siehe STUDIO) und berechnet daraus per PMREM die Umgebung.
 * Optionen: `zelt` = Helligkeit des Zelts (1 = normal), `funken` = Anzahl kleiner, sehr heller
 * Lichtpunkte plus drei Lichtleisten von oben (für Steine: jede Facette fängt einen davon und blitzt auf).
 */
export function studioUmgebung(renderer, { zelt = 1, funken = 0 } = {}) {
  const Z = STUDIO.zelt;
  const raum = new THREE.Scene();
  raum.background = new THREE.Color(0x000000);
  const entsorgen = [];

  const von = THREE.MathUtils.degToRad(Z.von);
  const laenge = THREE.MathUtils.degToRad(Z.bis - Z.von);
  const textur = zeltTextur(Z);
  const zeltGeo = new THREE.CylinderGeometry(Z.radius, Z.radius, Z.hoehe, 96, 1, true, von, laenge);
  const zeltMat = new THREE.MeshBasicMaterial({
    map: textur,
    color: new THREE.Color(1, 1, 1).multiplyScalar(Z.staerke * zelt),
    side: THREE.DoubleSide,
  });
  raum.add(new THREE.Mesh(zeltGeo, zeltMat));
  entsorgen.push(textur, zeltGeo, zeltMat);

  if (funken) {
    const zufall = zufallsFolge(11);
    const geo = new THREE.PlaneGeometry(1, 1);
    entsorgen.push(geo);
    for (let i = 0; i < funken; i++) {
      // gleichmäßig auf der Kugel, etwas mehr oben und vorne
      const y = THREE.MathUtils.clamp(zufall() * 2 - 0.7, -0.8, 0.95);
      const w = zufall() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(6 + zufall() * 10), side: THREE.DoubleSide });
      const funke = new THREE.Mesh(geo, mat);
      funke.position.set(Math.cos(w) * r * 6, y * 6, Math.sin(w) * r * 6);
      funke.scale.setScalar(0.18 + zufall() * 0.3);
      funke.lookAt(0, 0, 0);
      raum.add(funke);
      entsorgen.push(mat);
    }
    // Drei Lichtleisten von oben: Die Tafel eines liegenden Steins spiegelt sonst nur Dunkel
    const leiste = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(2.2), side: THREE.DoubleSide });
    entsorgen.push(leiste);
    for (const z of [-2.2, 0, 2.2]) {
      const l = new THREE.Mesh(geo, leiste);
      l.position.set(0, 6, z);
      l.scale.set(9, 0.7, 1);
      l.lookAt(0, 0, z);
      raum.add(l);
    }
  }

  return pmremAus(renderer, raum, entsorgen);
}

function pmremAus(renderer, raum, entsorgen) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ziel = pmrem.fromScene(raum, 0, 0.1, 50, { size: 512 }); // sigma 0: die Weichheit steckt im Verlauf
  pmrem.dispose();
  entsorgen.forEach((x) => x.dispose());
  return ziel.texture;
}

/** Hero-Ring: weiche, warme Lichtflächen auf reinem Schwarz (additiv, Fließkomma: Stärke > 1 möglich). */
export function heroUmgebung(renderer) {
  const W = STUDIO.hero;
  const raum = new THREE.Scene();
  raum.background = new THREE.Color(0x000000);
  const entsorgen = [];
  const kachel = weicheKachel();
  const geo = new THREE.PlaneGeometry(1, 1);
  entsorgen.push(kachel, geo);
  const r = 6;
  const flaeche = (az, el, b, h, farbe, staerke, map = kachel) => {
    const mat = new THREE.MeshBasicMaterial({
      map, color: new THREE.Color().setRGB(...farbe).multiplyScalar(staerke),
      side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const a = THREE.MathUtils.degToRad(az);
    const e = THREE.MathUtils.degToRad(el);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r);
    m.scale.set(2 * r * Math.tan(THREE.MathUtils.degToRad(Math.min(b, 150) / 2)), 2 * r * Math.tan(THREE.MathUtils.degToRad(h / 2)), 1);
    m.lookAt(0, 0, 0);
    raum.add(m);
    entsorgen.push(mat);
  };
  for (const [az, el, b, h, farbe, staerke] of W.flaechen) flaeche(az, el, b, h, farbe, staerke);
  return pmremAus(renderer, raum, entsorgen);
}

/** Weiches Rechteck (Helligkeit fällt zum Rand hin weich ab), 128 px. */
function weicheKachel() {
  const n = 128;
  const daten = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = Math.abs((x + 0.5) / n - 0.5) * 2;
      const dy = Math.abs((y + 0.5) / n - 0.5) * 2;
      const d = Math.min(1, Math.hypot(Math.max(0, dx - 0.35) / 0.65, Math.max(0, dy - 0.35) / 0.65));
      const w = Math.round((1 - d * d * (3 - 2 * d)) * 255);
      const o = (y * n + x) * 4;
      daten[o] = daten[o + 1] = daten[o + 2] = w;
      daten[o + 3] = 255;
    }
  }
  return datenTextur(daten, n, n);
}

/**
 * Textur direkt aus Bytes (kein 2D-Canvas): Das Hochladen einer GPU-beschleunigten Canvas in WebGL kann
 * eine Pixel-Rücklesung erzwingen („GPU stall due to ReadPixels“). Zeile 0 = unten (v = 0).
 */
function datenTextur(daten, b, h) {
  const t = new THREE.DataTexture(daten, b, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Helligkeitsverlauf des Lichtzelts: u = Azimut (von … bis), v = Höhe (Zeile 0 = oben). */
function zeltTextur(Z = STUDIO.zelt) {
  const H = STUDIO.hell;
  const B = 512;
  const Hp = 256;
  const daten = new Uint8Array(B * Hp * 4);
  const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < Hp; y++) {
    const h = (0.5 - (y + 0.5) / Hp) * Z.hoehe;                    // Höhe über dem Stück
    const el = THREE.MathUtils.radToDeg(Math.atan2(h, Z.radius));   // Höhenwinkel
    const senkrecht = (1 - glatt(Z.oben[0], Z.oben[1], el)) * glatt(Z.unten[0], Z.unten[1], el);
    for (let x = 0; x < B; x++) {
      const az = Z.von + ((x + 0.5) / B) * (Z.bis - Z.von);
      const seite = (Z.hintenRest + (1 - Z.hintenRest) * (1 - glatt(Z.voll, Z.rand, Math.abs(az)))) * (1 - Z.verlauf * glatt(-120, 120, az));
      const kante = glatt(Math.abs(Z.von), Math.abs(Z.von) - 6, Math.abs(az)); // Naht hinten weich
      const dx = (az - H.winkel) / H.breite;
      const dy = (el - H.hoehe) / (H.breite * 0.8);
      const hell = H.staerke * Math.exp(-(dx * dx + dy * dy) * 2);
      // 0…1 in der Textur, die Stärke > 1 kommt über die Materialfarbe
      const wert = Math.min(1, (seite * senkrecht * kante * 0.6 + hell * senkrecht * 0.4));
      const o = ((Hp - 1 - y) * B + x) * 4; // Zeile y = oben → in der Textur unten zählen (v = 1 oben)
      daten[o] = daten[o + 1] = daten[o + 2] = Math.round(wert * 255);
      daten[o + 3] = 255;
    }
  }
  return datenTextur(daten, B, Hp);
}

// ---------- Nur eine Bühne zeichnet ----------
// Jede 3D-Bühne meldet, wie viel von ihr im Bild ist. Zeichnen darf nur die mit dem größten
// Anteil. Ändert sich das, bekommen alle Bühnen Bescheid (z. B. um ein verpasstes Bild nachzuholen).
// Vorrang hat die zuletzt bediente Bühne (Zeiger darauf, Klick, Fokus: buehneBedient), solange sie
// im Bild ist. Auf den Kategorie-Seiten sind das der kleine Ring und das Produkt-3D (Nachtrag 8).

const buehnen = new Map();
let vorne = null;
let bedient = null;

function vorneWaehlen() {
  let beste = null;
  if (bedient && buehnen.get(bedient)?.anteil > 0) beste = bedient;
  else {
    let max = 0;
    for (const [n, b] of buehnen) if (b.anteil > max) { max = b.anteil; beste = n; }
  }
  if (beste === vorne) return;
  vorne = beste;
  for (const b of buehnen.values()) b.geaendert();
}

export function buehneMelden(name, anteil, geaendert) {
  buehnen.set(name, { anteil, geaendert });
  vorneWaehlen();
}

/** Die Besucherin bedient diese Bühne: Sie darf zeichnen, solange sie im Bild ist. */
export function buehneBedient(name) {
  if (bedient === name) return;
  bedient = name;
  vorneWaehlen();
}

export const darfZeichnen = (name) => vorne === name;

// ---------- Warme Bokeh-Lichter (ein einziges THREE.Points, ein Draw-Call) ----------
// Die Lichter stehen fest im Raum, die Kamera fliegt im Intro hindurch: echte Parallaxe.
// Nahe Lichter sind groß und weich, ferne klein und scharf. Die Mitte bleibt frei (Abstand zur
// Ringachse > Ringradius), damit kein Licht den Ring verdeckt. Ein kleiner Teil steht hinter dem
// Ring und bleibt im Ruhezustand als schwacher Hintergrund (uRuhe), die übrigen blendet uFlug aus.

export function erzeugeLichter() {
  const viele = !window.matchMedia('(pointer: coarse)').matches && window.innerWidth > 700;
  const n = viele ? 300 : 120;
  const pos = new Float32Array(n * 3);
  const farbe = new Float32Array(n * 3);
  const info = new Float32Array(n * 3); // Phase, 1 = Flug-Licht / 0 = Hintergrund, Größe
  const farben = [[1.0, 0.7, 0.3], [1.0, 0.52, 0.16], [1.0, 0.86, 0.66]]; // gold, bernstein, warmweiß
  const zufall = zufallsFolge(7); // feste Folge: jedes Mal dasselbe Bild
  for (let i = 0; i < n; i++) {
    const hintergrund = i < n * 0.16;
    const wink = zufall() * Math.PI * 2;
    let x;
    let y;
    let tiefe;
    if (hintergrund) {
      tiefe = -5 - zufall() * 12;               // hinter dem Ring
      const halbH = (5.5 - tiefe) * 0.25;       // halbe Bildhöhe in dieser Tiefe (ungefähr)
      const r = 0.55 + 0.45 * Math.sqrt(zufall());
      x = Math.cos(wink) * r * halbH * 1.7;
      y = Math.sin(wink) * r * halbH;
    } else {
      // Jedes Licht ist für einen Moment des Flugs gedacht: Steht die Kamera bei `kamera`, liegt es
      // `abstand` vor ihr und gut im Bild. So fliegen während der ganzen Fahrt Lichter vorbei.
      // Mitte frei: Abstand zur Achse ≥ 2,1 (Ring 1,2); da die Lichter vor dem Ring stehen,
      // erscheinen sie aus Sicht der Kamera immer weiter außen als der Ringrand.
      const kamera = 6 + zufall() * 42;
      const abstand = 3 + zufall() * 12;
      tiefe = Math.max(0.5, kamera - abstand);
      const rho = Math.max(2.1, (0.12 + zufall() * 0.33) * abstand);
      x = Math.cos(wink) * rho * 1.4;
      y = Math.sin(wink) * rho * 0.8;
    }
    pos.set([x, y, tiefe], i * 3);
    farbe.set(farben[Math.floor(zufall() * farben.length)], i * 3);
    info.set([zufall(), hintergrund ? 0 : 1, 0.6 + zufall() * 0.8], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('farbe', new THREE.BufferAttribute(farbe, 3));
  geo.setAttribute('info', new THREE.BufferAttribute(info, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixel: { value: 1000 },  // Weltgröße → Gerätepixel (in groesse() gesetzt)
      uFlug: { value: 1 },      // Sichtbarkeit der Flug-Lichter
      uRuhe: { value: 0.4 },    // Sichtbarkeit der Hintergrund-Lichter
      uZeit: { value: 0 },      // Funkeln, läuft nur während des Intros
      uFokus: { value: 10 },    // Kameraabstand zum Ring = Schärfeebene
      uBlende: { value: 0.9 },  // wie stark Lichter außerhalb der Schärfeebene verschwimmen
    },
    vertexShader: /* glsl */ `
      attribute vec3 farbe;
      attribute vec3 info;
      uniform float uPixel, uFlug, uRuhe, uZeit, uFokus, uBlende;
      varying vec3 vFarbe;
      varying float vStaerke;
      varying float vSchaerfe;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float tiefe = max(-mv.z, 0.01);
        // Wie bei einer Kamera, die auf den Ring scharf stellt: Unschärfekreis wächst mit dem
        // Abstand zur Schärfeebene. Nahe Lichter werden große, weiche Scheiben, ferne kleine Punkte.
        float scharf = uPixel * 0.045 * info.z / tiefe;
        float kreis = uBlende * uPixel * abs(1.0 / tiefe - 1.0 / uFokus) * info.z;
        float groesse = clamp(max(scharf, kreis), 2.0, 260.0);
        gl_PointSize = groesse;
        float unschaerfe = clamp((kreis - scharf) / groesse * 1.5, 0.0, 1.0);
        float energie = clamp(pow(max(scharf, 4.0) / groesse, 0.8) * 2.5, 0.12, 1.0); // große Scheiben sind dunkler
        float funkeln = 0.82 + 0.18 * sin(uZeit * 2.1 + info.x * 6.2832);
        float sichtbar = mix(uRuhe, uFlug, info.y);
        float nahAus = smoothstep(0.4, 1.8, tiefe);               // direkt vor der Kamera ausblenden
        vStaerke = 1.6 * funkeln * sichtbar * nahAus * energie;
        vSchaerfe = 1.0 - unschaerfe;
        vFarbe = farbe;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vFarbe;
      varying float vStaerke;
      varying float vSchaerfe;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float gauss = exp(-d * d * 5.0);                                        // fern: kleiner, scharfer Punkt
        float scheibe = smoothstep(1.0, 0.6, d) * (0.7 + 0.3 * smoothstep(0.4, 0.9, d)); // nah: Bokeh-Scheibe
        float a = mix(scheibe * 0.6, gauss, vSchaerfe) * vStaerke;
        gl_FragColor = vec4(vFarbe * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const punkte = new THREE.Points(geo, material);
  punkte.frustumCulled = false;
  return punkte;
}

/** Kleiner Zufallsgenerator mit festem Startwert (mulberry32). */
export function zufallsFolge(start) {
  let s = start >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Glanzsterne: ein Mesh aus Vierecken, ein Draw-Call, additiv ----------
// Jedes Viereck ist ein Glanzstern mit weichem Kern und 4 bzw. 6 feinen Strahlen. WO ein Stern sitzt
// und wie hell er ist, bestimmt der Aufrufer aus einer echten Spiegelung (Halbvektor Licht/Kamera). Die Vierecke drehen sich zur Kamera (Billboard). Mittelpunkt, Größe,
// Stärke, Drehung und Art setzt der Aufrufer je Bild mit setze(); fertig() lädt die Werte hoch.

export function erzeugeGlanz(anzahl = 3) {
  const n = anzahl;
  const pos = new Float32Array(n * 12);
  const ecke = new Float32Array(n * 8);
  const werte = new Float32Array(n * 16); // Größe, Stärke, Drehung, Art (0 = weicher Schein, 1 = 4 Strahlen, 2 = 6 Strahlen)
  const index = [];
  const ecken = [-1, -1, 1, -1, 1, 1, -1, 1];
  for (let i = 0; i < n; i++) {
    ecke.set(ecken, i * 8);
    const o = i * 4;
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aWerte = new THREE.BufferAttribute(werte, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos);
  geo.setAttribute('aEcke', new THREE.BufferAttribute(ecke, 2));
  geo.setAttribute('aWerte', aWerte);
  geo.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uStern: { value: new THREE.Vector3(1.0, 0.9, 0.74) },
      uSchein: { value: new THREE.Vector3(1.0, 0.78, 0.5) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aEcke;
      attribute vec4 aWerte;
      varying vec2 vP;
      varying float vStaerke;
      varying float vArt;
      void main() {
        vec4 mv = viewMatrix * vec4(position, 1.0);
        float c = cos(aWerte.z), s = sin(aWerte.z);
        mv.xy += vec2(c * aEcke.x - s * aEcke.y, s * aEcke.x + c * aEcke.y) * aWerte.x;
        vP = aEcke;
        vStaerke = aWerte.y;
        vArt = aWerte.w;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uStern;
      uniform vec3 uSchein;
      varying vec2 vP;
      varying float vStaerke;
      varying float vArt;
      float strahl(vec2 p, float w, float laenge) {
        vec2 d = vec2(cos(w), sin(w));
        float l = abs(dot(p, d)) / laenge;
        float q = abs(dot(p, vec2(-d.y, d.x)));
        return exp(-q / (0.012 + 0.03 * l)) * pow(max(1.0 - l, 0.0), 2.5);
      }
      void main() {
        if (vStaerke <= 0.0) discard;
        float r = length(vP);
        float kern = exp(-r * r * 90.0) * 1.4 + exp(-r * r * 12.0) * 0.16;
        if (vArt < 0.5) {
          // weicher Lichtschein (Hero-Ring): heller Kern, warmer Hof, kein Strahl
          float schein = exp(-r * r * 140.0) * 1.2 + exp(-r * r * 18.0) * 0.42 + exp(-r * r * 4.0) * 0.16;
          // Alpha = hellster Kanal (gültig vormultipliert): auf Schwarz dasselbe Bild wie reines Addieren,
          // aber der Schein bleibt in Kopien der Leinwand erhalten (Standbild/Morph, ring.js, Nachtrag 11)
          vec3 farbe = uSchein * schein * vStaerke;
          gl_FragColor = vec4(farbe, min(1.0, max(farbe.r, max(farbe.g, farbe.b))));
          return;
        }
        float st = vArt < 1.5
          ? strahl(vP, 0.0, 1.0) + 0.7 * strahl(vP, 1.5708, 0.65)
          : strahl(vP, 0.0, 1.0) + 0.55 * strahl(vP, 1.0472, 0.7) + 0.55 * strahl(vP, 2.0944, 0.7);
        // Alpha 0: nur Licht addieren, die durchsichtige Leinwand bleibt durchsichtig (sonst dunkle Rechtecke)
        gl_FragColor = vec4(uStern * (kern + st) * vStaerke, 0.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true, // ergibt ONE, ONE: Farbe wird addiert (Sterne: Alpha 0, Schein: siehe oben)
  });
  const objekt = new THREE.Mesh(geo, material);
  objekt.frustumCulled = false;
  objekt.renderOrder = 3;
  return {
    objekt,
    setze(i, p, groesse, staerke, drehung = 0, art = 1) {
      for (let k = 0; k < 4; k++) {
        pos.set([p.x, p.y, p.z], (i * 4 + k) * 3);
        werte.set([groesse, Math.max(0, staerke), drehung, art], (i * 4 + k) * 4);
      }
    },
    fertig() { aPos.needsUpdate = true; aWerte.needsUpdate = true; },
  };
}
