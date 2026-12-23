import { CIRCUITS, ITEMS, SHORTCUTS, randomAt, wrapDistance } from './config.js';

const ROAD_WIDTH = 8.8;
const SHOULDER_WIDTH = 12.8;
const ROAD_SEGMENTS = 720;
const TRACK_STEPS = 48;

function paintAsphalt(THREE, shade, seed, lineWidth = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;

  const context = canvas.getContext('2d');
  context.fillStyle = shade;
  context.fillRect(0, 0, 512, 512);

  const random = randomAt(seed);
  for (let index = 0; index < 3900; index += 1) {
    const light = random() > 0.52;
    const alpha = 0.012 + random() * 0.045;
    const width = 1 + random() * 3;
    context.fillStyle = light ? `rgba(255,238,204,${alpha})` : `rgba(9,15,20,${alpha * 1.7})`;
    context.fillRect(random() * 512, random() * 512, width, 1 + random() * 2);
  }

  context.globalAlpha = 0.13;
  context.strokeStyle = '#eee4c4';
  context.lineWidth = lineWidth;
  context.setLineDash([72, 112]);
  context.beginPath();
  context.moveTo(255, 0);
  context.lineTo(255, 512);
  context.stroke();
  context.setLineDash([]);
  context.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(22, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createRibbon(THREE, curve, length, steps, inside, outside, material, elevation = () => 0.12) {
  const positions = [];
  const coordinates = [];
  const indices = [];

  for (let index = 0; index <= steps; index += 1) {
    const progress = index / steps;
    const centre = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress);
    const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const top = elevation(progress) + centre.y;
    const left = centre.clone().addScaledVector(side, inside);
    const right = centre.clone().addScaledVector(side, outside);

    positions.push(left.x, top, left.z, right.x, top, right.z);
    coordinates.push(progress * length / 17, 0, progress * length / 17, 1);

    if (index < steps) {
      const first = index * 2;
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.receiveShadow = true;
  return ribbon;
}

function cube(THREE, group, material, width, height, depth, x, y, z, rotation = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createTextBadge(THREE, label, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 216;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgba(18,30,33,.84)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = accent;
  context.fillRect(0, 0, 12, canvas.height);
  context.fillRect(canvas.width - 12, 0, 12, canvas.height);
  context.font = '700 78px Arial, sans-serif';
  context.fillStyle = '#f8efd9';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 512, 108, 900);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const geometry = new THREE.PlaneGeometry(10.8, 2.28);
  const badge = new THREE.Group();
  const front = new THREE.Mesh(geometry, material);
  const back = new THREE.Mesh(geometry, material);
  back.rotation.y = Math.PI;
  back.position.z = -0.025;
  badge.add(front, back);
  badge.position.y = 7.8;
  return badge;
}

function createFinishLine(THREE, scene, curve, length) {
  const frame = curve.getTangentAt(0);
  const yaw = Math.atan2(frame.x, frame.z);
  const centre = curve.getPointAt(0);
  const group = new THREE.Group();
  group.position.copy(centre);
  group.position.y = 0.3;
  group.rotation.y = yaw;

  for (let column = -8; column < 8; column += 1) {
    for (let row = 0; row < 2; row += 1) {
      const material = new THREE.MeshBasicMaterial({ color: (column + row) % 2 === 0 ? 0xf4ebd4 : 0x182123 });
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.75), material);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(column + 0.5, 0.02 + row * 0.005, -0.37 + row * 0.75);
      group.add(tile);
    }
  }
  scene.add(group);

  return {
    distance: length,
    group,
  };
}

function createStartArch(THREE, scene, curve, track, palette) {
  const frame = curve.getTangentAt(0);
  const centre = curve.getPointAt(0);
  const group = new THREE.Group();
  group.position.set(centre.x, 0, centre.z);
  group.rotation.y = Math.atan2(frame.x, frame.z);

  const dark = new THREE.MeshStandardMaterial({ color: 0x35423f, roughness: 0.54, metalness: 0.58 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a253, roughness: 0.3, metalness: 0.75 });
  const beam = new THREE.MeshStandardMaterial({ color: 0xf2e1b1, roughness: 0.32, metalness: 0.42 });

  cube(THREE, group, dark, 0.72, 7.3, 1.1, -8.4, 3.55, 0);
  cube(THREE, group, dark, 0.72, 7.3, 1.1, 8.4, 3.55, 0);
  cube(THREE, group, gold, 17.2, 0.55, 1.2, 0, 7.15, 0);
  cube(THREE, group, beam, 4.2, 0.16, 1.26, 0, 6.72, -0.01);

  const signText = track.circuit.id === 'gearwater' ? 'THE CLOCK STARTS HERE' : track.circuit.name;
  const sign = createTextBadge(THREE, signText, `#${palette.trim.toString(16).padStart(6, '0')}`);
  sign.scale.set(0.88, 0.88, 1);
  sign.position.set(0, 5.35, 0.1);
  group.add(sign);

  const lamps = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.14, 9, 7),
    new THREE.MeshBasicMaterial({ color: 0xf3da9c }),
    14,
  );
  const transform = new THREE.Object3D();
  for (let index = 0; index < 14; index += 1) {
    transform.position.set((index - 6.5) * 1.15, 6.72, -0.69);
    transform.scale.setScalar(index % 3 === 0 ? 1.3 : 1);
    transform.updateMatrix();
    lamps.setMatrixAt(index, transform.matrix);
  }
  group.add(lamps);
  scene.add(group);

  return group;
}

function makeTree(THREE, scene, position, scale, colours) {
  const base = new THREE.Group();
  base.position.copy(position);
  base.scale.setScalar(scale);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.38, 1.5, 7),
    new THREE.MeshStandardMaterial({ color: 0x59463a, roughness: 0.94 }),
  );
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  base.add(trunk);

  for (let index = 0; index < 3; index += 1) {
    const canopy = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05 - index * 0.17, 1),
      new THREE.MeshStandardMaterial({ color: colours[index % colours.length], roughness: 0.82, flatShading: true }),
    );
    canopy.position.set(0, 1.45 + index * 0.68, index === 1 ? 0.05 : 0);
    canopy.castShadow = true;
    base.add(canopy);
  }

  scene.add(base);
  return base;
}

function makeQuayBuilding(THREE, scene, position, yaw, height, random, palette) {
  const building = new THREE.Group();
  building.position.copy(position);
  building.position.y -= 0.1;
  building.rotation.y = yaw;

  const plaster = new THREE.MeshStandardMaterial({
    color: palette.flora[Math.floor(random() * palette.flora.length)], roughness: 0.88, flatShading: true,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x435a55, roughness: 0.66, metalness: 0.34 });
  const roof = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.52, metalness: 0.35 });
  const width = 3.8 + random() * 2.1;

  cube(THREE, building, plaster, width, height, 3.8, 0, height / 2, 0);
  cube(THREE, building, dark, width * 1.11, 0.44, 4.15, 0, height + 0.06, 0);
  cube(THREE, building, roof, width * 1.17, 0.22, 4.35, 0, height + 0.36, 0);

  const windows = new THREE.MeshBasicMaterial({ color: 0xf0ce92 });
  const windowCount = Math.max(2, Math.floor(height / 2.4));
  for (let row = 0; row < windowCount; row += 1) {
    const y = 1.25 + row * 2.3;
    for (const x of [-width * 0.27, width * 0.27]) {
      cube(THREE, building, windows, 0.45, 0.85, 0.1, x, y, 1.95);
    }
  }

  scene.add(building);
  return building;
}

function addEnvironment(THREE, scene, track, palette, circuitIndex) {
  const random = randomAt(4421 + circuitIndex * 83);
  const platformMaterial = new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 1 });
  const platform = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), platformMaterial);
  platform.rotation.x = -Math.PI / 2;
  platform.receiveShadow = true;
  scene.add(platform);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(440, 440),
    new THREE.MeshStandardMaterial({ color: palette.water, roughness: 0.31, metalness: 0.24, transparent: true, opacity: 0.57 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.39;
  scene.add(water);

  const foundationMaterial = new THREE.MeshStandardMaterial({ color: 0x3f4542, roughness: 0.73, metalness: 0.24 });
  const gold = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.37, metalness: 0.74 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xdec69b, roughness: 0.9 });

  const towerFrame = track.curve.getTangentAt(0.115);
  const towerPoint = track.curve.getPointAt(0.115);
  const towerSide = new THREE.Vector3(towerFrame.z, 0, -towerFrame.x).normalize();
  const tower = new THREE.Group();
  tower.position.copy(towerPoint).addScaledVector(towerSide, -17);
  tower.position.y = 0;

  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 6.3, 2.7, 12), foundationMaterial);
  towerBase.position.y = 1.3;
  tower.add(towerBase);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 3.05, 16, 12), stone);
  shaft.position.y = 10.7;
  shaft.castShadow = true;
  tower.add(shaft);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.21, 8, 48), gold);
  ring.position.y = 15.8;
  ring.rotation.x = Math.PI / 2;
  tower.add(ring);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 5.2, 12), gold);
  roof.position.y = 20.8;
  roof.castShadow = true;
  tower.add(roof);

  const clock = new THREE.Mesh(
    new THREE.CircleGeometry(1.95, 32),
    new THREE.MeshBasicMaterial({ color: 0xeee0bf, side: THREE.DoubleSide }),
  );
  clock.position.set(0, 10.9, 3.06);
  tower.add(clock);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.3, 8), gold);
  spindle.position.set(0, 10.8, 3.11);
  spindle.rotation.z = 0.54;
  tower.add(spindle);
  scene.add(tower);

  for (let index = 0; index < 42; index += 1) {
    const progress = (index + random() * 0.56) / 42;
    const frame = track.curve.getTangentAt(progress);
    const side = new THREE.Vector3(frame.z, 0, -frame.x).normalize();
    const centre = track.curve.getPointAt(progress);
    const direction = random() > 0.5 ? -1 : 1;
    const distance = 21 + random() * 18;
    const location = centre.clone().addScaledVector(side, direction * distance);

    if (circuitIndex === 1 && random() > 0.19) {
      makeTree(THREE, scene, location, 0.86 + random() * 0.53, palette.flora);
      continue;
    }

    const height = circuitIndex === 2 ? 3.8 + random() * 11 : 3.2 + random() * 8;
    makeQuayBuilding(THREE, scene, location, Math.atan2(frame.x, frame.z), height, random, palette);
  }

  for (let dock = 0; dock < 3; dock += 1) {
    const progress = 0.23 + dock * 0.29;
    const frame = track.curve.getTangentAt(progress);
    const side = new THREE.Vector3(frame.z, 0, -frame.x).normalize();
    const point = track.curve.getPointAt(progress).addScaledVector(side, dock % 2 === 0 ? -28 : 28);
    const boat = new THREE.Group();
    boat.position.copy(point);
    boat.rotation.y = Math.atan2(frame.x, frame.z);
    const hull = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.35, 7.1, 4, 8),
      new THREE.MeshStandardMaterial({ color: dock === 0 ? 0xa8654d : 0x526b68, roughness: 0.73 }),
    );
    hull.rotation.x = Math.PI / 2;
    hull.position.y = 0.18;
    boat.add(hull);
    cube(THREE, boat, gold, 0.25, 5.8, 0.25, 0, 3.15, 0);
    cube(THREE, boat, stone, 3.4, 1.8, 0.2, 0, 4.7, 0);
    scene.add(boat);
  }
}

function addInfrastructure(THREE, scene, track, palette, circuitIndex) {
  const frame = track.curve.getTangentAt(0.5);
  const centre = track.curve.getPointAt(0.5);
  const yaw = Math.atan2(frame.x, frame.z);
  const bridge = new THREE.Group();
  bridge.position.set(centre.x, 0, centre.z);
  bridge.rotation.y = yaw;

  const steel = new THREE.MeshStandardMaterial({ color: 0x5b625c, roughness: 0.47, metalness: 0.66 });
  const gold = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.27, metalness: 0.81 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x263536, roughness: 0.43, metalness: 0.32 });
  const width = 16.4;

  cube(THREE, bridge, steel, 1.05, 10.4, 1.1, -10.5, 5.2, 0);
  cube(THREE, bridge, steel, 1.05, 10.4, 1.1, 10.5, 5.2, 0);
  cube(THREE, bridge, steel, width, 0.63, 1.3, 0, 10.1, 0);
  cube(THREE, bridge, panel, 12.8, 2.55, 0.38, 0, 8.3, -0.71);

  const badge = createTextBadge(THREE, circuitIndex === 2 ? 'MOONVAULT // THE LONG WAY HOME' : 'BRASSLINE // KEEP YOUR TIME', `#${palette.trim.toString(16).padStart(6, '0')}`);
  badge.position.set(0, 8.3, 0.63);
  badge.scale.set(0.95, 0.95, 1);
  bridge.add(badge);
  scene.add(bridge);

  for (let side = -1; side <= 1; side += 2) {
    for (let index = 0; index < 8; index += 1) {
      const sample = track.sample(track.length * 0.5 + (index - 3.5) * 2.5, side * 8.0);
      const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.16, 0.82, 7),
        new THREE.MeshBasicMaterial({ color: index % 2 ? palette.trim : 0xf8e8bd }),
      );
      pylon.position.copy(sample.position);
      pylon.position.y += 0.5;
      scene.add(pylon);
    }
  }
}

function placeCrate(THREE, scene, track, position) {
  const crate = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xecd39c, roughness: 0.31, metalness: 0.42, emissive: 0x5a3511, emissiveIntensity: 0.48 }),
  );
  const bands = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.17, 0.23),
    new THREE.MeshStandardMaterial({ color: track.palette.trim, roughness: 0.27, metalness: 0.74, emissive: track.palette.trim, emissiveIntensity: 0.19 }),
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.06, 8, 32),
    new THREE.MeshBasicMaterial({ color: track.palette.trim }),
  );

  crate.add(body, bands, ring);
  bands.rotation.y = 0.78;
  ring.rotation.x = Math.PI / 2;
  crate.position.copy(position);
  crate.position.y += 1.42;
  scene.add(crate);

  return {
    node: crate,
    originalY: crate.position.y,
    distance: position.distance,
    lane: position.lane,
    active: true,
    spin: position.distance * 0.17 + position.lane * 0.08,
  };
}

function addItemBoxes(THREE, scene, track) {
  const positions = [];
  const boxes = [];
  for (let lap = 0; lap < 4; lap += 1) {
    const offset = lap / 4;
    const lanes = [-4.1, 0, 4.1];
    for (let lane = 0; lane < lanes.length; lane += 1) {
      const progress = (0.16 + offset + (lane % 2) * 0.035) % 1;
      const sample = track.sample(track.length * progress, lanes[(lane + lap) % lanes.length]);
      sample.distance = track.length * progress;
      positions.push(sample);
    }
  }

  for (const position of positions) boxes.push(placeCrate(THREE, scene, track, position));
  return boxes;
}

export function buildTrack(THREE, scene, circuitIndex = 0) {
  const palette = CIRCUITS[circuitIndex].palette;
  const points = CIRCUITS[circuitIndex].points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal', 0.55);
  const length = curve.getLength();
  const track = {
    curve,
    length,
    palette,
    circuit: CIRCUITS[circuitIndex],
    width: ROAD_WIDTH,
    frameAt(distance) {
      const progress = wrapDistance(distance, length) / length;
      const centre = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress).normalize();
      const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
      const crest = 0.45 * Math.sin(progress * Math.PI * 4) + 0.2 * Math.sin(progress * Math.PI * 2);
      centre.y += crest;
      return { centre, tangent, side, progress, crest };
    },
    sample(distance, lane = 0) {
      const frame = this.frameAt(distance);
      const position = frame.centre.clone().addScaledVector(frame.side, lane);
      return { ...frame, position, lane };
    },
    shortcutAhead(distance, threshold = 19) {
      const progress = wrapDistance(distance, length) / length;
      return SHORTCUTS.find((shortcut) => {
        const difference = Math.abs(progress - shortcut.at);
        return Math.min(difference, 1 - difference) * length < threshold;
      }) ?? null;
    },
  };

  const asphalt = paintAsphalt(THREE, circuitIndex === 2 ? '#252d39' : '#30343a', 185 + circuitIndex * 97);
  const edgeTexture = paintAsphalt(THREE, '#b99160', 93 + circuitIndex * 29, 3);
  const mainRoad = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.91, metalness: 0.07 });
  const outerRoad = new THREE.MeshStandardMaterial({ map: edgeTexture, roughness: 0.76, metalness: 0.17 });

  scene.background = new THREE.Color(palette.sky);
  scene.fog = new THREE.Fog(palette.sky, 130, 300);
  scene.add(createRibbon(THREE, curve, length, ROAD_SEGMENTS, -SHOULDER_WIDTH, SHOULDER_WIDTH, outerRoad, () => 0.025));
  scene.add(createRibbon(THREE, curve, length, ROAD_SEGMENTS, -ROAD_WIDTH, ROAD_WIDTH, mainRoad, (p) => 0.1 + 0.45 * Math.sin(p * Math.PI * 4) + 0.2 * Math.sin(p * Math.PI * 2)));

  const kerbMaterial = new THREE.MeshStandardMaterial({ color: 0xe9ddbd, roughness: 0.68, metalness: 0.08 });
  const copperKerb = new THREE.MeshStandardMaterial({ color: 0xbe735c, roughness: 0.51, metalness: 0.21 });
  const sparkle = new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.26, metalness: 0.77, emissive: palette.trim, emissiveIntensity: 0.13 });

  for (let segment = 0; segment < ROAD_SEGMENTS; segment += 3) {
    const centre = length * segment / ROAD_SEGMENTS;
    const frame = track.frameAt(centre);
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.17, 0.78),
        Math.floor(segment / 3) % 2 === 0 ? kerbMaterial : copperKerb,
      );
      stripe.position.copy(frame.centre).addScaledVector(frame.side, side * (ROAD_WIDTH + 0.42));
      stripe.position.y += 0.24;
      stripe.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
      stripe.castShadow = true;
      scene.add(stripe);
    }
  }

  for (const shortcut of SHORTCUTS) {
    const bridge = new THREE.Group();
    const start = track.sample(length * shortcut.at, shortcut.side * (ROAD_WIDTH + 1.7));
    bridge.position.copy(start.position);
    bridge.rotation.y = Math.atan2(start.tangent.x, start.tangent.z);
    bridge.position.y += 1.35;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(3.55, 0.48, length * 0.108),
      new THREE.MeshStandardMaterial({ color: palette.trim, roughness: 0.34, metalness: 0.72, emissive: palette.trim, emissiveIntensity: 0.09 }),
    );
    deck.castShadow = true;
    bridge.add(deck);

    for (const railSide of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.72, length * 0.103),
        sparkle,
      );
      rail.position.set(railSide * 1.72, 0.49, 0);
      bridge.add(rail);
    }

    const entrySign = createTextBadge(THREE, shortcut.name, '#e6be6c');
    entrySign.scale.set(0.41, 0.41, 1);
    entrySign.position.set(0, 4.1, -length * 0.045);
    bridge.add(entrySign);
    scene.add(bridge);
  }

  addEnvironment(THREE, scene, track, palette, circuitIndex);
  addInfrastructure(THREE, scene, track, palette, circuitIndex);
  createStartArch(THREE, scene, curve, track, palette);
  track.finishLine = createFinishLine(THREE, scene, curve, length);
  track.boxes = addItemBoxes(THREE, scene, track);
  track.boxes.forEach((box, index) => {
    box.index = index;
    box.respawnAt = 0;
  });

  const lights = new THREE.Group();
  for (let index = 0; index < 60; index += 1) {
    const progress = index / 60;
    const side = index % 2 === 0 ? -1 : 1;
    const point = track.sample(length * progress, side * (ROAD_WIDTH + 2.4));
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.17, 3.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x685a42, roughness: 0.4, metalness: 0.76 }),
    );
    post.position.copy(point.position);
    post.position.y += 1.55;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 10, 7),
      new THREE.MeshBasicMaterial({ color: index % 3 === 0 ? 0x8dc7bc : palette.trim }),
    );
    bulb.position.copy(point.position);
    bulb.position.y += 3.34;
    lights.add(post, bulb);
  }
  scene.add(lights);

  return track;
}

export function updateItemBoxes(boxes, elapsed) {
  for (const box of boxes) {
    if (!box.active) {
      box.node.visible = false;
      continue;
    }
    box.node.visible = true;
    box.node.rotation.y = box.spin + elapsed * 0.83;
    box.node.rotation.z = Math.sin(elapsed * 2.1 + box.spin) * 0.09;
    box.node.position.y = box.originalY + Math.sin(elapsed * 2.7 + box.spin) * 0.24;
  }
}

export function respawnItemBox(box, position = box.position) {
  box.active = true;
  box.node.visible = true;
  box.position = position;
}

export function chooseItem(standing, random) {
  const weights = standing > 4 ? [0.15, 0.19, 0.23, 0.12, 0.21, 0.10] : [0.36, 0.18, 0.07, 0.18, 0.08, 0.13];
  let draw = random();
  for (let index = 0; index < weights.length; index += 1) {
    draw -= weights[index];
    if (draw <= 0) return ITEMS[index];
  }
  return ITEMS[0];
}

export function getShortcutAt(distance, length) {
  const progress = wrapDistance(distance, length) / length;
  return SHORTCUTS.find((shortcut) => {
    const delta = Math.abs(progress - shortcut.at);
    return Math.min(delta, 1 - delta) < 0.045;
  }) ?? null;
}
