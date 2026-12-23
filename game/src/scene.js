import * as THREE from '../vendor/three.module.min.js';
import { buildTrack, updateItemBoxes } from './track.js';
import { createKart } from './vehicle.js';
import { createRace } from './race.js';
import { clamp } from './config.js';

function addLighting(scene, circuitIndex) {
  const warm = circuitIndex === 2 ? 0xffd7b0 : 0xffd4a5;
  const ambient = new THREE.HemisphereLight(0xd8e5df, 0x605b4f, 2.7);
  scene.add(ambient);

  const sunlight = new THREE.DirectionalLight(warm, 3.5);
  sunlight.position.set(-58, 78, -35);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  sunlight.shadow.camera.near = 0.5;
  sunlight.shadow.camera.far = 220;
  sunlight.shadow.camera.left = -100;
  sunlight.shadow.camera.right = 100;
  sunlight.shadow.camera.top = 100;
  sunlight.shadow.camera.bottom = -100;
  sunlight.shadow.bias = -0.0005;
  scene.add(sunlight);

  const fill = new THREE.DirectionalLight(0x93c1b9, 0.75);
  fill.position.set(37, 18, 48);
  scene.add(fill);

  const clock = new THREE.PointLight(0xe7b766, 165, 64, 1.7);
  clock.position.set(0, 13, 0);
  scene.add(clock);
}

function makeOrbitCamera(camera, time, width, height) {
  const slowOrbit = time * 0.055;
  const distance = width / height > 1.85 ? 152 : 171;
  camera.position.set(Math.cos(slowOrbit) * distance * 0.34, 113, Math.sin(slowOrbit) * distance * 0.3 + distance * 0.87);
  camera.lookAt(0, 2.2, 0);
  camera.fov = width / height > 1.9 ? 47 : 51;
  camera.updateProjectionMatrix();
}

function positionKart(mesh, driver, track, kart, elapsed, isMenu) {
  const sample = track.sample(driver.distance, driver.lane);
  let airborne = 0;
  if (driver.airTimer > 0) airborne = Math.sin(Math.min(1, driver.airTimer / 0.8) * Math.PI) * 3.8;
  mesh.position.copy(sample.position);
  mesh.position.y += 0.58 + airborne + Math.abs(Math.sin(elapsed * 7 + driver.phase)) * Math.min(driver.speed * 0.0002, 0.022);

  const driftYaw = driver.drifting ? driver.steering * 0.19 : 0;
  const steeringYaw = driver.steering * Math.min(0.11, driver.speed * 0.0022);
  mesh.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z) + driftYaw + steeringYaw;
  kart.update({
    steering: driver.steering,
    drifting: driver.drifting,
    boosting: driver.boostRemaining > 0 && driver.speed > 24,
    speed: driver.speed,
  });

  if (isMenu) {
    mesh.position.y += Math.sin(elapsed * 1.6 + driver.phase) * 0.075;
    mesh.rotation.z = Math.sin(elapsed * 0.8 + driver.phase) * 0.018;
  }
}

export function createGameScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    logarithmicDepthBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 420);
  const target = new THREE.Vector3();
  const desiredCamera = new THREE.Vector3();
  let scene = null;
  let track = null;
  let race = null;
  let drivers = [];
  let kartModels = [];
  let currentCircuit = -1;
  let view = 'follow';
  let elapsed = 0;
  let pulseLight = null;
  let width = window.innerWidth;
  let height = window.innerHeight;

  function setCircuit(index) {
    if (index === currentCircuit) return race;
    currentCircuit = index;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xaec5bd);
    addLighting(scene, index);
    track = buildTrack(THREE, scene, index);
    pulseLight = new THREE.PointLight(track.palette.trim, 52, 22, 1.6);
    scene.add(pulseLight);

    race = createRace(index, { track, seed: 8202 + index * 83 });
    drivers = race.racers;
    kartModels = drivers.map((driver) => {
      const model = createKart(THREE, driver.definition, driver.isPlayer);
      model.root.scale.setScalar(driver.isPlayer ? 1.11 : 0.93);
      scene.add(model.root);
      return model;
    });
    return race;
  }

  function resetRace(seed) {
    race = createRace(currentCircuit, { track, seed });
    drivers = race.racers;
    race.racers.forEach((driver, index) => {
      driver.root = kartModels[index].root;
    });
    return race;
  }

  function setView(nextView) {
    if (nextView === 'follow' || nextView === 'overview') view = nextView;
    else view = view === 'follow' ? 'overview' : 'follow';
    return view;
  }

  function tick(delta, showRace) {
    elapsed += delta;
    if (!scene || !race) return;

    for (let index = 0; index < drivers.length; index += 1) {
      positionKart(kartModels[index].root, drivers[index], track, kartModels[index], elapsed, race.screen === 'title');
    }

    updateItemBoxes(track.boxes, elapsed);
    const player = race.player;
    const activeRace = race.screen === 'race' || race.screen === 'countdown' || race.screen === 'paused' || race.screen === 'results' || showRace;

    if (!activeRace || view === 'overview') {
      makeOrbitCamera(camera, elapsed, width, height);
      const focus = track.frameAt(track.length * 0.06);
      pulseLight.position.copy(focus.centre);
      pulseLight.position.y += 10 + Math.sin(elapsed * 2.4) * 2;
    } else {
      const sample = track.sample(player.distance, player.lane);
      const chaseDistance = race.screen === 'results' ? 12.8 : 10.3;
      const cameraHeight = race.screen === 'results' ? 7.8 : 5.85;
      const shake = race.shake;
      desiredCamera.copy(sample.position)
        .addScaledVector(sample.tangent, -chaseDistance)
        .addScaledVector(sample.side, player.steering * 0.55);
      desiredCamera.y += cameraHeight + shake * Math.sin(elapsed * 47);
      target.copy(sample.position)
        .addScaledVector(sample.tangent, race.screen === 'results' ? 5.5 : 7.8);
      target.y += 1.15 + shake * Math.cos(elapsed * 42);

      camera.position.lerp(desiredCamera, 1 - Math.exp(-delta * 5.6));
      camera.lookAt(target);
      camera.fov = clamp(52 + player.speed * 0.11 + (player.boostRemaining > 0 ? 3 : 0), 52, 66);
      camera.updateProjectionMatrix();

      pulseLight.position.copy(sample.position);
      pulseLight.position.y += 4.4;
      pulseLight.intensity = 34 + Math.min(84, player.speed * 1.35) + (player.drifting ? 24 : 0);
      pulseLight.distance = 25 + player.speed * 0.11;
    }

    renderer.render(scene, camera);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function dispose() {
    if (!scene) {
      renderer.dispose();
      return;
    }
    scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (value?.isTexture) value.dispose();
          }
          material.dispose();
        }
      }
    });
    renderer.dispose();
  }

  resize();
  setCircuit(0);

  return {
    renderer,
    camera,
    get race() { return race; },
    get track() { return track; },
    get circuit() { return currentCircuit; },
    setCircuit,
    resetRace,
    setView,
    getView: () => view,
    tick,
    resize,
    dispose,
  };
}
