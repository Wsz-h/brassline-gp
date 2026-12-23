import { ITEMS, LAPS_TO_WIN, RACERS, clamp, distanceAlongTrack, randomAt } from './config.js';
import { chooseItem, getShortcutAt } from './track.js';

const MAXIMUM_SPEED = 47.5;
const ACCELERATION = 35;
const GRIP = 8.8;
const BRAKING_POWER = 54;
const DRIFT_POWER = 0.72;
const HIT_RECOVERY = 0.85;

function laneForGrid(index) {
  return index % 2 === 0 ? 2.8 : -2.8;
}

function createDrivers(track, seed) {
  return RACERS.map((definition, index) => ({
    definition,
    index,
    isPlayer: index === 0,
    distance: -Math.floor(index / 2) * 5.2,
    lane: laneForGrid(index),
    laneVelocity: 0,
    speed: 0,
    steering: 0,
    drifting: false,
    driftCharge: 0,
    boostRemaining: 0,
    slowRemaining: 0,
    hitRemaining: 0,
    driftTier: 0,
    sparks: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    shortcutCooldown: 0,
    itemCooldown: 0,
    lastLap: 0,
    lapStartTime: 0,
    laneTarget: laneForGrid(index),
    phase: index * 1.83,
    aiDrift: 0,
    aiItem: 0,
    random: randomAt(seed + index * 731),
  }));
}

function standingsFor(racers, trackLength) {
  return [...racers].sort((first, second) => {
    if (first.finished && second.finished) return first.finishTime - second.finishTime;
    if (first.finished) return -1;
    if (second.finished) return 1;
    return second.distance - first.distance;
  }).map((racer, index) => ({ racer, position: index + 1, gap: 0 }));
}

function updateAiDriver(racer, standings, track, time, dt) {
  const targetPosition = standings.findIndex((entry) => entry.racer === racer) + 1;
  const player = standings.find((entry) => entry.racer.isPlayer)?.racer;
  const frame = track.frameAt(racer.distance);
  const nextFrame = track.frameAt(racer.distance + 4.6);
  const turn = frame.tangent.x * nextFrame.tangent.z - frame.tangent.z * nextFrame.tangent.x;
  const control = racer.random();

  racer.laneTarget = Math.sin(time * 0.22 + racer.phase) * 2.7;
  racer.steering = clamp((racer.laneTarget - racer.lane) * 0.38, -0.8, 0.8);
  racer.drifting = Math.abs(turn) > 0.07 && Math.abs(racer.steering) > 0.23 && control > 0.46;

  const catchup = targetPosition >= 6 ? 1.08 : targetPosition >= 4 ? 1.035 : 1;
  const pressure = player && player.distance - racer.distance > 45 && !player.finished ? 1.055 : 1;
  const handling = turn < -0.07 && racer.definition.style === 'grip' ? 1.08 : 1;
  const baseSpeed = (33.8 + racer.definition.rating * 5.7 + Math.sin(time * 0.56 + racer.phase) * 1.35) * catchup * pressure * handling;
  const boost = racer.boostRemaining > 0 ? 9.2 : 0;
  const slowed = racer.slowRemaining > 0 ? 0.54 : 1;
  racer.speed = racer.speed + (baseSpeed + boost - racer.speed) * Math.min(1, dt * 3.8);
  racer.speed *= slowed;

  const correction = (racer.laneTarget - racer.lane) * (racer.drifting ? 3.1 : 7.6);
  racer.laneVelocity += (correction - racer.laneVelocity * 2.35) * dt;
  racer.lane = clamp(racer.lane + racer.laneVelocity * dt, -5.9, 5.9);
  racer.distance += racer.speed * dt;
  racer.boostRemaining = Math.max(0, racer.boostRemaining - dt);
  racer.slowRemaining = Math.max(0, racer.slowRemaining - dt);
  racer.itemCooldown = Math.max(0, racer.itemCooldown - dt);
  racer.shortcutCooldown = Math.max(0, racer.shortcutCooldown - dt);

  if (racer.aiItem <= 0 && targetPosition >= 5 && racer.random() < dt * 0.09 && racer.itemCooldown <= 0) {
    racer.aiItem = racer.random() > 0.56 ? 0.5 : 0.25;
    racer.itemCooldown = 1.1;
    return { name: racer.random() > 0.5 ? 'boost' : 'tidal', racer };
  }

  racer.aiItem = Math.max(0, racer.aiItem - dt);
  racer.lap = Math.min(LAPS_TO_WIN, Math.floor(Math.max(0, racer.distance) / track.length) + 1);
  return null;
}

function nearestBox(racer, boxes, trackLength) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const box of boxes) {
    if (!box.active) continue;
    const difference = distanceAlongTrack(racer.distance % trackLength, box.distance, trackLength);
    if (difference < nearestDistance && difference < 3.4 && Math.abs(racer.lane - box.lane) < 2.9) {
      nearest = box;
      nearestDistance = difference;
    }
  }
  return nearest;
}

function triggerBoost(racer, duration, strength = 1) {
  racer.boostRemaining = Math.max(racer.boostRemaining, duration);
  racer.boostStrength = strength;
}

function findRivalBehind(racer, racers, trackLength) {
  return racers
    .filter((candidate) => candidate !== racer && !candidate.finished && candidate.distance < racer.distance)
    .sort((first, second) => second.distance - first.distance)[0] ?? null;
}

export function createRace(circuitIndex, options = {}) {
  const track = options.track;
  if (!track) throw new Error('A built track is required to start a race');
  const racers = createDrivers(track, options.seed ?? 8202 + circuitIndex * 83);
  const events = [];

  return {
    circuitIndex,
    track,
    racers,
    events,
    screen: options.practice ? 'race' : 'title',
    countdown: options.practice ? 0 : 3,
    elapsed: 0,
    raceTime: 0,
    player: racers[0],
    boxes: track.boxes ?? [],
    shortcutEffects: [],
    inventory: null,
    energy: 0,
    bestLap: Infinity,
    lastItemUsed: null,
    place: 8,
    shortcutText: '',
    shake: 0,
    finishOrder: [],
    paused: false,
    unlockedCup: 0,
    useItem(random = Math.random) {
      return usePlayerItem(this, random);
    },
    start() {
      this.screen = 'countdown';
      this.countdown = 3.15;
      this.raceTime = 0;
      this.paused = false;
      events.push({ name: 'start', racer: this.player, time: this.elapsed });
    },
    reset(nextCircuit = circuitIndex) {
      const freshTrack = options.trackBuilder?.(nextCircuit) ?? track;
      const fresh = createRace(nextCircuit, { track: freshTrack });
      Object.assign(this, fresh);
    },
  };
}

function usePlayerItem(race, random = Math.random) {
  const player = race.player;
  const item = race.inventory;
  if (!item || race.screen !== 'race') return false;
  const standings = standingsFor(race.racers, race.track.length);
  const currentRank = standings.findIndex((entry) => entry.racer === player) + 1;
  const rival = findRivalBehind(player, race.racers, race.track.length);
  let sound = 'boost';

  if (item.id === 'spring') {
    triggerBoost(player, 1.7, 1.15);
    race.energy = clamp(race.energy + 11, 0, 100);
  } else if (item.id === 'tidal') {
    triggerBoost(player, 2.2, 1.3);
    if (rival && player.distance - rival.distance < 20) racerSpeedBurst(rival, 0.7);
    race.energy = clamp(race.energy + 22, 0, 100);
  } else if (item.id === 'clock') {
    for (const opponent of race.racers) {
      if (opponent !== player && opponent.distance > player.distance) opponent.slowRemaining = Math.max(opponent.slowRemaining, 1.8);
    }
    triggerBoost(player, 0.8, 0.88);
    sound = 'hit';
  } else if (item.id === 'steam') {
    triggerBoost(player, 1.2, 1.02);
    race.shake = Math.max(race.shake, 0.21);
    race.events.push({ name: 'steam', racer: player, time: race.elapsed });
  } else if (item.id === 'wing') {
    const shortcut = getShortcutAt(player.distance, race.track.length);
    const remaining = shortcut ? race.track.length * 0.08 : 0;
    player.distance += 14 + remaining;
    triggerBoost(player, 1.45, 1.12);
    race.shake = Math.max(race.shake, 0.15);
  } else if (item.id === 'mine') {
    if (rival) {
      rival.slowRemaining = Math.max(rival.slowRemaining, 1.35);
      rival.hitRemaining = Math.max(rival.hitRemaining, 0.32);
    }
    sound = 'hit';
  }

  race.inventory = null;
  race.lastItemUsed = { name: item.name, time: race.elapsed, position: currentRank };
  race.events.push({ name: sound, racer: player, item, time: race.elapsed });
  return true;
}

function racerSpeedBurst(racer, duration) {
  racer.boostRemaining = Math.max(racer.boostRemaining, duration);
  racer.boostStrength = Math.max(racer.boostStrength ?? 1, 1.25);
}

function updateDrift(race, player, controls, dt) {
  const steering = controls.steering;
  const drifting = controls.drifting && Math.abs(steering) > 0;
  player.steering = steering;
  player.drifting = drifting;

  if (drifting) {
    player.driftCharge = Math.min(2.1, player.driftCharge + dt * (0.78 + player.speed / 115));
    race.energy = clamp(race.energy + dt * (20 + player.speed * 0.44), 0, 100);
    player.driftTier = player.driftCharge > 1.52 ? 3 : player.driftCharge > 0.88 ? 2 : player.driftCharge > 0.34 ? 1 : 0;
    if (player.driftTier) player.sparks = player.driftTier;
  } else if (player.driftCharge > 0.34) {
    const tier = player.driftCharge > 1.52 ? 3 : player.driftCharge > 0.88 ? 2 : 1;
    const boost = 0.48 + tier * 0.46;
    triggerBoost(player, boost, 0.83 + tier * 0.22);
    race.events.push({ name: 'boost', racer: player, tier, time: race.elapsed });
    player.driftCharge = 0;
    player.driftTier = 0;
    player.sparks = tier;
  } else {
    player.driftCharge = Math.max(0, player.driftCharge - dt * 2.3);
    player.sparks = 0;
  }

  const targetVelocity = steering * (drifting ? DRIFT_POWER * 13 : 16);
  player.laneVelocity += (targetVelocity - player.laneVelocity * (drifting ? 0.28 : 1.15)) * dt;
  player.lane += player.laneVelocity * dt;
  if (Math.abs(player.lane) > 5.6) {
    player.lane = clamp(player.lane, -5.6, 5.6);
    player.speed = Math.max(12, player.speed - dt * 8.3);
  }
}

function detectKartContact(race, dt) {
  const player = race.player;
  if (player.hitRemaining > 0) return;

  for (let index = 1; index < race.racers.length; index += 1) {
    const rival = race.racers[index];
    const along = distanceAlongTrack(player.distance % race.track.length, rival.distance % race.track.length, race.track.length);
    const across = Math.abs(player.lane - rival.lane);
    if (along < 1.65 && across < 1.6 && player.speed > 7) {
      const direction = player.lane < rival.lane ? -1 : 1;
      player.lane = clamp(player.lane - direction * 0.72, -5.6, 5.6);
      player.speed = Math.max(8, player.speed * 0.64);
      player.hitRemaining = HIT_RECOVERY;
      player.laneVelocity -= direction * 3.7;
      race.shake = 0.31;
      race.events.push({ name: 'hit', racer: player, rival, time: race.elapsed });
      break;
    }
  }
}

function useShortcut(race, player) {
  const active = getShortcutAt(player.distance, race.track.length);
  if (!active || race.energy < 38 || player.shortcutCooldown > 0) return false;
  if (Math.abs(player.lane - active.side * 3.1) > 2.8) return false;

  player.distance += race.track.length * 0.1;
  player.speed = Math.max(player.speed, 37);
  triggerBoost(player, 1.3, 1.22);
  race.energy -= 38;
  player.shortcutCooldown = race.track.length / 47;
  race.shake = Math.max(race.shake, 0.24);
  race.events.push({ name: 'shortcut', racer: player, shortcut: active, time: race.elapsed });
  return true;
}

function setFinished(race, racer) {
  if (racer.finished || racer.distance < race.track.length * LAPS_TO_WIN) return;
  racer.finished = true;
  racer.finishTime = race.raceTime;
  racer.speed = Math.min(racer.speed, 25);
  race.finishOrder.push(racer.index);
  race.events.push({ name: 'finish', racer, time: race.elapsed });
}

export function stepRace(race, controls, elapsed) {
  const dt = Math.min(0.05, Math.max(0, elapsed));
  race.elapsed += dt;
  race.shake = Math.max(0, race.shake - dt * 1.35);
  if (race.screen === 'paused' || race.screen === 'title' || race.screen === 'results' || race.screen === 'garage') return;

  if (race.screen === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.countdown = 0;
      race.screen = 'race';
      race.raceTime = 0;
      race.events.push({ name: 'go', racer: race.player, time: race.elapsed });
    }
    return;
  }

  if (race.screen !== 'race') return;
  race.raceTime += dt;
  const player = race.player;
  player.hitRemaining = Math.max(0, player.hitRemaining - dt);
  player.shortcutCooldown = Math.max(0, player.shortcutCooldown - dt);
  player.boostRemaining = Math.max(0, player.boostRemaining - dt);
  player.slowRemaining = Math.max(0, player.slowRemaining - dt);

  updateDrift(race, player, controls, dt);
  if (controls.shortcut) useShortcut(race, player);

  const boostMultiplier = player.boostRemaining > 0 ? player.boostStrength ?? 1.1 : 1;
  const throttle = controls.accelerating ? ACCELERATION : 8.1;
  const brake = controls.braking ? BRAKING_POWER : 0;
  const target = controls.braking ? 0 : MAXIMUM_SPEED * boostMultiplier;
  player.speed = Math.min(target, player.speed + throttle * dt);
  player.speed = Math.max(0, player.speed - (brake + (controls.accelerating ? 0 : 0.75)) * dt);

  if (player.drifting && player.speed > 10) player.speed -= dt * 3.6;
  if (player.slowRemaining > 0) player.speed = Math.max(4, player.speed * (1 - dt * 0.8));
  player.distance += player.speed * dt;

  const previousLap = player.lap;
  player.lap = Math.min(LAPS_TO_WIN, Math.floor(player.distance / race.track.length) + 1);
  if (player.lap > previousLap) {
    race.events.push({ name: 'lap', racer: player, lap: player.lap, time: race.elapsed });
    player.lastLap = race.raceTime - player.lapStartTime;
    player.lapStartTime = race.raceTime;
    if (player.lap === LAPS_TO_WIN) race.bestLap = Math.min(race.bestLap, player.lastLap);
    race.energy = clamp(race.energy + 12, 0, 100);
  }

  if (controls.usingItem) race.useItem(() => player.random());
  if (!race.inventory && race.boxes) {
    const box = nearestBox(player, race.boxes, race.track.length);
    if (box) {
      box.active = false;
      box.respawnAt = race.elapsed + 4.8;
      box.node.visible = false;
      const currentRank = standingsFor(race.racers, race.track.length).findIndex((entry) => entry.racer === player) + 1;
      race.inventory = chooseItem(currentRank, () => player.random());
      race.events.push({ name: 'pickup', racer: player, item: race.inventory, time: race.elapsed });
    }
  }

  const standings = standingsFor(race.racers, race.track.length);
  race.place = standings.findIndex((entry) => entry.racer === player) + 1;
  for (let index = 1; index < race.racers.length; index += 1) {
    const event = updateAiDriver(race.racers[index], standings, race.track, race.elapsed, dt);
    if (event) race.events.push({ ...event, time: race.elapsed });
    setFinished(race, race.racers[index]);
  }

  for (const box of race.boxes) {
    if (!box.active && box.respawnAt <= race.elapsed) box.active = true;
  }

  detectKartContact(race, dt);
  setFinished(race, player);

  if (player.finished) {
    race.screen = 'results';
    race.place = standingsFor(race.racers, race.track.length).findIndex((entry) => entry.racer === player) + 1;
    race.events.push({ name: 'podium', racer: player, position: race.place, time: race.elapsed });
  }
}

export function getStandings(race) {
  return standingsFor(race.racers, race.track.length);
}

export function getCurrentLap(race) {
  return Math.min(LAPS_TO_WIN, Math.floor(Math.max(0, race.player.distance) / race.track.length) + 1);
}

export function getTrackPreview(race) {
  const shortcut = race.track.shortcutAhead(race.player.distance);
  return {
    shortcut,
    lap: getCurrentLap(race),
    progress: (race.player.distance % race.track.length) / race.track.length,
    player: race.player,
  };
}
