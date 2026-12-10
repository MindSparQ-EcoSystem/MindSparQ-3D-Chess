import * as THREE from 'three';

/**
 * Sculpted Gothic Stone Piece Heads & Faces
 * Clearly differentiates every chess piece with unmistakable carved faces:
 *   - Rook   (हात्ती / Elephant) : Wide sculpted fan ears, curved ivory tusks, long ringed trunk, brow & howdah crown
 *   - Knight (घोडा / Horse)      : Elongated chiseled equine face, nostrils, jaw, tall pricked ears, sweeping mane & gold bridle
 *   - Bishop (उँट / Camel)       : Sweeping U-curved camel neck, Roman-nosed camel snout, drooping split lip, hooded desert eyes, small rounded ears & desert halter
 *   - King   (राजा / King)       : Commanding royal bearded face, strong brow, aquiline nose, sweeping mustache & tall Gothic sovereign crown with cross
 *   - Queen  (रानी / Queen)      : Graceful royal visage, almond eyes, refined nose & lips, flowing stone tresses/veil & ornate Gothic tiara
 */

// Shared accent materials created once for crisp facial contrast across White Marble & Black Obsidian
const accentCache = new WeakMap();

function getSculptMaterials(primaryMat, goldTrimMat, forgedSteelMat, color) {
  let entry = accentCache.get(primaryMat);
  if (entry) return entry;

  const isWhite = color === 'w';

  // Slightly warmer/lighter highlight stone for carved facial planes & muzzle contrast
  const faceStoneMat = primaryMat.clone();
  faceStoneMat.color = new THREE.Color(isWhite ? 0xf2ebdc : 0x2c3240);
  faceStoneMat.roughness = isWhite ? 0.30 : 0.25;
  faceStoneMat.metalness = isWhite ? 0.05 : 0.22;

  // Slightly deeper recessed stone for mane, beard, nostrils, inner ears & eyebrows
  const recessStoneMat = primaryMat.clone();
  recessStoneMat.color = new THREE.Color(isWhite ? 0xc2b7a3 : 0x151820);
  recessStoneMat.roughness = isWhite ? 0.48 : 0.36;
  recessStoneMat.metalness = isWhite ? 0.04 : 0.28;

  // Gleaming ivory for Elephant tusks & teeth/bridle accents
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xfff8e7 : 0xe8ddc2,
    roughness: 0.22,
    metalness: 0.08,
    emissive: isWhite ? 0x221c10 : 0x1c160a,
    emissiveIntensity: 0.14
  });

  // High-contrast sculpted eyes (dark onyx on White marble, glowing antique amber-gold on Black obsidian)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x1a1e28 : 0xf4c452,
    roughness: 0.14,
    metalness: isWhite ? 0.45 : 0.65,
    emissive: isWhite ? 0x0e1320 : 0xd98a1a,
    emissiveIntensity: isWhite ? 0.18 : 0.55
  });

  // Royal crimson/sapphire gem accent for King/Queen crowns and ceremonial piece crests
  const gemMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xb82032 : 0x3888e8,
    roughness: 0.12,
    metalness: 0.35,
    emissive: isWhite ? 0x6e0c18 : 0x184898,
    emissiveIntensity: 0.52
  });

  entry = {
    stone: primaryMat,
    faceStone: faceStoneMat,
    recessStone: recessStoneMat,
    gold: goldTrimMat,
    steel: forgedSteelMat,
    ivory: ivoryMat,
    eye: eyeMat,
    gem: gemMat
  };
  accentCache.set(primaryMat, entry);
  return entry;
}

function addPart(parent, geometry, material, pos, rot, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) {
    if (typeof scale === 'number') mesh.scale.setScalar(scale);
    else mesh.scale.set(scale[0], scale[1], scale[2]);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCurvedTube(pointsArr, radiusFunc, tubularSegs = 20, radialSegs = 10) {
  const curve = new THREE.CatmullRomCurve3(pointsArr.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radiusFunc(t);
    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = center.x + r * (cos * N.x + sin * B.x);
      const vy = center.y + r * (cos * N.y + sin * B.y);
      const vz = center.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegs);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = (radialSegs + 1) * i + j;
      const b = (radialSegs + 1) * (i + 1) + j;
      const c = (radialSegs + 1) * (i + 1) + (j + 1);
      const d = (radialSegs + 1) * i + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap the tip cleanly
  const tipCenterIdx = positions.length / 3;
  const tipPt = curve.getPointAt(1);
  positions.push(tipPt.x, tipPt.y, tipPt.z);
  uvs.push(1, 0.5);
  const lastRingStart = tubularSegs * (radialSegs + 1);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(lastRingStart + j, tipCenterIdx, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// 1. ROOK — Sculpted War Elephant Face (हात्ती / Hatti)
// =============================================================================
function buildElephantHead(mats) {
  const group = new THREE.Group();
  group.name = 'Sculpted_Elephant_Head';

  // Sculpted stone plinth collar blending seamlessly onto the Rook tower top
  addPart(group, new THREE.CylinderGeometry(0.24, 0.275, 0.11, 16), mats.stone, [0, 0.03, 0]);
  addPart(group, new THREE.TorusGeometry(0.255, 0.022, 8, 24), mats.gold, [0, 0.075, 0], [Math.PI / 2, 0, 0]);

  // Broad Elephant Cranium & Twin Domed Forehead Bosses (iconic Indian/Asian Elephant silhouette)
  addPart(group, new THREE.SphereGeometry(0.205, 18, 14), mats.faceStone, [0, 0.25, 0.03], [0, 0, 0], [1.06, 1.02, 1.12]);
  addPart(group, new THREE.SphereGeometry(0.115, 14, 12), mats.faceStone, [-0.075, 0.37, 0.02], [0, 0, 0], [0.95, 0.92, 0.95]);
  addPart(group, new THREE.SphereGeometry(0.115, 14, 12), mats.faceStone, [0.075, 0.37, 0.02], [0, 0, 0], [0.95, 0.92, 0.95]);

  // Sculpted cheek/temple blocks & lower jaw
  addPart(group, new THREE.SphereGeometry(0.14, 12, 10), mats.stone, [0, 0.14, 0.08], [0, 0, 0], [1.15, 0.72, 1.05]);

  // Prominent Brow Ridges & Deep-Set Expressive Elephant Eyes
  for (const s of [-1, 1]) {
    // Heavy sculpted eyebrow ridge
    addPart(group, new THREE.BoxGeometry(0.085, 0.032, 0.07), mats.recessStone, [s * 0.135, 0.285, 0.185], [0.18, s * 0.38, s * -0.18]);
    // Eye socket & gleaming eyeball
    addPart(group, new THREE.SphereGeometry(0.033, 12, 10), mats.eye, [s * 0.135, 0.252, 0.192]);
    // Lower eyelid fold
    addPart(group, new THREE.BoxGeometry(0.068, 0.018, 0.045), mats.stone, [s * 0.135, 0.222, 0.192], [-0.15, s * 0.35, 0]);
  }

  // GIANT Sculpted Flaring Elephant Ears (left & right — unmistakable from every camera angle!)
  const earShape = new THREE.Shape();
  earShape.moveTo(0, 0.15);
  earShape.bezierCurveTo(0.16, 0.20, 0.29, 0.12, 0.30, -0.02);
  earShape.bezierCurveTo(0.31, -0.17, 0.21, -0.30, 0.08, -0.26);
  earShape.bezierCurveTo(0.02, -0.23, 0.0, -0.12, 0, 0.15);
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 2
  });
  earGeo.center();

  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.19, 0.25, -0.03);
    earPivot.rotation.set(0.06, s * -0.46, s * -0.08);
    const earMesh = addPart(earPivot, earGeo, mats.stone, [s * 0.12, -0.02, 0], [0, s < 0 ? Math.PI : 0, 0]);
    earMesh.scale.set(1.0, 1.0, 1.0);
    // Decorative golden ear-rim filigree band
    addPart(earPivot, new THREE.TorusGeometry(0.155, 0.013, 6, 16, Math.PI * 1.1), mats.gold, [s * 0.10, -0.01, 0.025], [0, 0, s > 0 ? -0.5 : Math.PI - 0.5]);
    group.add(earPivot);
  }

  // LONG S-Curved Sculpted Elephant Trunk (protruding boldly forward and curling gracefully at the tip!)
  const trunkGeo = createCurvedTube(
    [
      [0, 0.25, 0.16],
      [0, 0.18, 0.31],
      [0, 0.04, 0.38],
      [0, -0.14, 0.39],
      [0, -0.25, 0.45],
      [0, -0.18, 0.52]
    ],
    (t) => 0.098 * (1 - t * 0.56) + 0.008 * Math.sin(t * Math.PI * 14),
    26,
    12
  );
  addPart(group, trunkGeo, mats.faceStone);

  // Sculpted trunk bridge wrinkle rings & gold ceremonial trunk cuff
  addPart(group, new THREE.TorusGeometry(0.082, 0.012, 8, 16), mats.gold, [0, 0.11, 0.345], [Math.PI * 0.36, 0, 0]);

  // TWIN Prominent Curved Ivory Elephant Tusks with Gold Collar Rings
  for (const s of [-1, 1]) {
    const tuskGeo = createCurvedTube(
      [
        [s * 0.10, 0.14, 0.16],
        [s * 0.15, 0.08, 0.31],
        [s * 0.18, 0.10, 0.46],
        [s * 0.17, 0.21, 0.57]
      ],
      (t) => 0.038 * Math.pow(1 - t * 0.88, 0.85),
      18,
      10
    );
    addPart(group, tuskGeo, mats.ivory);
    // Gold war-elephant tusk band
    addPart(group, new THREE.TorusGeometry(0.032, 0.009, 6, 12), mats.gold, [s * 0.155, 0.088, 0.34], [0.2, s * 0.25, 0]);
  }

  // Ceremonial War-Elephant Forehead Diadem & Miniature Rook Turret Howdah Crown
  addPart(group, new THREE.CylinderGeometry(0.125, 0.145, 0.075, 8), mats.gold, [0, 0.46, -0.01]);
  // 4 crenellated mini-merlons around the howdah crown so it also echoes the Rook fortress!
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addPart(
      group,
      new THREE.BoxGeometry(0.055, 0.055, 0.045),
      mats.gold,
      [Math.cos(ang) * 0.105, 0.515, -0.01 + Math.sin(ang) * 0.105],
      [0, -ang, 0]
    );
  }
  // Ornate gold forehead shield (Tilak / Chamfron) with jewel between the eyes
  addPart(group, new THREE.OctahedronGeometry(0.042, 0), mats.gem, [0, 0.325, 0.228], [0, 0, 0], [0.85, 1.25, 0.55]);
  addPart(group, new THREE.TorusGeometry(0.046, 0.01, 6, 14), mats.gold, [0, 0.325, 0.222], [0, 0, 0], [0.85, 1.2, 0.6]);

  return group;
}

// =============================================================================
// 2. KNIGHT — Sculpted Warhorse Face (घोडा / Ghoda)
// =============================================================================
function buildHorseHead(mats) {
  const group = new THREE.Group();
  group.name = 'Sculpted_Horse_Head';

  // Proud arched muscular Horse Neck crest bridging cleanly onto the Knight's chest
  const neckGeo = createCurvedTube(
    [
      [0, -0.22, -0.08],
      [0, -0.05, 0.02],
      [0, 0.14, 0.04],
      [0, 0.25, 0.01]
    ],
    (t) => 0.135 - t * 0.032,
    14,
    12
  );
  addPart(group, neckGeo, mats.stone);

  // Chiseled Equine Cranium & Powerful Cheekbones (Jowl)
  addPart(group, new THREE.SphereGeometry(0.142, 16, 12), mats.faceStone, [0, 0.24, 0.06], [0, 0, 0], [0.86, 1.02, 1.15]);
  // Sculpted equine jaw cheeks (distinct angular horse jaw silhouette!)
  for (const s of [-1, 1]) {
    addPart(group, new THREE.SphereGeometry(0.095, 12, 10), mats.stone, [s * 0.072, 0.16, 0.08], [0, 0, 0], [0.68, 0.92, 1.05]);
  }

  // Long Angular Tapered Horse Snout / Bridge of Nose (tilted down proudly at ~32 deg)
  const snoutGroup = new THREE.Group();
  snoutGroup.position.set(0, 0.21, 0.14);
  snoutGroup.rotation.x = 0.54;
  group.add(snoutGroup);

  // Upper nasal bridge (long angular horse face)
  addPart(snoutGroup, new THREE.CylinderGeometry(0.062, 0.105, 0.34, 12), mats.faceStone, [0, 0.0, 0.16], [Math.PI / 2, 0, 0], [0.88, 1.0, 0.88]);
  // Sculpted Horse Muzzle & Rounded Chin
  addPart(snoutGroup, new THREE.SphereGeometry(0.072, 14, 10), mats.faceStone, [0, -0.008, 0.335], [0, 0, 0], [0.95, 0.86, 1.12]);
  // Slightly parted lower jaw / chin
  addPart(snoutGroup, new THREE.SphereGeometry(0.052, 10, 8), mats.recessStone, [0, -0.056, 0.295], [0, 0, 0], [0.85, 0.55, 1.15]);

  // Carved Flared Equine Nostrils
  for (const s of [-1, 1]) {
    addPart(snoutGroup, new THREE.SphereGeometry(0.024, 10, 8), mats.recessStone, [s * 0.052, 0.008, 0.315], [0, s * 0.3, 0], [0.75, 0.65, 1.25]);
    // Nostril ridge flare
    addPart(snoutGroup, new THREE.TorusGeometry(0.023, 0.008, 6, 12), mats.faceStone, [s * 0.053, 0.012, 0.31], [0, s * Math.PI * 0.42, 0]);
  }

  // Gleaming Gold Equine Bridle, Noseband & Forehead Chanfron Armor Plate!
  addPart(snoutGroup, new THREE.TorusGeometry(0.072, 0.011, 8, 18), mats.gold, [0, -0.004, 0.25], [0, 0, 0], [0.92, 0.95, 1.0]);
  addPart(snoutGroup, new THREE.BoxGeometry(0.048, 0.016, 0.24), mats.gold, [0, 0.068, 0.12]);
  // Cheek bridle straps & gold bit rings
  for (const s of [-1, 1]) {
    addPart(snoutGroup, new THREE.TorusGeometry(0.026, 0.007, 6, 12), mats.gold, [s * 0.072, -0.025, 0.26], [0, Math.PI / 2, 0]);
    addPart(snoutGroup, new THREE.BoxGeometry(0.012, 0.016, 0.24), mats.gold, [s * 0.076, -0.01, 0.14], [0, s * 0.16, 0]);
  }

  // Expressive Side-Set Warhorse Eyes with Sculpted Brow Ridges
  for (const s of [-1, 1]) {
    addPart(group, new THREE.SphereGeometry(0.029, 12, 10), mats.eye, [s * 0.104, 0.245, 0.165]);
    // Sculpted upper brow arch
    addPart(group, new THREE.BoxGeometry(0.042, 0.022, 0.075), mats.recessStone, [s * 0.105, 0.278, 0.16], [0.22, s * 0.24, s * -0.25]);
  }

  // TALL POINTED Pricked Horse Ears (classic alert stallion silhouette!)
  for (const s of [-1, 1]) {
    const earCone = new THREE.ConeGeometry(0.042, 0.165, 8);
    addPart(group, earCone, mats.faceStone, [s * 0.078, 0.41, 0.035], [0.16, s * -0.18, s * -0.16], [0.72, 1.0, 1.05]);
    // Recessed inner ear notch
    addPart(group, new THREE.ConeGeometry(0.022, 0.11, 6), mats.recessStone, [s * 0.078, 0.405, 0.056], [0.16, s * -0.18, s * -0.16], [0.65, 1.0, 0.65]);
  }

  // Sweeping Sculpted Arching Horse Mane (serrated gothic stone locks running down the back of the neck!)
  const manePoints = [
    { pos: [0, 0.36, -0.02], rot: [0.35, 0, 0], scl: [0.065, 0.11, 0.11] },
    { pos: [0, 0.28, -0.09], rot: [0.65, 0, 0], scl: [0.072, 0.13, 0.13] },
    { pos: [0, 0.16, -0.135], rot: [0.95, 0, 0], scl: [0.075, 0.14, 0.13] },
    { pos: [0, 0.03, -0.155], rot: [1.15, 0, 0], scl: [0.075, 0.14, 0.13] },
    { pos: [0, -0.10, -0.155], rot: [1.28, 0, 0], scl: [0.072, 0.13, 0.12] }
  ];
  for (const mp of manePoints) {
    addPart(group, new THREE.ConeGeometry(0.65, 1.35, 6), mats.recessStone, mp.pos, mp.rot, mp.scl);
  }
  // Forelock crest tuft between the ears + gold chanfron jewel
  addPart(group, new THREE.ConeGeometry(0.038, 0.10, 6), mats.recessStone, [0, 0.36, 0.13], [0.75, 0, 0]);
  addPart(group, new THREE.OctahedronGeometry(0.028, 0), mats.gem, [0, 0.295, 0.182], [0, 0, 0], [0.85, 1.2, 0.55]);

  return group;
}

// =============================================================================
// 3. BISHOP — Sculpted Desert Camel Face & S-Curved Neck (उँट / Unt)
// =============================================================================
function buildCamelHead(mats) {
  const group = new THREE.Group();
  group.name = 'Sculpted_Camel_Head';

  // Ornate Desert Sanctum Collar at the base of the Bishop's shoulders
  addPart(group, new THREE.CylinderGeometry(0.155, 0.185, 0.075, 16), mats.stone, [0, 0.02, 0]);
  addPart(group, new THREE.TorusGeometry(0.17, 0.02, 8, 22), mats.gold, [0, 0.045, 0.01], [Math.PI / 2 + 0.1, 0, 0]);

  // SIGNATURE Sweeping U-Curved Camel Neck (dips forward & down slightly, then sweeps gracefully UP — totally distinct from Horse!)
  const camelNeckGeo = createCurvedTube(
    [
      [0, 0.02, -0.02],
      [0, 0.04, 0.12],
      [0, 0.16, 0.18],
      [0, 0.33, 0.14],
      [0, 0.44, 0.09]
    ],
    (t) => 0.118 * (1 - t * 0.28) + 0.014 * Math.sin(t * Math.PI),
    22,
    12
  );
  addPart(group, camelNeckGeo, mats.stone);

  // Characteristic Camel Throat Wool / Dewlap Fringe along the underside of the U-curve
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    addPart(
      group,
      new THREE.SphereGeometry(0.056 - t * 0.008, 10, 8),
      mats.recessStone,
      [0, 0.01 + t * 0.16, 0.16 + Math.sin(t * Math.PI) * 0.075],
      [0, 0, 0],
      [0.72, 1.15, 0.85]
    );
  }

  // DISTINCTIVE CAMEL HEAD (poised high & proud, horizontal Roman-nose profile!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.455, 0.095);
  headPivot.rotation.x = 0.06; // Nearly horizontal proud desert gaze (unlike horse's downward tucked head!)
  group.add(headPivot);

  // Narrower, elongated camel cranium
  addPart(headPivot, new THREE.SphereGeometry(0.112, 16, 12), mats.faceStone, [0, 0.02, 0.0], [0, 0, 0], [0.92, 0.88, 1.25]);

  // Iconic Convex "Roman-Nose" Camel Snout Bridge (bulges gently upward mid-snout)
  addPart(headPivot, new THREE.SphereGeometry(0.088, 14, 10), mats.faceStone, [0, 0.015, 0.145], [0, 0, 0], [0.88, 0.82, 1.48]);
  addPart(headPivot, new THREE.CylinderGeometry(0.066, 0.082, 0.24, 12), mats.faceStone, [0, -0.005, 0.175], [Math.PI / 2 + 0.08, 0, 0], [0.92, 1.0, 0.84]);

  // Unmistakable Soft Rounded Split Camel Upper Lip (hanging slightly over the lower lip!) & Rounded Chin
  for (const s of [-1, 1]) {
    addPart(headPivot, new THREE.SphereGeometry(0.044, 12, 10), mats.faceStone, [s * 0.026, -0.022, 0.305], [0, 0, 0], [0.85, 0.92, 1.1]);
  }
  // Vertical philtrum cleft shadow between split camel lips
  addPart(headPivot, new THREE.BoxGeometry(0.012, 0.045, 0.03), mats.recessStone, [0, -0.026, 0.335]);
  // Softly protruding camel lower lip / chin
  addPart(headPivot, new THREE.SphereGeometry(0.046, 10, 8), mats.recessStone, [0, -0.065, 0.268], [0, 0, 0], [0.95, 0.62, 1.12]);

  // Slit-like Diagonal Desert Camel Nostrils (high on the snout sides)
  for (const s of [-1, 1]) {
    addPart(headPivot, new THREE.BoxGeometry(0.016, 0.016, 0.052), mats.recessStone, [s * 0.058, 0.014, 0.268], [0.15, s * 0.28, s * 0.3]);
  }

  // HEAVY HOODED Supraorbital Desert Brow Ridges & Expressive Camel Eyes (signature camel facial landmark!)
  for (const s of [-1, 1]) {
    // Prominent projecting eyebrow shelf shielding the desert eye
    addPart(headPivot, new THREE.SphereGeometry(0.042, 10, 8), mats.faceStone, [s * 0.095, 0.062, 0.075], [0, 0, 0], [1.1, 0.52, 1.2]);
    // Deep-set calm camel eye
    addPart(headPivot, new THREE.SphereGeometry(0.027, 12, 10), mats.eye, [s * 0.094, 0.032, 0.082]);
    // Sculpted heavy eyelid
    addPart(headPivot, new THREE.BoxGeometry(0.04, 0.012, 0.052), mats.recessStone, [s * 0.098, 0.048, 0.082], [0, s * 0.15, s * -0.15]);
  }

  // SMALL ROUNDED Camel Ears tucked back on the crown (completely different from Horse's tall pointed ears & Elephant's giant fans!)
  for (const s of [-1, 1]) {
    addPart(headPivot, new THREE.SphereGeometry(0.036, 10, 8), mats.faceStone, [s * 0.096, 0.098, -0.055], [0, s * -0.35, s * -0.4], [0.85, 0.92, 0.45]);
    addPart(headPivot, new THREE.SphereGeometry(0.022, 8, 6), mats.recessStone, [s * 0.098, 0.096, -0.042], [0, s * -0.35, s * -0.4], [0.75, 0.82, 0.35]);
  }

  // Ornate Golden Royal Camel Halter, Forehead Crest Medallion & Hanging Cheek Tassels
  addPart(headPivot, new THREE.TorusGeometry(0.076, 0.011, 8, 18), mats.gold, [0, -0.008, 0.215], [0.1, 0, 0], [0.95, 0.92, 1.0]);
  addPart(headPivot, new THREE.TorusGeometry(0.096, 0.011, 8, 18), mats.gold, [0, 0.015, 0.02], [0.35, 0, 0], [1.05, 0.95, 1.0]);
  // Hanging golden caravan cheek tassels
  for (const s of [-1, 1]) {
    addPart(headPivot, new THREE.ConeGeometry(0.024, 0.085, 8), mats.gold, [s * 0.088, -0.072, 0.195], [0, 0, s * 0.12]);
  }
  // Royal Sanctum Camel Headpiece Jewel on the crown
  addPart(headPivot, new THREE.ConeGeometry(0.055, 0.115, 6), mats.gold, [0, 0.145, 0.01]);
  addPart(headPivot, new THREE.OctahedronGeometry(0.032, 0), mats.gem, [0, 0.115, 0.075], [0, 0, 0], [0.85, 1.2, 0.55]);

  return group;
}

// =============================================================================
// 4. KING — Sculpted Sovereign King's Face & Gothic Crown (राजा / Raja)
// =============================================================================
function buildKingHead(mats) {
  const group = new THREE.Group();
  group.name = 'Sculpted_King_Head';

  // Royal Collar & Sculpted Neck
  addPart(group, new THREE.CylinderGeometry(0.095, 0.135, 0.10, 14), mats.stone, [0, 0.03, 0]);
  addPart(group, new THREE.TorusGeometry(0.135, 0.022, 8, 22), mats.gold, [0, 0.01, 0], [Math.PI / 2, 0, 0]);

  // Noble Sculpted Human Head & Cranium
  addPart(group, new THREE.SphereGeometry(0.142, 18, 14), mats.faceStone, [0, 0.19, 0.01], [0, 0, 0], [0.90, 1.12, 0.96]);

  // Strong Masculine Brow Ridge & Cheekbones
  addPart(group, new THREE.BoxGeometry(0.175, 0.036, 0.075), mats.faceStone, [0, 0.245, 0.112], [0.08, 0, 0]);
  for (const s of [-1, 1]) {
    // Sculpted furrowed eyebrow
    addPart(group, new THREE.BoxGeometry(0.068, 0.018, 0.034), mats.recessStone, [s * 0.05, 0.252, 0.142], [0, s * -0.18, s * -0.12]);
    // Deep-set noble King's eye
    addPart(group, new THREE.SphereGeometry(0.022, 12, 10), mats.eye, [s * 0.048, 0.222, 0.132]);
    // Sculpted cheekbone
    addPart(group, new THREE.SphereGeometry(0.046, 10, 8), mats.faceStone, [s * 0.076, 0.182, 0.108], [0, 0, 0], [0.95, 0.78, 0.85]);
    // Sculpted royal ear
    addPart(group, new THREE.SphereGeometry(0.034, 8, 8), mats.stone, [s * 0.128, 0.195, -0.005], [0, 0, 0], [0.45, 1.05, 0.72]);
  }

  // Proud Aquiline Royal Nose
  addPart(group, new THREE.ConeGeometry(0.028, 0.092, 6), mats.faceStone, [0, 0.198, 0.155], [0.22, 0, 0], [0.85, 1.0, 1.05]);

  // Commanding Sweeping Royal Mustache
  for (const s of [-1, 1]) {
    addPart(
      group,
      new THREE.CapsuleGeometry(0.022, 0.065, 6, 8),
      mats.recessStone,
      [s * 0.048, 0.146, 0.145],
      [0.12, s * -0.32, s * 1.18]
    );
  }

  // Sculpted Full Layered Sovereign Beard (flowing majestically down the jaw & chest!)
  addPart(group, new THREE.ConeGeometry(0.118, 0.21, 12), mats.recessStone, [0, 0.065, 0.095], [Math.PI + 0.18, 0, 0], [1.05, 1.0, 0.72]);
  // Beard cheek sideburns framing the King's face
  for (const s of [-1, 1]) {
    addPart(group, new THREE.CapsuleGeometry(0.032, 0.095, 6, 8), mats.recessStone, [s * 0.098, 0.135, 0.065], [0.15, 0, s * 0.18]);
  }
  // Royal hair locks at the back of the head
  addPart(group, new THREE.SphereGeometry(0.138, 12, 10), mats.recessStone, [0, 0.18, -0.045], [0, 0, 0], [0.96, 1.05, 0.88]);

  // MAGNIFICENT TALL GOTHIC SOVEREIGN CROWN + ROYAL ORB & CROSS FINIAL!
  const crownBaseY = 0.295;
  addPart(group, new THREE.CylinderGeometry(0.152, 0.136, 0.085, 16), mats.gold, [0, crownBaseY + 0.03, 0.005]);
  // Bejeweled central crown band
  addPart(group, new THREE.TorusGeometry(0.146, 0.015, 8, 24), mats.gold, [0, crownBaseY + 0.005, 0.005], [Math.PI / 2, 0, 0]);
  // 8 Gothic Fleur-de-Lis Crown Spires + Jewels
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    const h = isCardinal ? 0.135 : 0.088;
    addPart(
      group,
      new THREE.ConeGeometry(0.032, h, 5),
      mats.gold,
      [Math.sin(ang) * 0.142, crownBaseY + 0.072 + h * 0.42, 0.005 + Math.cos(ang) * 0.142],
      [Math.cos(ang) * 0.12, 0, -Math.sin(ang) * 0.12]
    );
    if (isCardinal) {
      addPart(
        group,
        new THREE.OctahedronGeometry(0.022, 0),
        mats.gem,
        [Math.sin(ang) * 0.155, crownBaseY + 0.032, 0.005 + Math.cos(ang) * 0.155]
      );
    }
  }
  // Crown imperial arches & royal cross finial
  addPart(group, new THREE.TorusGeometry(0.115, 0.014, 8, 20, Math.PI), mats.gold, [0, crownBaseY + 0.075, 0.005]);
  addPart(group, new THREE.TorusGeometry(0.115, 0.014, 8, 20, Math.PI), mats.gold, [0, crownBaseY + 0.075, 0.005], [0, Math.PI / 2, 0]);
  addPart(group, new THREE.SphereGeometry(0.036, 12, 10), mats.gold, [0, crownBaseY + 0.205, 0.005]);
  // Unmistakable Sovereign Cross atop the King's crown
  addPart(group, new THREE.BoxGeometry(0.028, 0.145, 0.028), mats.gold, [0, crownBaseY + 0.295, 0.005]);
  addPart(group, new THREE.BoxGeometry(0.105, 0.028, 0.028), mats.gold, [0, crownBaseY + 0.312, 0.005]);

  return group;
}

// =============================================================================
// 5. QUEEN — Sculpted Regal Queen's Face, Flowing Veil & Tiara (रानी / Rani)
// =============================================================================
function buildQueenHead(mats) {
  const group = new THREE.Group();
  group.name = 'Sculpted_Queen_Head';

  // Graceful Sculpted Neck & Jeweled Choker Necklace
  addPart(group, new THREE.CylinderGeometry(0.068, 0.102, 0.115, 14), mats.faceStone, [0, 0.035, 0]);
  addPart(group, new THREE.TorusGeometry(0.088, 0.015, 8, 20), mats.gold, [0, 0.022, 0.006], [Math.PI / 2 + 0.12, 0, 0]);
  addPart(group, new THREE.OctahedronGeometry(0.022, 0), mats.gem, [0, 0.005, 0.096]);

  // Refined, Serene Sculpted Queen's Face (delicate oval proportions)
  addPart(group, new THREE.SphereGeometry(0.126, 18, 14), mats.faceStone, [0, 0.195, 0.018], [0, 0, 0], [0.86, 1.12, 0.94]);
  // Softly Tapered Chin & Jawline
  addPart(group, new THREE.SphereGeometry(0.068, 12, 10), mats.faceStone, [0, 0.112, 0.068], [0, 0, 0], [0.88, 0.85, 0.86]);

  // Delicate Arched Brows, Expressive Almond Eyes, Cheekbones & Sculpted Lips
  for (const s of [-1, 1]) {
    // Graceful arched eyebrow
    addPart(group, new THREE.TorusGeometry(0.032, 0.007, 6, 12, Math.PI * 0.72), mats.recessStone, [s * 0.044, 0.228, 0.122], [0, s * 0.25, 0.45]);
    // Almond eye & subtle upper eyelid curve
    addPart(group, new THREE.SphereGeometry(0.020, 12, 10), mats.eye, [s * 0.043, 0.214, 0.118], [0, 0, 0], [1.15, 0.85, 0.85]);
    // Soft sculpted cheek
    addPart(group, new THREE.SphereGeometry(0.042, 10, 8), mats.faceStone, [s * 0.066, 0.174, 0.095], [0, 0, 0], [0.9, 0.82, 0.82]);
    // Teardrop royal gold earrings
    addPart(group, new THREE.SphereGeometry(0.018, 8, 8), mats.gold, [s * 0.112, 0.145, 0.02], [0, 0, 0], [0.75, 1.35, 0.75]);
  }

  // Slender Graceful Nose
  addPart(group, new THREE.ConeGeometry(0.019, 0.068, 6), mats.faceStone, [0, 0.192, 0.136], [0.24, 0, 0], [0.85, 1.0, 1.0]);

  // Refined Sculpted Lips
  addPart(group, new THREE.CapsuleGeometry(0.011, 0.032, 5, 8), mats.recessStone, [0, 0.138, 0.125], [0, 0, Math.PI / 2]);
  addPart(group, new THREE.CapsuleGeometry(0.010, 0.026, 5, 8), mats.faceStone, [0, 0.126, 0.124], [0, 0, Math.PI / 2]);

  // Flowing Carved Royal Stone Hair, Braided Tresses & Regal Back Veil Framing the Face!
  addPart(group, new THREE.SphereGeometry(0.138, 16, 12), mats.stone, [0, 0.215, -0.025], [0, 0, 0], [0.98, 1.05, 1.02]);
  // Sweeping side hair waves framing both temples & draping gracefully onto the shoulders
  for (const s of [-1, 1]) {
    const tressGeo = createCurvedTube(
      [
        [s * 0.075, 0.275, 0.045],
        [s * 0.128, 0.205, 0.02],
        [s * 0.135, 0.105, -0.015],
        [s * 0.118, 0.005, -0.03]
      ],
      (t) => 0.046 * (1 - t * 0.18),
      14,
      10
    );
    addPart(group, tressGeo, mats.stone);
  }
  // Royal Flowing Stone Veil / Cape Drape behind the Queen's head
  addPart(group, new THREE.CylinderGeometry(0.105, 0.175, 0.27, 14, 1, false, Math.PI * 0.65, Math.PI * 1.7), mats.recessStone, [0, 0.11, -0.045]);

  // ORNATE GOTHIC QUEEN'S CORONET / DIADEM TIARA (distinctive open-pointed star tiara, different from King's cross crown!)
  const tiaraY = 0.285;
  addPart(group, new THREE.TorusGeometry(0.125, 0.016, 8, 24), mats.gold, [0, tiaraY, 0.008], [Math.PI / 2 - 0.1, 0, 0]);
  // Sweeping crescent tiara peaks with delicate pearl/orb tips (tallest radiant spire in front!)
  const tiaraSpireCount = 7;
  for (let i = 0; i < tiaraSpireCount; i++) {
    const frac = i / (tiaraSpireCount - 1); // 0..1 across front & sides
    const ang = (frac - 0.5) * Math.PI * 1.35; // -120° to +120° centered at front (+Z)
    const centerWeight = Math.cos(ang * 0.72);
    const spireH = 0.075 + Math.max(0, centerWeight) * 0.115;
    const rx = Math.sin(ang) * 0.122;
    const rz = 0.008 + Math.cos(ang) * 0.122;
    addPart(
      group,
      new THREE.ConeGeometry(0.022, spireH, 5),
      mats.gold,
      [rx, tiaraY + spireH * 0.48, rz],
      [Math.cos(ang) * 0.2, 0, -Math.sin(ang) * 0.2]
    );
    // Gleaming pearl/orb finial at the tip of every tiara point
    addPart(
      group,
      new THREE.SphereGeometry(0.016, 8, 8),
      mats.ivory,
      [rx * 1.08, tiaraY + spireH + 0.012, rz * 1.08]
    );
  }
  // Radiant Centerpiece Royal Diadem Gem
  addPart(group, new THREE.OctahedronGeometry(0.032, 0), mats.gem, [0, tiaraY + 0.068, 0.132], [0, 0, 0], [0.85, 1.35, 0.55]);

  return group;
}

// =============================================================================
// Bone Geometry Stripping & Seamless Head Mounting Helper
// =============================================================================
const HEAD_MOUNT_CONFIG = {
  rook: {
    boneName: 'Battlement_Crown',
    stripBoneNames: ['Battlement_Crown'],
    builder: buildElephantHead,
    offset: [0, 0.0, 0.02],
    scale: 1.06
  },
  knight: {
    boneName: 'Horse_Head',
    stripBoneNames: ['Horse_Head'],
    builder: buildHorseHead,
    offset: [0, 0.05, 0.04],
    scale: 1.24
  },
  bishop: {
    boneName: 'Head_Mitre',
    stripBoneNames: ['Head_Mitre'],
    builder: buildCamelHead,
    offset: [0, -0.02, 0.0],
    scale: 1.06
  },
  king: {
    boneName: 'Head_Crown',
    stripBoneNames: ['Head_Crown'],
    builder: buildKingHead,
    offset: [0, -0.02, 0.0],
    scale: 1.05
  },
  queen: {
    boneName: 'Head_Crown',
    stripBoneNames: ['Head_Crown'],
    builder: buildQueenHead,
    offset: [0, -0.01, 0.0],
    scale: 1.05
  }
};

/**
 * Strips triangles predominantly weighted to the replaced head bone(s) once on the loaded GLTF template,
 * leaving the sculpted torso, armor, shields, weapons, and skeletal animations 100% intact.
 */
export function prepareTemplateForSculptedHead(pieceType, templateScene) {
  const cfg = HEAD_MOUNT_CONFIG[pieceType];
  if (!cfg || !templateScene) return;

  const stripSet = new Set(cfg.stripBoneNames);

  templateScene.traverse((child) => {
    if (!child.isSkinnedMesh || !child.geometry || !child.skeleton) return;
    const bones = child.skeleton.bones || [];
    const targetIndices = new Set();
    bones.forEach((b, idx) => {
      if (b && stripSet.has(b.name)) targetIndices.add(idx);
    });
    if (targetIndices.size === 0) return;

    const geo = child.geometry;
    const skinIdx = geo.attributes.skinIndex;
    const skinWgt = geo.attributes.skinWeight;
    if (!skinIdx || !skinWgt) return;

    const isHeadVert = new Uint8Array(skinIdx.count);
    for (let i = 0; i < skinIdx.count; i++) {
      let headW = 0;
      if (targetIndices.has(skinIdx.getX(i))) headW += skinWgt.getX(i);
      if (targetIndices.has(skinIdx.getY(i))) headW += skinWgt.getY(i);
      if (targetIndices.has(skinIdx.getZ(i))) headW += skinWgt.getZ(i);
      if (targetIndices.has(skinIdx.getW(i))) headW += skinWgt.getW(i);
      if (headW >= 0.45) isHeadVert[i] = 1;
    }

    if (geo.index) {
      const idxArr = geo.index.array;
      const kept = [];
      for (let i = 0; i < idxArr.length; i += 3) {
        const a = idxArr[i];
        const b = idxArr[i + 1];
        const c = idxArr[i + 2];
        if (isHeadVert[a] && isHeadVert[b] && isHeadVert[c]) continue;
        if ((isHeadVert[a] + isHeadVert[b] + isHeadVert[c]) >= 2) continue;
        kept.push(a, b, c);
      }
      geo.setIndex(kept);
    } else {
      const posAttr = geo.attributes.position;
      for (let i = 0; i < posAttr.count; i += 3) {
        if ((isHeadVert[i] + isHeadVert[i + 1] + isHeadVert[i + 2]) >= 2) {
          posAttr.setXYZ(i, 0, 0, 0);
          posAttr.setXYZ(i + 1, 0, 0, 0);
          posAttr.setXYZ(i + 2, 0, 0, 0);
        }
      }
      posAttr.needsUpdate = true;
    }
  });
}

/**
 * Mounts the unmistakable sculpted stone head (Elephant / Horse / Camel / King / Queen)
 * directly onto the piece's animated head bone with exact rest-pose counter-rotation so
 * +Y is upright and +Z faces the opponent on every piece regardless of rig orientation.
 */
export function attachSculptedPieceHead(pieceType, root, color, primaryMat, goldTrimMat, forgedSteelMat) {
  const cfg = HEAD_MOUNT_CONFIG[pieceType];
  if (!cfg || !root) return;

  let targetBone = null;
  root.traverse((child) => {
    if (!targetBone && child.name === cfg.boneName) {
      targetBone = child;
    }
  });
  if (!targetBone) return;

  // Compute bone's exact rest-pose world quaternion while root is at identity transform
  root.updateMatrixWorld(true);
  const restWorldQuat = new THREE.Quaternion();
  targetBone.getWorldQuaternion(restWorldQuat);

  const mountPivot = new THREE.Group();
  mountPivot.name = `SculptedHeadMount_${pieceType}`;
  mountPivot.quaternion.copy(restWorldQuat).invert();

  const mats = getSculptMaterials(primaryMat, goldTrimMat, forgedSteelMat, color);
  const sculptedHead = cfg.builder(mats);
  sculptedHead.position.set(cfg.offset[0], cfg.offset[1], cfg.offset[2]);
  sculptedHead.scale.setScalar(cfg.scale);

  mountPivot.add(sculptedHead);
  targetBone.add(mountPivot);
}
