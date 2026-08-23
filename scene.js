import * as THREE from 'three';

const stage = document.querySelector('three-d-stage');
const { THREE: T } = await stage.ready;

/* ---------- plan frames (px of the surveyed plan) ---------------- */
const H = { W: 1230, D: 1340, S: 0.0067 };
const G = { W: 820,  D: 945,  S: 0.0080 };
let F = H;
const X = px => (px - F.W / 2) * F.S;
const Z = py => (py - F.D / 2) * F.S;
const L = px => px * F.S;

/* ---------- materials ------------------------------------------- */
const M = (name, o) => new T.MeshStandardMaterial(Object.assign({ name }, o));
const mat = {
  plaster:   M('plaster',      { color: 0xf4f1ea, roughness: .95 }),
  plasterIn: M('plaster_in',   { color: 0xeae5db, roughness: .96 }),
  wood:      M('oak',          { color: 0xb2854f, roughness: .68 }),
  woodDark:  M('walnut',       { color: 0x59422c, roughness: .6 }),
  white:     M('lacquer',      { color: 0xf7f6f3, roughness: .38 }),
  marble:    M('marble',       { color: 0xf8f7f3, roughness: .18, metalness: .04 }),
  fabric:    M('linen',        { color: 0xd7d0c2, roughness: .96 }),
  fabricGrey:M('linen_grey',   { color: 0x878e97, roughness: .96 }),
  charcoal:  M('charcoal',     { color: 0x353538, roughness: .78 }),
  steel:     M('steel',        { color: 0xb7bcc2, roughness: .3, metalness: .45 }),
  porcelain: M('porcelain',    { color: 0xfcfdfe, roughness: .14 }),
  tile:      M('tile',         { color: 0x97a0a8, roughness: .42 }),
  glass:     M('glass',        { color: 0x4fc8ee, roughness: .02, metalness: .0, transparent: true, opacity: .42,
                                 emissive: new T.Color(0x2e9fd0), emissiveIntensity: .55 }),
  alu:       M('aluminium',    { color: 0x4e5257, roughness: .35, metalness: .6 }),
  shutter:   M('shutter',      { color: 0x9aa0a8, roughness: .55, metalness: .2 }),
  shutterOn: M('shutter_slat', { color: 0x2f343b, roughness: .5, metalness: .25 }),
  leaf:      M('door_leaf',    { color: 0xf1efe9, roughness: .5 }),
  water:     M('water',        { color: 0x1d86aa, roughness: .06, metalness: .25, transparent: true, opacity: .82 }),
  deck:      M('deck_wood',    { color: 0x9a6d3a, roughness: .82 }),
  foliage:   M('foliage',      { color: 0x2e6a33, roughness: 1 }),
  trunk:     M('trunk',        { color: 0x4b3825, roughness: .96 }),
  pebble:    M('pebble',       { color: 0xdfdbcf, roughness: .9 }),
  rattan:    M('rattan',       { color: 0x8b6d45, roughness: .9 }),
  acBody:    M('ac_body',      { color: 0xe23a30, roughness: .32, metalness: .05 }),
  rug:       M('rug',          { color: 0x4b4137, roughness: 1 }),
  void:      M('shaft_void',   { color: 0x14161a, roughness: 1 }),
};

/* ---------- primitives ------------------------------------------ */
function box(g, name, m, px, py, w, d, h, yBase) {
  const mesh = new T.Mesh(new T.BoxGeometry(L(w), h, L(d)), m);
  mesh.name = name;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(X(px + w / 2), yBase + h / 2, Z(py + d / 2));
  g.add(mesh);
  return mesh;
}
function cyl(g, name, m, cx, cy, rpx, h, yBase, seg = 28) {
  const mesh = new T.Mesh(new T.CylinderGeometry(L(rpx), L(rpx), h, seg), m);
  mesh.name = name;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(X(cx), yBase + h / 2, Z(cy));
  g.add(mesh);
  return mesh;
}
function sphere(g, name, m, cx, cy, rpx, y, sy = 1) {
  const mesh = new T.Mesh(new T.SphereGeometry(L(rpx), 24, 18), m);
  mesh.name = name; mesh.scale.y = sy;
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(X(cx), y, Z(cy));
  g.add(mesh);
  return mesh;
}
const TEX = {
  house:  (window.__resources && window.__resources.texHouse)  || 'tex-house.png',
  garden: (window.__resources && window.__resources.texGarden) || 'tex-garden2.png',
};
const texLoader = new T.TextureLoader();
function loadTex(url, rep) {
  const t = texLoader.load(url);
  t.colorSpace = T.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); }
  return t;
}
function floorPlane(g, tex, w, d) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w * F.S, d * F.S), M('plan_floor', { map: tex, roughness: .82 }));
  mesh.name = 'floor_plan';
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
// Slab limited to a rectangle of the plan, with the texture cropped to match.
function floorPart(g, name, url, w, d, px, py, pw, ph) {
  const t = texLoader.load(url);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  t.repeat.set(pw / w, ph / d);
  t.offset.set(px / w, 1 - (py + ph) / d);
  const mesh = new T.Mesh(new T.PlaneGeometry(pw * F.S, ph * F.S), M('plan_floor', { map: t, roughness: .82 }));
  mesh.name = name;
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.position.set(X(px + pw / 2), 0, Z(py + ph / 2));
  g.add(mesh);
  return mesh;
}

/* ---------- openings (read off the plan) ------------------------- */
const SILL = .95, WINH = 1.55, DOORH = 2.15, WALLH = 2.72;
// [id, label, px, py, w, d, kind]
const OPENINGS = [
  ['win_kitchen',  'Ρολό Κουζίνας',              100,   5, 140,  20, 'win'],
  ['win_salon',    'Ρολό Σαλόνι',                395,   5, 255,  20, 'balcony'],
  ['win_bed1',     'Ρολό Κεντρικό Υπν/τιο',    875,   5, 215,  20, 'balcony'],
  ['win_bath',     'Παράθυρο λουτρού (φωταγωγός)', 295, 880, 12, 110, 'win', 'no-shutter'],
];

/* ---------- fixtures, grouped into zones ------------------------ */
// z = zone (the controllable entity), t = fixture type
const HOUSE_DEV = [
  { z: 's_spots',  t: 'spot',    p: [187, 78] },
  { z: 's_spots',  t: 'spot',    p: [181, 238] },
  { z: 's_spots',  t: 'spot',    p: [187, 395] },
  { z: 's_spots',  t: 'spot',    p: [95, 555] },
  { z: 's_spots',  t: 'spot',    p: [315, 555] },
  { z: 's_spots',  t: 'spot',    p: [445, 555] },
  { z: 's_spots',  t: 'spot',    p: [670, 555] },
  { z: 's_cove',   t: 'strip',   p: [400, 26, 250, 12], y: 2.5 },
  { z: 'k_cove',   t: 'strip',   p: [98, 60, 12, 400], y: 1.52 },
  { z: 'k_pendant',t: 'linear',  p: [258, 140, 24, 220], y: 1.95 },
  { z: 'v_cove',   t: 'strip',   p: [694, 34, 60, 10], y: 1.68 },
  { z: 's_sconce', t: 'lamp',     p: [620, 205] },
  { z: 's_sconce', t: 'walldisc', p: [560, 670], y: 1.7 },
  { z: 'hub',      t: 'hub',     p: [236, 638, 56, 34] },
  { z: 'ba_cove',  t: 'strip',   p: [45, 700, 10, 300], y: 2.35 },
  { z: 'ba_spots', t: 'spot',    p: [100, 720] },
  { z: 'ba_spots', t: 'spot',    p: [100, 850] },
  { z: 'ba_spots', t: 'spot',    p: [223, 940] },
  { z: 'b1_pend',  t: 'pendant', p: [985, 350] },
  { z: 'b1_cove',  t: 'strip',   p: [800, 30, 380, 10], y: 2.45 },
  { z: 'b1_readR', t: 'sconce',  p: [1180, 188] },
  { z: 'b1_readL', t: 'sconce',  p: [1180, 500] },
  { z: 'b2_pend',  t: 'pendant', p: [1030, 1100] },
  { z: 'b2_readR', t: 'sconce',  p: [1186, 950] },
  { z: 'b2_readL', t: 'sconce',  p: [1186, 1258] },
  { z: 'h_spots',  t: 'spot',    p: [505, 745] },
  { z: 'h_spots',  t: 'spot',    p: [775, 745] },
  { z: 'exhaust',  t: 'exhaust', p: [660, 760] },
  { z: 'boiler',   t: 'boiler',  p: [1100, 700, 74, 46] },
  { z: 'panel',    t: 'panel',   p: [880, 818, 120, 22] },
  { z: 'leak_bath',t: 'leak',    p: [72, 990] },
  { z: 'ac_kitchen',t: 'acceil', p: [160, 425, 149, 104] },
  { z: 'ac_salon', t: 'ac',      p: [37, 60, 22, 280] },
  { z: 'ac_bed1',  t: 'ac',      p: [1171, 68, 24, 122] },
  { z: 'ac_bed2',  t: 'ac',      p: [762, 855, 110, 28] },
];

const GARDEN_DEV = [
  // επίτοιχα — ανατολικός και δυτικός τοίχος περίφραξης
  { z: 'g_amb',     t: 'wall',    p: [793, 130], y: 1.9 },
  { z: 'g_amb',     t: 'wall',    p: [793, 320], y: 1.9 },
  { z: 'g_amb',     t: 'wall',    p: [793, 510], y: 1.9 },
  { z: 'g_amb',     t: 'wall',    p: [793, 700], y: 1.9 },
  { z: 'g_amb',     t: 'wall',    p: [26, 429],  y: 1.9 },
  { z: 'g_amb',     t: 'wall',    p: [26, 704],  y: 1.9 },
  // επίτοιχα στον τοίχο του σπιτιού (νότια)
  { z: 'g_ext',     t: 'wall',    p: [300, 918], y: 2.0 },
  { z: 'g_ext',     t: 'wall',    p: [560, 918], y: 2.0 },
  // κρυφός φωτισμός κάτω από το παγκάκι
  { z: 'g_bench',   t: 'strip',   p: [440, 888, 320, 10], y: .16 },
  // καρφωτά στη φύτευση πίσω από την πισίνα
  { z: 'g_spike',   t: 'bollard', p: [318, 39] },
  { z: 'g_spike',   t: 'bollard', p: [474, 39] },
  { z: 'g_spike',   t: 'bollard', p: [630, 39] },
  { z: 'g_spike',   t: 'bollard', p: [786, 39] },
  // σποτ πέργκολας
  { z: 'g_pergola', t: 'wall',    p: [140, 74],  y: 2.25 },
  { z: 'g_pergola', t: 'wall',    p: [140, 145], y: 2.25 },
  { z: 'valve_irr',  t: 'valve',   p: [46, 830] },
  { z: 'valve_pool', t: 'valve',   p: [96, 830] },
  { z: 'pool_l',    t: 'pool',    p: [540, 170] },
  { z: 'pool_pump', t: 'pump',    p: [268, 158, 34, 54] },
];

// zone id -> { label, t, dim?, ga } — ga = KNX group address από το ETS
const ZONES = {
  s_spots:   { label: 'Σποτ Σαλόνι', t: 'light', ga: '0/0/1' },
  s_cove:    { label: 'Κρυφός Κουρτινιέρας Σαλόνι', t: 'light', dim: true, ga: '0/0/37' },
  k_cove:    { label: 'Κρυφός Πάγκου Κουζίνας', t: 'light', dim: true, ga: '0/0/42' },
  k_pendant: { label: 'Κρεμαστό Νησίδας Κουζίνας', t: 'light', dim: true, ga: '0/0/47' },
  v_cove:    { label: 'Κρυφός Βιτρίνας', t: 'light', dim: true, ga: '0/0/52' },
  s_sconce:  { label: 'Απλίκα Σαλόνι + φωτιστικό δαπέδου', t: 'light', ga: '0/0/3' },
  ba_cove:   { label: 'Κρυφός Λουτρό', t: 'light', ga: '0/0/23' },
  ba_spots:  { label: 'Σποτ Λουτρό', t: 'light', ga: '0/0/21' },
  b1_pend:   { label: 'Κρεμαστό Κεντρικού Υπν/τίου', t: 'light', ga: '0/0/7' },
  b1_cove:   { label: 'Κρυφός Κεντρικού Υπν/τίου', t: 'light', ga: '0/0/9' },
  b1_readR:  { label: 'Reading Light δεξιά', t: 'light', ga: '0/0/13' },
  b1_readL:  { label: 'Reading Light αριστερά', t: 'light', ga: '0/0/11' },
  b2_pend:   { label: 'Κρεμαστό Υπν/τίου 2', t: 'light', ga: '0/0/15' },
  b2_readR:  { label: 'Reading Light δεξιά', t: 'light', ga: '0/0/19' },
  b2_readL:  { label: 'Reading Light αριστερά', t: 'light', ga: '0/0/17' },
  h_spots:   { label: 'Σποτ Διάδρομος', t: 'light', ga: '0/0/57' },
  exhaust:   { label: 'Εξαερισμός', t: 'exhaust', ga: '0/0/35' },
  boiler:    { label: 'Θερμοσίφωνας (eWeLink)', t: 'boiler', ga: '0/0/5' },
  panel:     { label: 'Ηλ. πίνακας · ABB IPS/S 3.1.1', t: 'panel' },
  leak_bath: { label: 'Διαρροή νερού SNZB-05P', t: 'leak' },
  hub:       { label: 'HA Green · Router · Zigbee', t: 'hub' },
  valve_irr: { label: 'Πότισμα SWV-BSP', t: 'valve' },
  valve_pool:{ label: 'Πλήρωση πισίνας SWV-BSP', t: 'valve' },
  ac_kitchen:{ label: 'Κλιματιστικό οροφής κουζίνας', t: 'ac' },
  ac_salon:  { label: 'Κλιματιστικό σαλονιού', t: 'ac' },
  ac_bed1:   { label: 'Κλιματιστικό υπν. 1', t: 'ac' },
  ac_bed2:   { label: 'Κλιματιστικό υπν. 2', t: 'ac' },
  g_amb:     { label: 'Απλίκες Περιβάλλοντα Χώρου', t: 'light', ga: '0/0/27' },
  g_ext:     { label: 'Απλίκες Εξωτερικές', t: 'light', ga: '0/0/25' },
  g_bench:   { label: 'Κρυφός Εξωτερικός Παγκάκι', t: 'light', ga: '0/0/33' },
  g_spike:   { label: 'Φωτισμός Φύτευσης', t: 'light', ga: '0/0/29' },
  g_pergola: { label: 'Φωτισμός Πέργκολας', t: 'light', ga: '0/0/31' },
  pool_l:    { label: 'Φως πισίνας', t: 'pool' },
  pool_pump: { label: 'Μηχανοστάσιο πισίνας', t: 'pump' },
};

const GROUPS = {
  house: [
    ['ΣΑΛΟΝΙ · ΚΟΥΖΙΝΑ', ['s_spots', 's_cove', 'k_cove', 'k_pendant', 'v_cove', 's_sconce', 'ac_salon', 'ac_kitchen']],
    ['ΚΕΝΤΡΙΚΟ ΥΠΝΟΔΩΜΑΤΙΟ', ['b1_pend', 'b1_cove', 'b1_readR', 'b1_readL', 'ac_bed1']],
    ['ΥΠΝΟΔΩΜΑΤΙΟ 2', ['b2_pend', 'b2_readR', 'b2_readL', 'ac_bed2']],
    ['ΛΟΥΤΡΟ', ['ba_cove', 'ba_spots', 'leak_bath']],
    ['ΔΙΑΔΡΟΜΟΣ · ΒΟΗΘΗΤΙΚΑ', ['h_spots', 'exhaust', 'boiler', 'panel', 'hub']],
  ],
  garden: [
    ['ΑΠΛΙΚΕΣ', ['g_amb', 'g_ext']],
    ['ΠΕΡΓΚΟΛΑ · ΠΑΓΚΑΚΙ', ['g_pergola', 'g_bench']],
    ['ΦΥΤΕΥΣΗ', ['g_spike']],
    ['ΠΙΣΙΝΑ · ΝΕΡΟ', ['pool_l', 'pool_pump', 'valve_pool', 'valve_irr']],
  ],
};

const WARM = 0xffcf8a, COOL = 0x8fd8ff, BORDEAUX = 0xd1004f, POOLC = 0x7ee6ff;
const state = {};
const devices = {};
const covers = [];
Object.keys(ZONES).forEach(id => { state[id] = false; });
['s_cove', 's_spots', 'b1_readR', 'pool_l', 'g_amb', 'g_bench', 'hub', 'panel'].forEach(id => { state[id] = true; });

/* ---------- device meshes --------------------------------------- */
const bulbMat = color => M('bulb', { color: 0x3f5fd0, emissive: new T.Color(color), emissiveIntensity: 0, roughness: .35 });
const CEIL = 2.62;

function zoneRec(parent, zid) {
  if (devices[zid]) return devices[zid];
  const z = ZONES[zid];
  const g = new T.Group(); g.name = 'zone_' + zid;
  parent.add(g);
  const rec = { def: { id: zid, label: z.label, t: z.t, dim: !!z.dim },
    group: g, bulbs: [], lights: [], spins: [], hit: [] };
  devices[zid] = rec;
  return rec;
}

function buildDevice(parent, d) {
  const zid = d.z;
  const rec = zoneRec(parent, zid);
  const g = rec.group;
  const tag = zid + '_' + rec.bulbs.length;
  const color = d.t === 'exhaust' ? BORDEAUX : d.t === 'pool' ? POOLC : d.t === 'ac' || d.t === 'acceil' ? COOL : WARM;
  const bm = bulbMat(color);
  rec.bulbs.push(bm);
  const addLight = (c, dist, x, y, zz) => {
    const l = new T.PointLight(c, 0, dist, 2);
    l.position.set(x, y, zz);
    l.visible = false;
    g.add(l);
    rec.lights.push(l);
  };

  if (d.t === 'strip' || d.t === 'linear') {
    const [px, py, w, dd] = d.p;
    const y = d.y ?? CEIL;
    const housing = box(g, 'led_housing_' + tag, mat.charcoal, px, py, w, dd, .05, y + .05);
    const m = box(g, 'led_' + tag, bm, px + 1, py + 1, w - 2, dd - 2, .03, y);
    rec.hit.push(m, housing);
    addLight(color, L(Math.max(w, dd)) * 1.6, X(px + w / 2), y - .08, Z(py + dd / 2));
  } else if (d.t === 'spot') {
    const [cx, cy] = d.p;
    const trim = cyl(g, 'trim_' + tag, mat.white, cx, cy, 11, .035, CEIL);
    const b = cyl(g, 'bulb_' + tag, bm, cx, cy, 8, .02, CEIL - .01);
    rec.hit.push(trim, b);
    addLight(color, 4.4, X(cx), CEIL - .12, Z(cy));
  } else if (d.t === 'pendant') {
    const [cx, cy] = d.p;
    const rod = cyl(g, 'rod_' + tag, mat.charcoal, cx, cy, 1.6, .5, 2.12);
    const shade = new T.Mesh(new T.CylinderGeometry(L(30), L(17), .18, 26, 1, true), mat.rattan);
    shade.name = 'shade_' + tag; shade.castShadow = true;
    shade.position.set(X(cx), 2.05, Z(cy));
    g.add(shade);
    const b = sphere(g, 'bulb_' + tag, bm, cx, cy, 9, 1.99);
    rec.hit.push(shade, b, rod);
    addLight(color, 6, X(cx), 1.93, Z(cy));
  } else if (d.t === 'sconce' || d.t === 'wall') {
    const [cx, cy] = d.p;
    const y = d.y ?? 1.5;
    const body = box(g, 'sconce_' + tag, mat.charcoal, cx - 7, cy - 7, 14, 14, .1, y);
    const b = sphere(g, 'bulb_' + tag, bm, cx, cy, 6, y + .06);
    rec.hit.push(body, b);
    addLight(color, 3.2, X(cx), y + .05, Z(cy));
  } else if (d.t === 'lamp') {
    const [cx, cy] = d.p;
    cyl(g, 'lampbase_' + tag, mat.charcoal, cx, cy, 16, .03, 0);
    const stem = cyl(g, 'lampstem_' + tag, mat.charcoal, cx, cy, 2.4, 1.3, .03);
    const shade = new T.Mesh(new T.CylinderGeometry(L(24), L(15), .24, 22, 1, true), mat.rattan);
    shade.name = 'lampshade_' + tag; shade.castShadow = true;
    shade.position.set(X(cx), 1.46, Z(cy));
    g.add(shade);
    const b = sphere(g, 'bulb_' + tag, bm, cx, cy, 8, 1.42);
    rec.hit.push(shade, b, stem);
    addLight(color, 4.5, X(cx), 1.4, Z(cy));
  } else if (d.t === 'ac') {
    const [px, py, w, dd] = d.p;
    const body = box(g, 'ac_' + tag, mat.acBody, px, py, w, dd, .3, 2.0);
    const vent = box(g, 'ac_vent_' + tag, bm, px + 2, py + 2, w - 4, dd - 4, .04, 1.97);
    rec.hit.push(body, vent);
    addLight(COOL, 3, X(px + w / 2), 1.85, Z(py + dd / 2));
  } else if (d.t === 'acceil') {
    const [px, py, w, dd] = d.p;
    const yb = CEIL - .25;
    const body = box(g, 'acceil_' + tag, mat.acBody, px, py, w, dd, .25, yb);
    const grille = box(g, 'acceil_grille_' + tag, bm, px + 12, py + 10, w - 24, dd - 20, .04, yb - .03);
    rec.hit.push(body, grille);
    addLight(COOL, 3.4, X(px + w / 2), yb - .15, Z(py + dd / 2));
  } else if (d.t === 'exhaust') {
    const [cx, cy] = d.p;
    const bodyM = M('exhaust_body', { color: 0x8d0038, roughness: .5 });
    const housing = cyl(g, 'exhaust_housing_' + tag, bodyM, cx, cy, 22, .12, CEIL - .04);
    const rotor = new T.Group(); rotor.name = 'exhaust_rotor_' + tag;
    rotor.position.set(X(cx), CEIL - .02, Z(cy));
    for (let i = 0; i < 4; i++) {
      const bl = new T.Mesh(new T.BoxGeometry(L(30), .01, L(9)), bodyM);
      bl.name = 'exhaust_blade_' + i; bl.position.set(L(15), 0, 0);
      const pivot = new T.Group(); pivot.rotation.y = (i * Math.PI) / 2; pivot.add(bl);
      rotor.add(pivot);
    }
    g.add(rotor);
    const duct = cyl(g, 'exhaust_duct_' + tag, bodyM, cx, cy, 12, .34, CEIL - .02);
    rec.hit.push(housing, duct);
    rec.spins.push(rotor);
    addLight(BORDEAUX, 2.4, X(cx), CEIL - .2, Z(cy));
  } else if (d.t === 'pool') {
    const [cx, cy] = d.p;
    const b = cyl(g, 'poollight_' + tag, bm, cx, cy, 13, .06, -.05);
    rec.hit.push(b);
    addLight(POOLC, 3.8, X(cx), .05, Z(cy));
  } else if (d.t === 'bollard') {
    const [cx, cy] = d.p;
    const post = cyl(g, 'spike_' + tag, mat.charcoal, cx, cy, 6, .42, 0);
    const b = cyl(g, 'bulb_' + tag, bm, cx, cy, 7, .05, .42);
    rec.hit.push(post, b);
    addLight(WARM, 2.8, X(cx), .48, Z(cy));
  } else if (d.t === 'panel') {
    const [px, py, w, dd] = d.p;
    const cab = box(g, 'panel_' + tag, mat.white, px, py, w, dd, .55, 1.35);
    box(g, 'panel_din_' + tag, mat.charcoal, px + 6, py + 3, w - 12, dd - 6, .1, 1.62);
    const led = box(g, 'panel_led_' + tag, bm, px + w - 24, py + 3, 14, 6, .05, 1.9);
    rec.hit.push(cab, led);
    addLight(WARM, 1.2, X(px + w / 2), 1.5, Z(py + dd / 2));
  } else if (d.t === 'leak') {
    const [cx, cy] = d.p;
    const puck = cyl(g, 'leak_' + tag, mat.white, cx, cy, 14, .05, 0);
    const led = cyl(g, 'leak_led_' + tag, bm, cx, cy, 6, .02, .05);
    rec.hit.push(puck, led);
    addLight(0x3fd6ff, 1.4, X(cx), .12, Z(cy));
  } else if (d.t === 'walldisc') {
    const [cx, cy] = d.p;
    const y = d.y ?? 1.7;
    const back = cyl(g, 'walldisc_' + tag, mat.charcoal, cx, cy, 20, .06, y);
    const face = cyl(g, 'bulb_' + tag, bm, cx, cy, 17, .05, y + .06);
    rec.hit.push(back, face);
    addLight(color, 3.2, X(cx), y + .1, Z(cy));
  } else if (d.t === 'hub') {
    const [px, py, w, dd] = d.p;
    const Y = .46;   // πάνω στο έπιπλο της TV, στη μεσοτοιχία σαλονιού/λουτρού
    const green = box(g, 'hub_green_' + tag, mat.charcoal, px, py, 24, dd, .1, Y);
    box(g, 'hub_router_' + tag, mat.white, px + 30, py, 26, dd, .09, Y);
    const ant = cyl(g, 'hub_zigbee_' + tag, mat.charcoal, px + 12, py + dd + 12, 5, .24, Y, 10);
    const led = box(g, 'hub_led_' + tag, bm, px + 4, py + 4, 10, 6, .04, Y + .1);
    rec.hit.push(green, ant, led);
    addLight(0x4fd88a, 1.2, X(px + w / 2), Y + .2, Z(py + dd / 2));
  } else if (d.t === 'valve') {
    const [cx, cy] = d.p;
    const body = cyl(g, 'valve_' + tag, mat.charcoal, cx, cy, 14, .18, 0);
    const cap = cyl(g, 'valve_cap_' + tag, bm, cx, cy, 10, .05, .18);
    rec.hit.push(body, cap);
    addLight(0x3fd6ff, 1.6, X(cx), .28, Z(cy));
  } else if (d.t === 'pump' || d.t === 'boiler') {
    const [px, py, w, dd] = d.p;
    const h = d.t === 'boiler' ? .55 : .45;
    const yb = d.t === 'boiler' ? 1.72 : 0;
    const body = box(g, d.t + '_' + tag, mat.steel, px, py, w, dd, h, yb);
    const led = box(g, d.t + '_led_' + tag, bm, px + 6, py + dd - 8, 10, 6, .06, yb + h - .2);
    rec.hit.push(body, led);
  }

  rec.hit.forEach(m => { m.userData.devId = zid; });
}

/* ---------- house ----------------------------------------------- */
function buildHouse() {
  F = H;
  const g = new T.Group(); g.name = 'house';
  floorPart(g, 'floor_main', TEX.house, H.W, H.D, 0, 0, 1230, 1040);
  floorPart(g, 'floor_bed2', TEX.house, H.W, H.D, 585, 1040, 645, 300);

  const wall = (px, py, w, d, h = WALLH, m = mat.plaster) => {
    const horiz = w >= d;
    const cuts = OPENINGS.filter(o => {
      const [, , ox, oy, ow, od] = o;
      if (horiz !== (ow >= od)) return false;
      return horiz
        ? Math.abs((oy + od / 2) - (py + d / 2)) < 26 && ox >= px - 3 && ox + ow <= px + w + 3
        : Math.abs((ox + ow / 2) - (px + w / 2)) < 26 && oy >= py - 3 && oy + od <= py + d + 3;
    }).sort((a, b) => (horiz ? a[2] - b[2] : a[3] - b[3]));
    if (!cuts.length) return box(g, 'wall', m, px, py, w, d, h, 0);
    let cur = horiz ? px : py;
    cuts.forEach(o => {
      const [, , ox, oy, ow, od, kind] = o;
      const s = horiz ? ox : oy, len = horiz ? ow : od;
      if (s - cur > 1) horiz ? box(g, 'wall', m, cur, py, s - cur, d, h, 0) : box(g, 'wall', m, px, cur, w, s - cur, h, 0);
      const base = kind === 'balcony' ? 0 : SILL;
      const head = base + (kind === 'balcony' ? DOORH : WINH);
      if (base > .02) horiz ? box(g, 'wall_sill', m, s, py, len, d, base, 0) : box(g, 'wall_sill', m, px, s, w, len, base, 0);
      if (h - head > .02) horiz ? box(g, 'wall_lintel', m, s, py, len, d, h - head, head) : box(g, 'wall_lintel', m, px, s, w, len, h - head, head);
      cur = s + len;
    });
    const end = horiz ? px + w : py + d;
    if (end - cur > 1) horiz ? box(g, 'wall', m, cur, py, end - cur, d, h, 0) : box(g, 'wall', m, px, cur, w, end - cur, h, 0);
  };

  /* envelope */
  wall(13, 5, 1202, 20);            // north
  wall(13, 5, 22, 1035);            // west
  wall(1193, 5, 22, 1325);          // east
  wall(13, 1020, 587, 20);          // south (bathroom + shaft wing)
  wall(585, 1310, 630, 20);         // south of bedroom 2
  wall(585, 840, 15, 480);          // bedroom 2 west (from its north wall down)

  /* interior partitions */
  wall(775, 20, 15, 655, WALLH, mat.plasterIn);    // bedroom 1 partition (continuous)
  wall(35, 675, 295, 15, WALLH, mat.plasterIn);    // salon south, west run (up to bathroom wall)
  // άνοιγμα σαλονιού ↔ διαδρόμου: px 330–500 (1.14 m)
  wall(500, 675, 300, 15, WALLH, mat.plasterIn);   // salon south, east run (up to bedroom-1 door)
  wall(920, 675, 275, 15, WALLH, mat.plasterIn);   // hall north, east of bedroom-1 door (door 800-920)
  wall(295, 690, 12, 8, WALLH, mat.plasterIn);     // bathroom east, north jamb
  wall(295, 818, 12, 202, WALLH, mat.plasterIn);   // bathroom east (door 698-818)
  wall(600, 840, 20, 15, WALLH, mat.plasterIn);    // bedroom 2 north, west jamb
  wall(725, 840, 470, 15, WALLH, mat.plasterIn);   // bedroom 2 north (door 620-725)

  /* light shaft (φωταγωγός) */
  box(g, 'shaft_void', mat.void, 300, 895, 285, 125, .02, .01);
  box(g, 'shaft_wall_n', mat.plasterIn, 300, 883, 285, 14, WALLH, 0);
  box(g, 'shaft_wall_e', mat.plasterIn, 573, 895, 12, 125, WALLH, 0);

  /* doors */
  box(g, 'door_bed1', mat.leaf, 802, 692, 116, 12, DOORH, 0);
  box(g, 'door_bed2', mat.leaf, 622, 858, 12, 100, DOORH, 0);
  box(g, 'door_bath', mat.leaf, 309, 700, 12, 116, DOORH, 0);

  /* kitchen — west run, north run, tall units */
  box(g, 'kitchen_base_w', mat.white, 35, 20, 92, 470, .86, 0);
  box(g, 'kitchen_top_w', mat.marble, 33, 18, 96, 474, .05, .86);
  box(g, 'sink', mat.steel, 46, 60, 70, 108, .04, .88);
  box(g, 'hob', mat.charcoal, 46, 210, 70, 96, .02, .91);
  box(g, 'kitchen_upper', mat.wood, 35, 60, 56, 380, .72, 1.58);
  box(g, 'kitchen_base_n', mat.white, 127, 20, 150, 74, .86, 0);
  box(g, 'kitchen_top_n', mat.marble, 127, 18, 150, 78, .05, .86);
  box(g, 'fridge', mat.steel, 35, 500, 92, 118, 1.82, 0);
  box(g, 'tall_units', mat.wood, 277, 20, 90, 74, 2.3, 0);

  /* dining */
  box(g, 'dining_top', mat.wood, 232, 128, 148, 190, .05, .72);
  [[236, 132], [236, 250], [312, 132], [312, 250]].forEach((c, i) => {
    box(g, 'chair_seat_' + i, mat.rattan, c[0], c[1], 62, 58, .05, .43);
    box(g, 'chair_back_' + i, mat.rattan, c[0], c[1] + (i % 2 ? 50 : 0), 62, 9, .5, .48);
    [[c[0] + 4, c[1] + 4], [c[0] + 53, c[1] + 4], [c[0] + 4, c[1] + 49], [c[0] + 53, c[1] + 49]].forEach((p, j) =>
      cyl(g, 'chair_leg_' + i + j, mat.charcoal, p[0], p[1], 3, .43, 0, 8));
  });

  /* salon */
  cyl(g, 'rug_salon', mat.rug, 500, 400, 130, .012, .004, 44);
  box(g, 'sofa_base', mat.fabricGrey, 660, 165, 90, 300, .36, 0);
  box(g, 'sofa_back', mat.fabricGrey, 720, 165, 30, 300, .48, .36);
  box(g, 'sofa_cush_a', mat.fabricGrey, 664, 175, 56, 140, .16, .36);
  box(g, 'sofa_cush_b', mat.fabricGrey, 664, 320, 56, 140, .16, .36);
  box(g, 'armchair', mat.fabric, 590, 470, 84, 96, .4, 0);
  box(g, 'armchair_back', mat.fabric, 646, 470, 28, 96, .34, .4);
  cyl(g, 'coffee_big', mat.wood, 460, 305, 52, .06, .34);
  cyl(g, 'coffee_big_stem', mat.charcoal, 460, 305, 7, .34, 0, 12);
  cyl(g, 'coffee_small', mat.wood, 405, 370, 34, .06, .26);
  cyl(g, 'coffee_small_stem', mat.charcoal, 405, 370, 6, .26, 0, 12);

  /* TV στη μεσοτοιχία σαλονιού / λουτρού */
  box(g, 'tv_console', mat.woodDark, 115, 630, 200, 45, .45, 0);
  box(g, 'tv_panel', mat.charcoal, 130, 668, 170, 8, .62, 1.0);

  box(g, 'vitrine', mat.woodDark, 690, 30, 68, 120, 1.6, 0);
  box(g, 'bed1_frame', mat.charcoal, 880, 228, 250, 232, .26, 0);
  box(g, 'bed1_mattress', mat.white, 885, 233, 240, 222, .24, .26);
  box(g, 'bed1_head', mat.fabricGrey, 1130, 222, 62, 244, 1.0, 0);
  box(g, 'bed1_pillow_a', mat.porcelain, 1082, 244, 44, 100, .12, .5);
  box(g, 'bed1_pillow_b', mat.porcelain, 1082, 350, 44, 100, .12, .5);
  box(g, 'bed1_ns_a', mat.woodDark, 1136, 150, 58, 62, .46, 0);
  box(g, 'bed1_ns_b', mat.woodDark, 1136, 478, 58, 62, .46, 0);
  box(g, 'bed1_console', mat.woodDark, 793, 240, 54, 250, .48, 0);
  box(g, 'bed1_tv', mat.charcoal, 800, 280, 8, 180, .56, .68);

  /* bathroom */
  box(g, 'bath_vanity', mat.white, 35, 700, 74, 150, .8, 0);
  box(g, 'bath_top', mat.marble, 33, 698, 78, 154, .05, .8);
  cyl(g, 'bath_basin', mat.porcelain, 72, 770, 24, .1, .85);
  box(g, 'bath_mirror', mat.steel, 36, 706, 6, 138, .95, 1.05);
  box(g, 'shower_tray', mat.tile, 35, 866, 118, 148, .05, 0);
  box(g, 'shower_glass', mat.glass, 151, 866, 6, 148, 1.95, .05);
  box(g, 'wc', mat.porcelain, 224, 928, 56, 68, .42, 0);
  box(g, 'bidet', mat.porcelain, 150, 934, 50, 62, .4, 0);

  /* hall wardrobe / washer niche (ρηχό, για να περνάει ο διάδρομος) */
  box(g, 'hall_wardrobe', mat.woodDark, 950, 690, 245, 62, 2.3, 0);
  box(g, 'washer', mat.white, 962, 700, 78, 48, .85, 0);

  /* bedroom 2 */
  box(g, 'bed2_frame', mat.charcoal, 905, 995, 250, 215, .26, 0);
  box(g, 'bed2_mattress', mat.white, 910, 1000, 240, 205, .24, .26);
  box(g, 'bed2_head', mat.fabricGrey, 1155, 990, 38, 225, 1.0, 0);
  box(g, 'bed2_pillow_a', mat.porcelain, 1108, 1010, 42, 92, .12, .5);
  box(g, 'bed2_pillow_b', mat.porcelain, 1108, 1108, 42, 92, .12, .5);
  box(g, 'bed2_ns_a', mat.woodDark, 1140, 912, 54, 60, .46, 0);
  box(g, 'bed2_ns_b', mat.woodDark, 1140, 1222, 54, 60, .46, 0);
  box(g, 'bed2_mirror', mat.steel, 700, 985, 8, 190, 1.75, .2);
  box(g, 'bed2_closet', mat.woodDark, 600, 1240, 595, 70, 2.3, 0);

  /* terrace removed — no such space exists below the bathroom */

  buildOpenings(g);
  HOUSE_DEV.forEach(d => buildDevice(g, d));
  return g;
}

/* ---------- windows + roller shutters --------------------------- */
function buildOpenings(g) {
  OPENINGS.forEach(o => {
    const [id, label, px, py, w, d, kind] = o;
    const vertical = d > w;
    const isDoor = kind === 'balcony';
    const base = isDoor ? 0 : SILL;
    const h = isDoor ? DOORH : WINH;

    // πλαίσιο = μόνο κάσες + ποδιά, ώστε το τζάμι να φαίνεται από πάνω
    const jw = 9;
    let gl;
    if (!vertical) {
      box(g, 'win_jamb_a_' + id, mat.alu, px, py, jw, d, h, base);
      box(g, 'win_jamb_b_' + id, mat.alu, px + w - jw, py, jw, d, h, base);
      box(g, 'win_rail_' + id, mat.alu, px, py, w, d, .05, base);
      gl = box(g, 'win_glass_' + id, mat.glass.clone(),
        px + jw, py + 4, w - jw * 2, d - 8, h - .05, base + .05);
      box(g, 'win_mullion_' + id, mat.alu, px + w / 2 - 4, py + 4, 8, d - 8, h, base);
    } else {
      box(g, 'win_jamb_a_' + id, mat.alu, px, py, w, jw, h, base);
      box(g, 'win_jamb_b_' + id, mat.alu, px, py + d - jw, w, jw, h, base);
      box(g, 'win_rail_' + id, mat.alu, px, py, w, d, .05, base);
      gl = box(g, 'win_glass_' + id, mat.glass.clone(),
        px + 4, py + jw, w - 8, d - jw * 2, h - .05, base + .05);
      box(g, 'win_mullion_' + id, mat.alu, px + 4, py + d / 2 - 4, w - 8, 8, h, base);
    }
    gl.castShadow = false;

    const cxp = px + w / 2, cyp = py + d / 2;
    if (o[7] === 'no-shutter') return;   // bathroom window has no roller shutter
    const out = vertical ? Math.sign(cxp - H.W / 2) || 1 : Math.sign(cyp - H.D / 2) || 1;
    const topY = base + h;
    // slim box at the wall face; the curtain hangs further outboard so it stays visible from above
    const bOff = 14, cOff = 34;
    const bx0 = vertical ? px + out * bOff : px;
    const by0 = vertical ? py : py + out * bOff;
    box(g, 'shutter_box_' + id, mat.shutter,
      vertical ? bx0 : bx0 - 8, vertical ? by0 - 8 : by0,
      vertical ? 14 : w + 16, vertical ? d + 16 : 14, .22, topY);

    const cw = vertical ? 34 : w + 12;
    const cd = vertical ? d + 12 : 34;
    const cx0 = vertical ? px + out * cOff - (out > 0 ? 0 : cw - 14) : px - 6;
    const cy0 = vertical ? py - 6 : py + out * cOff - (out > 0 ? 0 : cd - 14);
    const curtain = new T.Mesh(new T.BoxGeometry(L(cw), h, L(cd)), mat.shutterOn);
    curtain.name = 'shutter_curtain_' + id;
    curtain.castShadow = true;
    curtain.position.set(X(cx0 + cw / 2), topY - h / 2, Z(cy0 + cd / 2));
    g.add(curtain);

    curtain.userData.devId = id;
    devices[id] = { def: { id, label, t: 'cover' }, group: g, bulbs: [], lights: [], spins: [],
      hit: [curtain], curtain, glass: gl, openY: topY - .02, closedY: topY - h / 2,
      targetS: 1, targetY: topY - h / 2 };
    covers.push({ id, label });
  });
}

/* ---------- garden ---------------------------------------------- */
function buildGarden() {
  F = G;
  const g = new T.Group(); g.name = 'garden';
  floorPlane(g, loadTex(TEX.garden), G.W, G.D);

  const wall = (px, py, w, d, h = 2.3) => box(g, 'gwall', mat.plaster, px, py, w, d, h, 0);
  wall(0, 0, 820, 18);
  wall(0, 0, 18, 945);
  wall(802, 0, 18, 945);
  wall(0, 927, 820, 18);

  box(g, 'deck', mat.deck, 275, 285, 528, 233, .18, 0);
  const water = box(g, 'pool_water', mat.water, 292, 60, 496, 225, .5, -.38);
  water.castShadow = false;
  box(g, 'pool_coping_n', mat.marble, 282, 48, 516, 14, .2, 0);
  box(g, 'pool_coping_s', mat.marble, 282, 283, 516, 14, .2, 0);
  box(g, 'pool_coping_w', mat.marble, 282, 48, 12, 249, .2, 0);
  box(g, 'pool_coping_e', mat.marble, 786, 48, 12, 249, .2, 0);
  box(g, 'pool_step_a', mat.tile, 700, 248, 76, 16, .1, -.1);
  box(g, 'pool_step_b', mat.tile, 700, 264, 76, 16, .04, -.2);

  box(g, 'hedge_planter', mat.woodDark, 200, 24, 560, 30, .4, 0);
  for (let i = 0; i < 11; i++) sphere(g, 'hedge_' + i, mat.foliage, 214 + i * 52, 39, 25, .58, .85);

  [[24, 30], [252, 30], [24, 268], [252, 268]].forEach((c, i) =>
    box(g, 'pergola_post_' + i, mat.woodDark, c[0], c[1], 14, 14, 2.3, 0));
  for (let i = 0; i < 9; i++) box(g, 'pergola_slat_' + i, mat.woodDark, 24, 34 + i * 28, 242, 8, .06, 2.3);
  box(g, 'lounge_base', mat.charcoal, 28, 260, 132, 64, .34, 0);
  box(g, 'lounge_cush', mat.fabric, 32, 264, 124, 56, .12, .34);
  box(g, 'lounge_back', mat.fabric, 28, 260, 132, 14, .3, .46);
  box(g, 'outdoor_table', mat.woodDark, 172, 210, 88, 66, .05, .68);
  [[176, 214], [252, 214], [176, 270], [252, 270]].forEach((c, i) =>
    cyl(g, 'table_leg_' + i, mat.charcoal, c[0], c[1], 4, .68, 0, 8));

  /* τσιμεντένιο παγκάκι σε Γ, κολλημένο στην τοιχοποιΐα (κάτω δεξιά) */
  box(g, 'bench_base_s', mat.tile, 430, 892, 345, 35, .40, 0);
  box(g, 'bench_seat_s', mat.pebble, 424, 886, 351, 47, .06, .40);
  box(g, 'bench_base_e', mat.tile, 740, 772, 35, 120, .40, 0);
  box(g, 'bench_seat_e', mat.pebble, 734, 766, 47, 126, .06, .40);

  /* σκαλιά στη νοτιοδυτική γωνία (κάτω αριστερά) */
  box(g, 'step_1', mat.tile, 22, 872, 165, 18, .16, 0);
  box(g, 'step_2', mat.tile, 22, 890, 165, 18, .32, 0);
  box(g, 'step_3', mat.tile, 22, 908, 165, 19, .48, 0);

  cyl(g, 'pebble_ring', mat.pebble, 168, 412, 82, .05, 0, 32);
  cyl(g, 'trunk', mat.trunk, 168, 412, 12, 1.6, .05, 16);
  sphere(g, 'canopy_a', mat.foliage, 168, 412, 96, 2.1, .72);
  sphere(g, 'canopy_b', mat.foliage, 132, 372, 62, 1.85, .7);
  sphere(g, 'canopy_c', mat.foliage, 208, 448, 58, 1.9, .7);

  box(g, 'planter_right', mat.woodDark, 764, 514, 40, 240, .45, 0);
  for (let i = 0; i < 3; i++) sphere(g, 'shrub_' + i, mat.foliage, 784, 550 + i * 62, 22, .58, .9);

  box(g, 'swing_frame_a', mat.woodDark, 646, 566, 10, 110, 2.1, 0);
  box(g, 'swing_frame_b', mat.woodDark, 726, 566, 10, 110, 2.1, 0);
  box(g, 'swing_beam', mat.woodDark, 646, 616, 90, 10, .1, 2.1);
  sphere(g, 'egg_chair', mat.charcoal, 690, 620, 40, 1.35, .95);

  GARDEN_DEV.forEach(d => buildDevice(g, d));
  return g;
}

/* ---------- stage ----------------------------------------------- */
const scene = stage._scene;
scene.traverse(o => {
  if (o.isHemisphereLight) { o.intensity = .8; o.color.set(0xdce8ff); o.groundColor.set(0x2a2620); }
  else if (o.isDirectionalLight) o.intensity = o.castShadow ? 1.45 : .3;
});
scene.add(new T.AmbientLight(0xffffff, .34));
{
  const s = document.createElement('style');
  s.textContent = '.toolbar,.note{display:none!important}';
  stage.shadowRoot.appendChild(s);
}

const models = { house: buildHouse(), garden: buildGarden() };
covers.forEach(c => { state[c.id] = true; });
GROUPS.house.push(['ΡΟΛΑ · ΠΑΡΑΘΥΡΑ', covers.map(c => c.id)]);
let view = 'house';

function frame() {
  const cam = stage._camera, ctr = stage._controls;
  const b = new T.Box3().setFromObject(models[view]);
  const c = b.getCenter(new T.Vector3());
  const r = b.getBoundingSphere(new T.Sphere()).radius;
  const dist = (r / Math.tan((cam.fov * Math.PI) / 360)) * 1.1;
  const dir = new T.Vector3(0.2, 1.0, 0.58).normalize();
  cam.position.copy(c).add(dir.multiplyScalar(dist));
  cam.near = Math.max(dist / 100, .01); cam.far = dist * 100;
  cam.updateProjectionMatrix();
  ctr.target.copy(c); ctr.maxPolarAngle = Math.PI / 2.05; ctr.update();
}

function show(v) {
  view = v;
  F = v === 'house' ? H : G;
  stage.setObject(models[v]);
  frame();
  document.getElementById('tab-house').setAttribute('aria-selected', String(v === 'house'));
  document.getElementById('tab-garden').setAttribute('aria-selected', String(v === 'garden'));
  renderPanel();
}

/* ---------- state ----------------------------------------------- */
function apply(id) {
  const rec = devices[id]; if (!rec) return;
  const on = state[id], d = rec.def;
  if (d.t === 'cover') {
    // τελική κατάσταση αμέσως (η κίνηση γίνεται στο ticker)
    rec.targetS = on ? .04 : 1;
    rec.targetY = on ? rec.openY : rec.closedY;
    rec.curtain.visible = true;
    if (rec.glass) {
      const gm = rec.glass.material;
      gm.color.set(on ? 0x4fc8ee : 0x15181c);
      gm.opacity = on ? .42 : 1;
      gm.emissive.set(on ? 0x2e9fd0 : 0x000000);
      gm.emissiveIntensity = on ? .55 : 0;
      gm.roughness = on ? .02 : .85;
      gm.transparent = on;
      gm.needsUpdate = true;
    }
    return;
  }
  const emis = d.t === 'ac' ? .8 : d.t === 'pump' || d.t === 'boiler' ? 1.2 : d.t === 'exhaust' ? 1.4
    : d.t === 'panel' || d.t === 'hub' || d.t === 'leak' || d.t === 'valve' ? 1.6 : 2.4;
  const lum = d.t === 'ac' ? .5 : d.t === 'exhaust' ? .6
    : d.t === 'panel' || d.t === 'hub' || d.t === 'leak' || d.t === 'valve' ? .7
    : d.dim ? 1.7 : 2.3;
  rec.bulbs.forEach(b => {
    b.emissiveIntensity = on ? emis : 0;
    b.color.set(on ? 0xfff6e6 : 0x3f5fd0);
  });
  rec.lights.forEach(l => { l.visible = on; l.intensity = on ? lum : 0; });
}
const setOn = (id, on) => { state[id] = on; apply(id); syncPanel(); };
const toggle = id => setOn(id, !state[id]);
const setMany = (ids, on) => { ids.forEach(i => { state[i] = on; apply(i); }); syncPanel(); };

/* ---------- panel ----------------------------------------------- */
const panel = document.getElementById('panel');
function stateText(rec) {
  const t = rec.def.t, on = state[rec.def.id];
  if (t === 'cover') return on ? 'ΑΝΟΙΧΤΟ' : 'ΚΛΕΙΣΤΟ';
  if (t === 'leak') return on ? 'ΔΙΑΡΡΟΗ' : 'ΟΚ';
  if (t === 'hub') return on ? 'ONLINE' : 'OFFLINE';
  if (t === 'panel') return on ? 'ΕΝΕΡΓΟΣ' : 'ΑΠΕΝΕΡΓΟΣ';
  if (t === 'valve') return on ? 'ΡΟΗ' : 'ΚΛΕΙΣΤΗ';
  if (!on) return 'OFF';
  if (t === 'ac') return 'ΨΥΞΗ 24°';
  if (t === 'pump' || t === 'boiler') return 'ΛΕΙΤΟΥΡΓΕΙ';
  if (t === 'exhaust') return 'ΛΕΙΤΟΥΡΓΕΙ';
  return 'ON';
}
function renderPanel() {
  panel.innerHTML = '';
  GROUPS[view].forEach(([name, ids]) => {
    const card = document.createElement('div'); card.className = 'grp';
    const hd = document.createElement('div'); hd.className = 'hd';
    const h2 = document.createElement('h2'); h2.textContent = name;
    const cnt = document.createElement('div'); cnt.className = 'cnt';
    // γενικό on/off δωματίου — χωρίς τα κλιματιστικά
    const ctlIds = ids.filter(i => devices[i] && !['ac', 'hub', 'panel', 'leak'].includes(devices[i].def.t));
    if (!ctlIds.length) cnt.style.display = 'none';
    cnt.onclick = () => setMany(ctlIds, !ctlIds.every(i => state[i]));
    hd.append(h2, cnt); card.append(hd);
    ids.forEach(id => {
      const rec = devices[id]; if (!rec) return;
      const row = document.createElement('div'); row.className = 'row'; row.dataset.id = id;
      const dot = document.createElement('span'); dot.className = 'dot';
      const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = rec.def.label;
      const st = document.createElement('span'); st.className = 'st';
      row.append(dot, lbl, st);
      row.onclick = () => toggle(id);
      card.append(row);
    });
    card.dataset.ids = ids.join(',');
    card.dataset.ctl = ctlIds.join(',');
    panel.append(card);
  });
  const note = document.createElement('div'); note.className = 'note';
  note.textContent = 'Κάθε αντικείμενο αντιστοιχεί σε ένα entity του Home Assistant.';
  panel.append(note);
  syncPanel();
}
function syncPanel() {
  panel.querySelectorAll('.grp').forEach(card => {
    const ids = card.dataset.ctl.split(',').filter(Boolean);
    if (!ids.length) return;
    card.querySelector('.cnt').textContent = ids.filter(i => state[i]).length + '/' + ids.length + ' ON';
  });
  panel.querySelectorAll('.row').forEach(row => {
    const id = row.dataset.id, rec = devices[id], on = state[id], t = rec.def.t;
    row.classList.toggle('on', on);
    const dot = row.querySelector('.dot');
    dot.style.background = on ? (t === 'cover' ? '#9fd3ff' : t === 'ac' ? '#e8483c' : t === 'exhaust' ? '#d1004f'
      : t === 'leak' ? '#ff5b5b' : t === 'hub' ? '#4fd88a' : t === 'valve' ? '#3fd6ff'
      : t === 'pool' ? '#7ee6ff' : '#ffc873') : '#38424f';
    dot.style.boxShadow = on && !['cover', 'hub', 'panel', 'leak'].includes(t) ? '0 0 10px 3px rgba(255,190,110,.32)' : 'none';
    const st = row.querySelector('.st');
    st.textContent = stateText(rec);
    st.style.color = on ? (t === 'cover' ? '#9fd3ff' : t === 'ac' ? '#ff8b80' : t === 'exhaust' ? '#ff6bb5'
      : t === 'leak' ? '#ff8b80' : t === 'hub' ? '#6fe0a4' : t === 'valve' ? '#7fe3ff' : '#ffc873') : '#5f6a79';
  });
  const lights = Object.values(devices).filter(r => !['ac', 'pump', 'cover', 'exhaust', 'boiler', 'panel', 'hub', 'leak', 'valve'].includes(r.def.t) && state[r.def.id]).length;
  document.getElementById('oncount').textContent = String(lights);
}

/* ---------- interaction ----------------------------------------- */
const ray = new T.Raycaster(), ndc = new T.Vector2();
let down = null;
const canvas = stage._renderer.domElement;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = Date.now() - down.t < 500;
  down = null;
  if (moved > 6 || !quick) return;
  const r = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  ray.setFromCamera(ndc, stage._camera);
  for (const h of ray.intersectObjects(models[view].children, true)) {
    let o = h.object;
    while (o && !o.userData.devId) o = o.parent;
    if (o && o.userData.devId) { toggle(o.userData.devId); return; }
  }
});
document.getElementById('tab-house').onclick = () => show('house');
document.getElementById('tab-garden').onclick = () => show('garden');
document.getElementById('allon').onclick = () => setMany(
  GROUPS[view].flatMap(g => g[1]).filter(i => devices[i] && !['ac', 'cover', 'hub', 'panel', 'leak'].includes(devices[i].def.t)), true);
// Γενικό OFF: σβήνει τα πάντα σε σπίτι και κήπο και κατεβάζει και τα ρολά
document.getElementById('alloff').onclick = () => setMany(
  Object.keys(devices).filter(i => !['hub', 'panel', 'leak'].includes(devices[i].def.t)), false);

Object.keys(state).forEach(apply);
show('house');

(function spin() {
  requestAnimationFrame(spin);
  Object.values(devices).forEach(r => {
    if (state[r.def.id]) r.spins.forEach(s => { s.rotation.y += .18; });
    if (r.def.t === 'cover' && r.targetS !== undefined) {
      const c = r.curtain;
      const ds = r.targetS - c.scale.y, dy = r.targetY - c.position.y;
      if (Math.abs(ds) > 1e-4 || Math.abs(dy) > 1e-4) {
        c.scale.y += ds * .12;
        c.position.y += dy * .12;
      } else {
        c.scale.y = r.targetS; c.position.y = r.targetY;
      }
    }
  });
})();
