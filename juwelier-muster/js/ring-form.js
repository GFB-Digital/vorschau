// ring-form.js – Form des Goldrings (Ehering mit Komfortprofil) und Gravur der Kategorien
//
// Form: Prinzip wie THREE.LatheGeometry, ein Querschnitt (Superellipse) wird um die Ringachse
// gedreht. Eigene Umsetzung, weil
//   1. die Normalen exakt aus der Formel kommen (glatte, saubere Spiegelungen ohne Naht),
//   2. die UVs für die Gravur passen müssen: u = Umfang (0…1), v = Ringbreite (0…1) auf der
//      Außenseite. Die Innenseite bekommt v < 0 bzw. v > 1 und zeigt damit nur den leeren Rand
//      der Textur (ClampToEdge), also keine Schrift.
//
// Warum Gravur? Ein glatter Ring sieht beim Drehen um die eigene Achse immer gleich aus.
// Die fünf eingravierten Kategorien im Abstand von 72° sind die Raststellungen des Drehrads.
//
// Achse des Rings = Z. Kategorie k liegt bei -90° + k·72° um die Achse, d. h. von vorne gesehen
// rechts neben der vorherigen (ring.js dreht die gewählte Kategorie nach vorne).

// Form wie im GIF „Goldring in eleganter Drehung“: schmales, dünnes, flaches Band mit leicht
// gerundeten Kanten. Bandhöhe ≈ 16,7 % des Außendurchmessers (GIF ≈ 13 %, etwas höher für die Gravur).
export const RING = {
  innenRadius: 1.0,   // Einheit frei gewählt
  dicke: 0.09,        // dünnes Band
  breite: 0.36,       // Bandhöhe entlang der Achse
  rundung: 5,         // Superellipse: 2 = oval, größer = flacher (flache Außenseite, schmale runde Kanten)
  profilPunkte: 56,
  segmente: 360,
};
RING.aussenRadius = RING.innenRadius + RING.dicke;

export function erzeugeRingGeometrie(THREE, m = RING) {
  const rm = m.innenRadius + m.dicke / 2;
  const a = m.breite / 2;
  const b = m.dicke / 2;
  const n = m.rundung;
  const S = m.segmente;
  const P = m.profilPunkte;
  const hoch = (x, e) => Math.sign(x) * Math.abs(x) ** e;

  // Querschnitt: t = 0 ist die Mitte der Außenseite, t = ±π die Mitte der Innenseite.
  // Der Punkt bei t = ±π ist doppelt (UV-Naht der Innenseite, dort ist ohnehin keine Schrift).
  const profil = [];
  for (let j = 0; j <= P; j++) {
    const t = -Math.PI + (j / P) * Math.PI * 2;
    const c = Math.cos(t);
    const s = j === 0 ? -0 : j === P ? 0 : Math.sin(t);
    const x = b * hoch(c, 2 / n);
    const z = a * hoch(s, 2 / n);
    // Normale = Gradient von |x/b|^n + |z/a|^n
    let nx = hoch(c, (2 * (n - 1)) / n) / b;
    let nz = hoch(s, (2 * (n - 1)) / n) / a;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    let v;
    if (Math.abs(t) <= Math.PI / 2) v = 0.5 + (0.5 * z) / a;   // Außenseite: linear über die Breite
    else if (t > 0) v = 1.5 - (0.5 * z) / a;                    // Innenseite oben → v 1 … 1,5
    else v = -0.5 - (0.5 * z) / a;                              // Innenseite unten → v 0 … -0,5
    profil.push({ x, z, nx, nz, v });
  }

  const anzahl = (S + 1) * (P + 1);
  const pos = new Float32Array(anzahl * 3);
  const nor = new Float32Array(anzahl * 3);
  const uv = new Float32Array(anzahl * 2);
  let i = 0;
  let k = 0;
  for (let su = 0; su <= S; su++) {
    const phi = (su / S) * Math.PI * 2;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    for (const p of profil) {
      const r = rm + p.x;
      pos[i] = r * cos; nor[i++] = p.nx * cos;
      pos[i] = r * sin; nor[i++] = p.nx * sin;
      pos[i] = p.z; nor[i++] = p.nz;
      uv[k++] = su / S;
      uv[k++] = p.v;
    }
  }

  const index = new Uint32Array(S * P * 6);
  let q = 0;
  for (let su = 0; su < S; su++) {
    for (let j = 0; j < P; j++) {
      const p1 = su * (P + 1) + j;
      const p2 = (su + 1) * (P + 1) + j;
      const p3 = p2 + 1;
      const p4 = p1 + 1;
      index[q++] = p1; index[q++] = p2; index[q++] = p4;
      index[q++] = p2; index[q++] = p3; index[q++] = p4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ---------- Gravur ----------
// Der Ring ist glatt hochglanzpoliert, innen wie außen. Die Wörter werden in eine breite Leinwand
// geschrieben (Breite = Umfang, Höhe = Ringbreite, gleicher Maßstab), weichgezeichnet (Schräge der
// Gravurkante) und daraus zwei Texturen erzeugt:
//   normalMap: die Kanten der vertieften Buchstaben fangen das Licht anders ein,
//   detail:    R = Verdunkelung (aoMap), G = Rauheit (roughnessMap), B = Metallanteil (metalnessMap).
// So sind die Buchstaben auf dem spiegelnden Gold dunkler, matt und vertieft, mit dunkler Patina.
// Die dunkle Grundfarbe der Patina und die feine Lichtkante an der Gravurkante setzt ring.js im
// Shader (aus R der detail-Textur bzw. aus der Normal-Map), siehe glanzRuhig().

export const GRAVUR_RAUHEIT = { glatt: 0.15, gravur: 0.78 };
export const GRAVUR_AO = 0.8; // R der detail-Textur = 1 − GRAVUR_AO · Maske (ring.js rechnet die Maske daraus zurück)

export function erzeugeGravur(THREE, woerter, schrift, m = RING, { breite: B = 4096 } = {}) {
  const H = Math.round((B * m.breite) / (2 * Math.PI * m.aussenRadius) / 4) * 4; // gleicher Maßstab
  const leinwand = document.createElement('canvas');
  leinwand.width = B;
  leinwand.height = H;
  const ctx = leinwand.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, B, H);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';

  // Einheitliche Schriftgröße: das längste Wort darf höchstens 66° des Umfangs belegen (72° je
  // Stellung, die Raute dazwischen hat noch Platz), die Großbuchstaben höchstens 46 % der Bandhöhe.
  // Dazu eine Kontur um jeden Buchstaben: kräftigere Striche, auf einen Blick lesbar.
  const sperrung = 0.08; // em
  const kontur = 0.035;  // em, Strichstärke der Kontur
  const breiteVon = (wort, px) => {
    ctx.font = `400 ${px}px ${schrift}`;
    let w = 0;
    for (const z of wort) w += ctx.measureText(z).width + sperrung * px;
    return w - sperrung * px;
  };
  const maxBreite = (B * 66) / 360;
  const laengstes = woerter.reduce((x, y) => (breiteVon(x, 100) > breiteVon(y, 100) ? x : y));
  const px = Math.min((100 * maxBreite) / (breiteVon(laengstes, 100) + kontur * 100), (H * 0.46) / 0.7);
  ctx.font = `400 ${px}px ${schrift}`;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = kontur * px;
  ctx.lineJoin = 'round';
  const mass = ctx.measureText('H');
  const kapHoehe = mass.actualBoundingBoxAscent || px * 0.7;
  const grundlinie = H / 2 + kapHoehe / 2;

  // Jedes Wort mittig auf seiner Raststellung, auch über die Naht (u = 0/1) hinweg
  const zeichne = (fn) => { for (const versatz of [-B, 0, B]) fn(versatz); };
  woerter.forEach((wort, k) => {
    const grad = (((-90 + k * 72) % 360) + 360) % 360;
    const mitte = (grad / 360) * B;
    const w = breiteVon(wort, px);
    zeichne((versatz) => {
      let x = mitte - w / 2 + versatz;
      for (const z of wort) {
        ctx.fillText(z, x, grundlinie);
        ctx.strokeText(z, x, grundlinie);
        x += ctx.measureText(z).width + sperrung * px;
      }
    });
    // Kleine Raute zwischen zwei Wörtern
    const rMitte = (((grad + 36) % 360) / 360) * B;
    const r = kapHoehe * 0.16;
    zeichne((versatz) => {
      ctx.beginPath();
      ctx.moveTo(rMitte + versatz, H / 2 - r);
      ctx.lineTo(rMitte + versatz + r, H / 2);
      ctx.lineTo(rMitte + versatz, H / 2 + r);
      ctx.lineTo(rMitte + versatz - r, H / 2);
      ctx.fill();
    });
  });

  // Maske (0…1) lesen. Zwei Fassungen:
  //   scharf: nur die Kantenglättung der Schrift → Farbe, Patina und Mattheit (klare Buchstaben)
  //   maske:  leicht weichgezeichnet → nur für die schmale Schräge der Gravurkante (Normal-Map)
  // Früher bestimmte die stark weichgezeichnete Maske auch die Farbe: die Schrift wirkte verschwommen.
  const roh = ctx.getImageData(0, 0, B, H).data;
  const scharf = new Float32Array(B * H);
  for (let p = 0; p < B * H; p++) scharf[p] = roh[p * 4] / 255;
  const radius = Math.max(1, Math.round(px * 0.012));
  const maske = boxBlur(scharf, B, H, radius);

  const normal = new Uint8Array(B * H * 4);
  const detail = new Uint8Array(B * H * 4);
  const R = GRAVUR_RAUHEIT;
  const tiefe = 6; // Stärke der Gravurkanten (Höhe in Pixeln je Maskenstufe): tiefer eingraviert
  for (let y = 0; y < H; y++) {
    const yo = Math.max(0, y - 1);
    const yu = Math.min(H - 1, y + 1);
    for (let x = 0; x < B; x++) {
      const p = y * B + x;
      const xl = (x - 1 + B) % B;
      const xr = (x + 1) % B;
      const mk = scharf[p];
      // Höhe = -Maske (vertieft). Zeile 0 der Leinwand = oben = v 1 (flipY).
      const dhdu = -(maske[y * B + xr] - maske[y * B + xl]) * 0.5 * tiefe;
      const dhdv = (maske[yu * B + x] - maske[yo * B + x]) * 0.5 * tiefe;
      const l = Math.hypot(dhdu, dhdv, 1);
      const o = p * 4;
      normal[o] = ((-dhdu / l) * 0.5 + 0.5) * 255;
      normal[o + 1] = ((-dhdv / l) * 0.5 + 0.5) * 255;
      normal[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      normal[o + 3] = 255;
      detail[o] = (1 - GRAVUR_AO * mk) * 255;                        // aoMap (R): Buchstaben dunkler
      detail[o + 1] = (R.glatt + (R.gravur - R.glatt) * mk) * 255;  // roughnessMap (G): Buchstaben matt
      detail[o + 2] = (1 - 0.45 * mk) * 255;                       // metalnessMap (B): Patina
      detail[o + 3] = 255;
    }
  }

  const textur = (daten) => {
    const t = new THREE.DataTexture(daten, B, H, THREE.RGBAFormat);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  // DataTexture: Zeile 0 = v 0. Die Leinwand hat Zeile 0 oben → Zeilen umdrehen.
  return { normalMap: textur(spiegeleZeilen(normal, B, H)), detail: textur(spiegeleZeilen(detail, B, H)) };
}

function spiegeleZeilen(daten, B, H) {
  const aus = new Uint8Array(daten.length);
  const zeile = B * 4;
  for (let y = 0; y < H; y++) aus.set(daten.subarray(y * zeile, (y + 1) * zeile), (H - 1 - y) * zeile);
  return aus;
}

function boxBlur(ein, B, H, r) {
  const tmp = new Float32Array(B * H);
  const aus = new Float32Array(B * H);
  const f = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) {           // waagerecht (ringsum geschlossen)
    const z = y * B;
    let s = 0;
    for (let x = -r; x <= r; x++) s += ein[z + ((x + B) % B)];
    for (let x = 0; x < B; x++) {
      tmp[z + x] = s * f;
      s += ein[z + ((x + r + 1) % B)] - ein[z + ((x - r + B) % B)];
    }
  }
  for (let x = 0; x < B; x++) {           // senkrecht (Rand wiederholen)
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * B + x];
    for (let y = 0; y < H; y++) {
      aus[y * B + x] = s * f;
      s += tmp[Math.min(H - 1, y + r + 1) * B + x] - tmp[Math.max(0, y - r) * B + x];
    }
  }
  return aus;
}
