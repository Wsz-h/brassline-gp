/** Build a small enamel-and-brass racer with a raised clockwork rider. */
export function createKart(THREE, appearance, isPlayer = false) {
  const root = new THREE.Group();
  const shell = new THREE.Group();
  root.add(shell);

  const paint = material(THREE, appearance.color || '#eab649', 0.56, 0.23);
  const trim = material(THREE, appearance.accent || '#f6d58a', 0.4, 0.58);
  const darkPaint = material(THREE, shade(THREE, appearance.color || '#eab649', 0.46), 0.5, 0.28);
  const rubber = material(THREE, '#111821', 0.94, 0.08);
  const steel = material(THREE, '#6a7780', 0.29, 0.76);
  const helmetPaint = material(THREE, appearance.accent || '#f6d58a', 0.47, 0.3);
  const visor = material(THREE, '#132d39', 0.22, 0.82);
  const edgeLight = material(THREE, '#fff1c0', 0.34, 0.56, true);
  const exhaustGlow = material(THREE, isPlayer ? '#ffb650' : appearance.accent || '#ebcc83', 0.3, 0.2, true);
  const wheels = [];
  const exhausts = [];

  buildChassis(THREE, shell, paint, darkPaint, trim, steel);
  buildRider(THREE, shell, helmetPaint, visor, trim, isPlayer);
  buildWheels(THREE, shell, wheels, rubber, steel, trim, appearance.style);
  buildLights(THREE, shell, edgeLight, trim);
  buildExhaust(THREE, shell, exhaustGlow, steel, trim, exhausts);

  const fins = [];
  if (appearance.style === 'glider' || isPlayer) {
    fins.push(buildWing(THREE, shell, paint, trim, 1));
    if (appearance.style === 'glider') {
      fins.push(buildWing(THREE, shell, darkPaint, trim, -1));
    }
  }

  if (isPlayer) buildPlayerCrest(THREE, shell, trim);

  let elapsed = 0;
  const update = ({ steering = 0, drifting = false, boosting = false, speed = 0 }) => {
    elapsed += 0.016;
    const motion = Math.min(1, Math.max(0, speed / 70));
    const slideLean = drifting ? Math.sign(steering || 1) : 0;
    shell.rotation.z = -slideLean * (drifting ? 0.16 : 0) - steering * 0.045;
    shell.rotation.x = Math.sin(elapsed * 8 + speed * 0.07) * 0.018 * motion;
    shell.position.y = Math.sin(elapsed * 5) * 0.022 * motion;

    for (let index = 0; index < wheels.length; index += 1) {
      const wheel = wheels[index];
      wheel.pivot.rotation.x += motion * 0.25;
      if (wheel.front) wheel.mount.rotation.y = steering * -0.24;
    }

    for (let index = 0; index < exhausts.length; index += 1) {
      exhausts[index].material.emissiveIntensity = boosting ? 4.8 + Math.sin(elapsed * 30) * 1.6 : 0.2;
      exhausts[index].scale.setScalar(boosting ? 1.35 + Math.sin(elapsed * 36 + index) * 0.16 : 0.82);
    }

    for (let index = 0; index < fins.length; index += 1) {
      fins[index].rotation.z = Math.sin(elapsed * 3 + index * Math.PI) * 0.09;
    }
  };

  root.userData.appearance = appearance;
  return { root, update };
}

function material(THREE, color, roughness, metalness, luminous = false) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    emissive: luminous ? new THREE.Color(color) : new THREE.Color('#000000'),
    emissiveIntensity: luminous ? 1.5 : 0,
  });
}

function shade(THREE, color, amount) {
  return new THREE.Color(color).multiplyScalar(amount);
}

function box(THREE, parent, geometry, paint, position, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, paint);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(THREE, parent, radius, paint, position, scale = [1, 1, 1], detail = 1) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), paint);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildChassis(THREE, parent, paint, darkPaint, trim, steel) {
  box(THREE, parent, new THREE.BoxGeometry(1.55, 0.2, 1.98), darkPaint, [0, 0.48, 0]);

  const hull = sphere(THREE, parent, 0.8, paint, [0, 0.63, -0.02], [0.98, 0.31, 1.42], 1);
  hull.scale.set(0.92, 0.35, 1.31);

  const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.61, 0.27, 8), paint);
  bonnet.rotation.x = Math.PI / 2;
  bonnet.rotation.z = Math.PI / 8;
  bonnet.position.set(0, 0.75, 0.37);
  bonnet.scale.set(1, 0.95, 1.05);
  bonnet.castShadow = true;
  parent.add(bonnet);

  box(THREE, parent, new THREE.BoxGeometry(0.19, 0.055, 1.5), trim, [0, 0.82, -0.02]);
  box(THREE, parent, new THREE.BoxGeometry(1.45, 0.1, 0.13), steel, [0, 0.51, 1.03]);
  box(THREE, parent, new THREE.BoxGeometry(1.31, 0.07, 0.1), trim, [0, 0.56, 1.105]);

  for (let index = -1; index <= 1; index += 1) {
    box(
      THREE,
      parent,
      new THREE.BoxGeometry(0.045, 0.035, 0.29),
      index === 0 ? steel : trim,
      [index * 0.32, 0.81, 0.6],
    );
  }

  const cockpitLip = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 7, 14), steel);
  cockpitLip.position.set(0, 0.75, -0.21);
  cockpitLip.rotation.x = Math.PI / 2;
  cockpitLip.scale.set(1.3, 0.92, 1);
  cockpitLip.castShadow = true;
  parent.add(cockpitLip);
}

function buildRider(THREE, parent, helmetPaint, visor, trim, isPlayer) {
  const jacket = material(THREE, isPlayer ? '#15212b' : '#202b34', 0.7, 0.15);
  const gloves = material(THREE, '#dbc99c', 0.82, 0.05);
  sphere(THREE, parent, 0.34, jacket, [0, 0.95, -0.2], [0.82, 0.86, 0.88], 1);
  sphere(THREE, parent, 0.31, helmetPaint, [0, 1.18, -0.16], [1.02, 0.98, 0.93], 2);

  box(THREE, parent, new THREE.BoxGeometry(0.39, 0.13, 0.12), visor, [0, 1.19, 0.09]);
  box(THREE, parent, new THREE.BoxGeometry(0.42, 0.042, 0.14), trim, [0, 1.29, 0.05]);

  sphere(THREE, parent, 0.12, gloves, [-0.35, 0.86, 0.2], [0.82, 0.8, 0.9], 1);
  sphere(THREE, parent, 0.12, gloves, [0.35, 0.86, 0.2], [0.82, 0.8, 0.9], 1);

  const scarf = box(THREE, parent, new THREE.BoxGeometry(0.37, 0.09, 0.2), trim, [0, 0.92, -0.45]);
  scarf.rotation.x = -0.27;
}

function buildWheels(THREE, parent, wheels, rubber, steel, trim, style) {
  const wheelLayout = [
    { x: -0.77, y: 0.38, z: 0.62, front: true },
    { x: 0.77, y: 0.38, z: 0.62, front: true },
    { x: -0.79, y: 0.39, z: -0.66, front: false },
    { x: 0.79, y: 0.39, z: -0.66, front: false },
  ];

  for (let index = 0; index < wheelLayout.length; index += 1) {
    const settings = wheelLayout[index];
    const mount = new THREE.Group();
    mount.position.set(settings.x, settings.y, settings.z);
    parent.add(mount);

    const pivot = new THREE.Group();
    mount.add(pivot);
    const wheelWidth = style === 'heavy' ? 0.34 : 0.28;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, wheelWidth, 12), rubber);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    tire.receiveShadow = true;
    pivot.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, wheelWidth + 0.015, 10), steel);
    rim.rotation.z = Math.PI / 2;
    pivot.add(rim);

    for (let face = -1; face <= 1; face += 2) {
      const cap = sphere(THREE, pivot, 0.13, trim, [face * (wheelWidth * 0.51 + 0.012), 0, 0], [0.2, 1, 1], 1);
      cap.castShadow = false;

      const hub = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.019, 5, 12), trim);
      hub.position.set(face * (wheelWidth * 0.51 + 0.018), 0, 0);
      hub.rotation.y = Math.PI / 2;
      pivot.add(hub);
    }

    wheels.push({ mount, pivot, front: settings.front });
  }

  if (style === 'heavy') {
    box(THREE, parent, new THREE.BoxGeometry(1.78, 0.12, 0.7), steel, [0, 0.72, -0.68]);
  }
}

function buildLights(THREE, parent, edgeLight, trim) {
  const lampMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff4db'),
    emissive: new THREE.Color('#ffd18a'),
    emissiveIntensity: 2.2,
    roughness: 0.26,
    metalness: 0.3,
  });

  sphere(THREE, parent, 0.115, lampMaterial, [-0.44, 0.72, 0.87], [1, 0.83, 0.54], 1);
  sphere(THREE, parent, 0.115, lampMaterial, [0.44, 0.72, 0.87], [1, 0.83, 0.54], 1);

  for (let index = -1; index <= 1; index += 2) {
    const pipe = box(THREE, parent, new THREE.BoxGeometry(0.055, 0.17, 0.11), edgeLight, [index * 0.35, 0.51, -1.03]);
    pipe.rotation.x = -0.21;
  }

  sphere(THREE, parent, 0.05, trim, [0, 1.19, -0.446], [1.2, 1.2, 0.5], 1);
}

function buildExhaust(THREE, parent, glowPaint, steel, trim, exhausts) {
  for (let index = -1; index <= 1; index += 2) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.078, 0.25, 10), steel);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(index * 0.32, 0.57, -1.1);
    exhaust.castShadow = true;
    parent.add(exhaust);

    const glow = sphere(THREE, parent, 0.092, glowPaint, [index * 0.32, 0.57, -1.235], [1, 0.82, 0.7], 1);
    glow.visible = true;
    exhausts.push(glow);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 5, 10), trim);
    collar.position.set(index * 0.32, 0.57, -1.175);
    collar.rotation.x = Math.PI / 2;
    parent.add(collar);
  }
}

function buildWing(THREE, parent, paint, trim, side) {
  const fin = new THREE.Group();
  fin.position.set(side * 0.65, 0.75, -0.66);
  parent.add(fin);

  const support = box(THREE, fin, new THREE.BoxGeometry(0.08, 0.21, 0.4), trim, [side * 0.2, 0.02, -0.03]);
  support.rotation.z = side * 0.15;

  const blade = box(THREE, fin, new THREE.BoxGeometry(0.75, 0.08, 0.3), paint, [side * 0.2, 0.18, -0.04]);
  blade.rotation.z = side * 0.08;

  box(THREE, fin, new THREE.BoxGeometry(0.69, 0.026, 0.075), trim, [side * 0.2, 0.225, 0.09]);
  return fin;
}

function buildPlayerCrest(THREE, parent, trim) {
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.022, 6, 16), trim);
  crest.position.set(0, 1.53, -0.16);
  crest.rotation.x = Math.PI / 2;
  crest.castShadow = true;
  parent.add(crest);

  const crown = sphere(THREE, parent, 0.095, trim, [0, 1.57, -0.16], [1.25, 1, 0.52], 1);
  crown.castShadow = true;
}
