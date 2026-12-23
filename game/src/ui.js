import { CIRCUITS, LAPS_TO_WIN, SHORTCUTS } from './config.js';
import { getStandings } from './race.js';

const MODES = ['menu', 'countdown', 'race', 'paused', 'results'];
const CALLOUTS = {
  pickup: (event) => `${event.item.name} ACQUIRED`,
  boost: (event) => event.tier ? ['COIL CHARGED', 'BRASS BOOST', 'PERFECT DRIFT'][event.tier - 1] : 'BOOST ENGAGED',
  shortcut: (event) => `${event.shortcut.name} · SHORTCUT`,
  lap: (event) => `LAP ${String(event.lap).padStart(2, '0')} · KEEP THE LINE`,
  hit: () => 'MIND THE RIVALS',
  finish: () => 'THE BELL IS YOURS',
};

function byId(id) {
  return document.getElementById(id);
}

function ordinal(value) {
  const lastTwo = value % 100;
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[value % 10] ?? 'th');
  return `${String(value).padStart(2, '0')}${suffix}`;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '00:00.000';
  const minutes = Math.floor(seconds / 60);
  const wholeSeconds = Math.floor(seconds % 60);
  const milliseconds = Math.floor((seconds % 1) * 1000);
  return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}.${String(milliseconds).padStart(3, '0')}`;
}

function mapPoint(x, z, bounds, width, height, padding) {
  const scale = Math.min(
    (width - padding * 2) / (bounds.maxX - bounds.minX),
    (height - padding * 2) / (bounds.maxZ - bounds.minZ),
  );
  return {
    x: padding + (x - bounds.minX) * scale + (width - padding * 2 - (bounds.maxX - bounds.minX) * scale) / 2,
    y: height - padding - (z - bounds.minZ) * scale - (height - padding * 2 - (bounds.maxZ - bounds.minZ) * scale) / 2,
  };
}

function circuitBounds(track) {
  const points = track.circuit.points;
  return points.reduce((bounds, [x, z]) => ({
    minX: Math.min(bounds.minX, x),
    maxX: Math.max(bounds.maxX, x),
    minZ: Math.min(bounds.minZ, z),
    maxZ: Math.max(bounds.maxZ, z),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
}

function drawMap(canvas, race) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  const bounds = circuitBounds(race.track);
  const padding = 42;

  context.clearRect(0, 0, width, height);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.beginPath();

  for (let index = 0; index <= 160; index += 1) {
    const sample = race.track.frameAt(race.track.length * index / 160);
    const point = mapPoint(sample.centre.x, sample.centre.z, bounds, width, height, padding);
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  }

  context.closePath();
  context.strokeStyle = 'rgba(247, 236, 209, .22)';
  context.lineWidth = 28;
  context.stroke();
  context.strokeStyle = 'rgba(239, 191, 105, .88)';
  context.lineWidth = 5;
  context.setLineDash([9, 10]);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = '#e9c579';
  for (const shortcut of SHORTCUTS) {
    const sample = race.track.frameAt(race.track.length * shortcut.at);
    const point = mapPoint(sample.centre.x, sample.centre.z, bounds, width, height, padding);
    context.beginPath();
    context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    context.fill();
  }

  for (const driver of race.racers) {
    const sample = race.track.frameAt(driver.distance);
    const point = mapPoint(sample.centre.x, sample.centre.z, bounds, width, height, padding);
    context.beginPath();
    context.arc(point.x, point.y, driver.isPlayer ? 6 : 3.7, 0, Math.PI * 2);
    context.fillStyle = `#${driver.definition.color.toString(16).padStart(6, '0')}`;
    context.fill();
    if (driver.isPlayer) {
      context.strokeStyle = '#fff5dc';
      context.lineWidth = 2;
      context.stroke();
    }
  }
}

function resultMarkup(race) {
  return getStandings(race).map(({ racer, position }) => {
    const time = racer.finished
      ? racer.finishTime
      : Math.max(0, (race.player.distance - racer.distance) / Math.max(racer.speed, 1));
    const result = racer.finished ? formatTime(time) : `+${formatTime(time)}`;
    const playerClass = racer.isPlayer ? ' class="is-player"' : '';
    return `<li${playerClass}><span class="result-place">${String(position).padStart(2, '0')}</span><span class="result-driver"><b>${racer.definition.name}</b><small>${racer.definition.pilot}</small></span><span class="result-clock">${result}</span></li>`;
  }).join('');
}

export function createUI(shell, handlers) {
  const elements = {
    menuTrackName: byId('menu-track-name'),
    menuTrackSubtitle: byId('menu-track-subtitle'),
    circuitCounter: byId('circuit-counter'),
    circuitDots: [...document.querySelectorAll('.circuit-dot')],
    map: byId('track-map'),
    lap: byId('lap-value'),
    position: byId('position-ordinal'),
    clock: byId('race-time'),
    mapName: byId('map-circuit-name'),
    mapWeather: byId('map-weather'),
    speed: byId('speed-value'),
    speedFill: byId('speed-fill'),
    boost: byId('boost-label'),
    driftTier: byId('drift-tier'),
    driftFill: byId('drift-fill'),
    energy: document.querySelector('.drift-energy-icon'),
    itemIcon: byId('item-icon'),
    itemName: byId('item-name'),
    itemHelp: byId('item-help'),
    countdown: byId('countdown-value'),
    callout: byId('race-callout'),
    calloutText: byId('callout-text'),
    resultTitle: byId('result-title'),
    resultSubtitle: byId('result-subtitle'),
    resultTime: byId('result-time'),
    resultsList: byId('results-list'),
    resultsEyebrow: byId('results-eyebrow'),
  };

  let currentMode = 'menu';
  let calloutUntil = 0;
  let mapTimer = 0;
  let lastResultRace = null;

  function setMode(mode) {
    if (!MODES.includes(mode)) return;
    currentMode = mode;
    for (const current of MODES) shell.classList.toggle(`shell--${current}`, current === mode);
  }

  function showCallout(message, elapsed, duration = 1.65) {
    elements.calloutText.textContent = message;
    elements.callout.classList.add('is-visible');
    calloutUntil = elapsed + duration;
  }

  function updateCircuit(index) {
    const circuit = CIRCUITS[index];
    elements.menuTrackName.textContent = circuit.name;
    elements.menuTrackSubtitle.textContent = circuit.subtitle;
    elements.circuitCounter.innerHTML = `${String(index + 1).padStart(2, '0')} <i>/</i> ${String(CIRCUITS.length).padStart(2, '0')}`;
    elements.mapName.textContent = circuit.name;
    elements.mapWeather.textContent = ['GOLDEN HOUR', 'GLASSLIGHT', 'MOONRISE'][index];
    byId('bottom-track').textContent = `${String(index + 1).padStart(2, '0')} · ${circuit.name}`;
    elements.circuitDots.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === index));
  }

  function update(race, delta) {
    if (!race) return;
    const mode = race.screen === 'title' ? 'menu' : race.screen;
    if (mode !== currentMode) setMode(mode);

    const circuit = CIRCUITS[race.circuitIndex];
    updateCircuit(race.circuitIndex);
    elements.lap.textContent = String(Math.min(LAPS_TO_WIN, Math.max(1, Math.floor(Math.max(0, race.player.distance) / race.track.length) + 1))).padStart(2, '0');
    elements.position.textContent = ordinal(race.place);
    elements.clock.textContent = formatTime(race.raceTime);
    elements.speed.textContent = String(Math.round(race.player.speed * 3.6)).padStart(3, '0');
    elements.speedFill.style.width = `${Math.min(100, race.player.speed / 47.5 * 100)}%`;
    elements.boost.textContent = race.player.boostRemaining > 0 ? 'BOOST LIVE' : race.energy >= 38 ? 'CUT READY' : 'TURBO READY';
    elements.boost.classList.toggle('is-ready', race.energy >= 38);
    elements.driftFill.style.width = `${Math.min(100, race.player.driftCharge / 2.1 * 100)}%`;
    elements.driftTier.textContent = ['COAST', 'WARM', 'HOT', 'PERFECT'][race.player.driftTier] ?? 'COAST';
    elements.energy.textContent = `${Math.floor(race.energy)}%`;
    elements.energy.title = 'Shortcut energy';

    if (race.inventory) {
      elements.itemIcon.textContent = race.inventory.icon;
      elements.itemName.textContent = race.inventory.name;
      elements.itemHelp.textContent = `${race.inventory.rarity.toUpperCase()} · PRESS SPACE`;
      elements.itemIcon.style.color = race.inventory.color;
    } else {
      elements.itemIcon.textContent = '·';
      elements.itemName.textContent = 'NO ITEM';
      elements.itemHelp.textContent = 'FIND AN ENAMEL CRATE';
      elements.itemIcon.style.color = '';
    }

    if (race.screen === 'countdown') {
      elements.countdown.textContent = Math.max(1, Math.ceil(race.countdown));
    }

    if (race.screen === 'results' && lastResultRace !== race) {
      const place = race.place;
      elements.resultsEyebrow.lastChild.textContent = ` ${circuit.name} GRAND PRIX · FINISH`;
      elements.resultTitle.innerHTML = place === 1 ? 'HANDS<br>OF A <em>RACER.</em>' : 'THE BELL<br>STILL <em>RINGS.</em>';
      elements.resultSubtitle.textContent = place === 1
        ? 'A beautiful three laps. The harbour remembers.'
        : `You brought the harbour home in ${ordinal(place)} place.`;
      elements.resultTime.textContent = formatTime(race.player.finishTime);
      elements.resultsList.innerHTML = resultMarkup(race);
      lastResultRace = race;
    }

    mapTimer += delta;
    if (mapTimer > 0.075) {
      drawMap(elements.map, race);
      mapTimer = 0;
    }

    if (race.elapsed > calloutUntil) elements.callout.classList.remove('is-visible');
  }

  function processEvent(event, race) {
    const text = CALLOUTS[event.name]?.(event);
    if (text) showCallout(text, race.elapsed, event.name === 'finish' ? 5 : 1.8);
  }

  byId('start-race').addEventListener('click', handlers.start);
  byId('previous-track').addEventListener('click', () => handlers.selectCircuit(-1));
  byId('next-track').addEventListener('click', () => handlers.selectCircuit(1));
  elements.circuitDots.forEach((dot, index) => dot.addEventListener('click', () => handlers.chooseCircuit(index)));
  byId('resume-race').addEventListener('click', handlers.resume);
  byId('again-race').addEventListener('click', handlers.restart);
  byId('results-menu').addEventListener('click', handlers.returnToMenu);
  byId('music-toggle').addEventListener('click', handlers.toggleMusic);
  document.querySelectorAll('[data-control]').forEach((button) => {
    const action = button.dataset.control;
    const release = () => handlers.hold(action, false);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (action === 'item' || action === 'shortcut') handlers.trigger(action);
      else handlers.hold(action, true);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });
  document.querySelectorAll('[data-trigger]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      handlers.trigger(button.dataset.trigger);
    });
  });
  document.querySelector('.wordmark').addEventListener('click', (event) => {
    event.preventDefault();
    handlers.returnToMenu();
  });

  return {
    update,
    updateCircuit,
    processEvent,
    showCallout,
    setMode,
  };
}
