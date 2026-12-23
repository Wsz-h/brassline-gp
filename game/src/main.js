import { CIRCUITS, ITEMS } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createGameScene } from './scene.js';
import { stepRace } from './race.js';
import { createUI } from './ui.js';

const shell = document.getElementById('race-shell');
const canvas = document.getElementById('race-canvas');
const audio = createAudio();
const scene = createGameScene(canvas);
let race = scene.race;
let previousFrame = performance.now();
let eventCursor = 0;
let resumeMode = 'race';
let musicEnabled = true;
const screenshotMode = new URLSearchParams(window.location.search).get('shot');
const freezeShowcase = screenshotMode === 'drive' || screenshotMode === 'finish';

const ui = createUI(shell, {
  start: startRace,
  selectCircuit: (step) => selectCircuit((scene.circuit + step + CIRCUITS.length) % CIRCUITS.length),
  chooseCircuit: selectCircuit,
  resume: resumeRace,
  restart: restartRace,
  returnToMenu,
  toggleMusic,
  hold: (action, active) => input.setControl(action, active),
  trigger: (action) => input.trigger(action),
});

const input = createInput((action) => {
  if (action === 'enter' && race.screen === 'title') startRace();
  else if (action === 'pause') togglePause();
  else if (action === 'music') toggleMusic();
  else if (action === 'view') scene.setView();
});

function beginPointerSteering(event) {
  if (!event.isPrimary || event.button !== 0) return;
  input.setPointerSteering(true, event.clientX);
  canvas.setPointerCapture(event.pointerId);
}

function endPointerSteering() {
  input.setPointerSteering(false);
}

canvas.addEventListener('pointerdown', beginPointerSteering);
window.addEventListener('pointerup', endPointerSteering);
window.addEventListener('pointercancel', endPointerSteering);

if (screenshotMode === 'drive') {
  race.screen = 'race';
  race.elapsed = 18.42;
  race.raceTime = 18.42;
  race.place = 3;
  race.energy = 71;
  race.player.distance = race.track.length * 1.28;
  race.player.lap = 2;
  race.player.speed = 41.7;
  race.player.lane = 1.7;
  race.player.steering = -0.82;
  race.player.drifting = true;
  race.player.driftCharge = 1.14;
  race.player.driftTier = 2;
  race.player.boostRemaining = 0.84;
  race.player.boostStrength = 1.24;
  race.inventory = ITEMS[1];
  race.racers[1].distance = race.player.distance + 16;
  race.racers[2].distance = race.player.distance + 8;
  race.racers[3].distance = race.player.distance - 9;
  race.racers[4].distance = race.player.distance - 22;
  race.racers[5].distance = race.player.distance - 35;
  race.racers[6].distance = race.player.distance - 48;
  race.racers[7].distance = race.player.distance - 62;
  race.events.push({ name: 'boost', tier: 2, time: race.elapsed });
  ui.showCallout('BRASS BOOST', race.elapsed);
} else if (screenshotMode === 'finish') {
  race.screen = 'results';
  race.elapsed = 42.318;
  race.raceTime = 42.318;
  race.place = 1;
  race.player.distance = race.track.length * 3;
  race.player.speed = 0;
  race.player.finished = true;
  race.player.finishTime = race.raceTime;
  race.racers.slice(1).forEach((driver, index) => {
    driver.finished = true;
    driver.finishTime = race.raceTime + 0.52 + index * 0.47;
    driver.distance = race.track.length * 3;
  });
  race.finishOrder = race.racers.map((driver) => driver.index);
}

if (freezeShowcase) eventCursor = race.events.length;

function startRace() {
  if (race.screen === 'title' || race.screen === 'results') {
    if (race.screen === 'results') race = scene.resetRace();
    race.start();
    eventCursor = 0;
    audio.resume();
    audio.play('start');
  }
}

function selectCircuit(index) {
  race = scene.setCircuit(index);
  eventCursor = 0;
  ui.updateCircuit(index);
  ui.setMode('menu');
}

function restartRace() {
  race = scene.resetRace();
  eventCursor = 0;
  startRace();
}

function returnToMenu() {
  if (race.screen !== 'title') {
    race = scene.resetRace();
    eventCursor = 0;
  }
  ui.setMode('menu');
}

function togglePause() {
  if (race.screen === 'paused') {
    resumeRace();
  } else if (race.screen === 'race' || race.screen === 'countdown') {
    resumeMode = race.screen;
    race.screen = 'paused';
    ui.setMode('paused');
  }
}

function resumeRace() {
  if (race.screen !== 'paused') return;
  race.screen = resumeMode;
  ui.setMode(resumeMode);
  audio.resume();
}

function toggleMusic() {
  musicEnabled = !musicEnabled;
  audio.setMusic(musicEnabled);
  const button = document.getElementById('music-toggle');
  button.classList.toggle('is-muted', !musicEnabled);
  button.setAttribute('aria-label', musicEnabled ? 'Turn music off' : 'Turn music on');
  document.getElementById('sound-state').textContent = musicEnabled ? 'SOUND ON' : 'SOUND OFF';
}

function updateEvents() {
  while (eventCursor < race.events.length) {
    const event = race.events[eventCursor];
    eventCursor += 1;
    ui.processEvent(event, race);
    if (event.name === 'start' || event.name === 'go' || event.name === 'lap' || event.name === 'pickup' || event.name === 'boost' || event.name === 'hit' || event.name === 'finish') {
      audio.play(event.name === 'go' ? 'start' : event.name);
    }
  }
}

function animate(now) {
  const delta = Math.min(0.05, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;

  if (!freezeShowcase && (race.screen === 'race' || race.screen === 'countdown')) {
    stepRace(race, input.sample(), delta);
  } else {
    input.sample();
  }

  updateEvents();
  ui.update(race, delta);
  audio.update({
    speed: race.player.speed,
    drifting: race.player.drifting,
    boosting: race.player.boostRemaining > 0,
  });
  scene.tick(delta, race.screen === 'race' || race.screen === 'countdown' || race.screen === 'paused' || race.screen === 'results');
  requestAnimationFrame(animate);
}

window.addEventListener('resize', scene.resize, { passive: true });
window.addEventListener('pagehide', () => {
  input.dispose();
  canvas.removeEventListener('pointerdown', beginPointerSteering);
  window.removeEventListener('pointerup', endPointerSteering);
  window.removeEventListener('pointercancel', endPointerSteering);
  scene.dispose();
}, { once: true });

document.getElementById('music-toggle').classList.toggle('is-muted', !musicEnabled);
ui.update(race, 0);
requestAnimationFrame(animate);
