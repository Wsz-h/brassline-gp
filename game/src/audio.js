const SONG = [293.66, 349.23, 392, 440, 523.25, 440, 392, 349.23];
const SONG_BEAT = 60 / 112 / 2;

const NOTES = {
  start: [293.66, 392, 440, 587.33],
  pickup: [587.33, 739.99, 880],
  lap: [392, 493.88, 587.33],
  finish: [293.66, 369.99, 440, 587.33],
};

/** Build the engine, drifting and race sounds with the browser's built-in synthesizer. */
export function createAudio() {
  const BrowserAudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  let context;
  let engine;
  let engineSecond;
  let engineFilter;
  let engineGain;
  let skidFilter;
  let skidGain;
  let musicGain;
  let musicTimer;
  let musicEnabled = true;
  let step = 0;

  function ramp(parameter, value, seconds = 0.12) {
    if (!context) return;
    const now = context.currentTime;
    parameter.cancelScheduledValues(now);
    parameter.setTargetAtTime(value, now, seconds);
  }

  function tone(frequency, startTime, duration, wave, level, endFrequency = frequency) {
    if (!context) return;

    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(level, startTime + 0.018);
    volume.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.025);
    oscillator.onended = () => {
      oscillator.disconnect();
      volume.disconnect();
    };
  }

  function playPhrase(notes, spacing, wave = 'triangle') {
    if (!context) return;
    const firstNote = context.currentTime + 0.035;
    notes.forEach((frequency, index) => {
      tone(frequency, firstNote + spacing * index, 0.26, wave, 0.12);
    });
  }

  function playMusicBeat() {
    if (!context || !musicEnabled) return;
    const time = context.currentTime + 0.025;
    const note = SONG[step % SONG.length];
    tone(note, time, 0.23, 'sine', 0.028);
    if (step % 4 === 0) {
      const bass = [146.83, 196, 174.61, 130.81][Math.floor(step / 4) % 4];
      tone(bass, time, 0.4, 'triangle', 0.038);
    }
    step += 1;
  }

  function startMusicClock() {
    if (musicTimer !== undefined) return;
    musicTimer = globalThis.setInterval(playMusicBeat, SONG_BEAT * 1000);
  }

  function buildEngine() {
    if (!context || engine) return;

    engine = context.createOscillator();
    engineSecond = context.createOscillator();
    engineFilter = context.createBiquadFilter();
    engineGain = context.createGain();
    skidFilter = context.createBiquadFilter();
    skidGain = context.createGain();

    engine.type = 'sawtooth';
    engineSecond.type = 'triangle';
    engineSecond.detune.value = 7;
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineFilter.Q.value = 0.65;
    engineGain.gain.value = 0.0001;

    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1650;
    skidFilter.Q.value = 0.8;
    skidGain.gain.value = 0.0001;

    engine.connect(engineFilter);
    engineSecond.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(context.destination);
    skidFilter.connect(skidGain);
    skidGain.connect(context.destination);

    const grit = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = grit.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = 0.12 * Math.sin(index * 0.27) + 0.08 * Math.sin(index * 0.119);
    }
    const noise = context.createBufferSource();
    noise.buffer = grit;
    noise.loop = true;
    noise.connect(skidFilter);
    noise.start();
    engine.start();
    engineSecond.start();
  }

  async function resume() {
    if (typeof BrowserAudioContext !== 'function') return;

    try {
      context ??= new BrowserAudioContext();
      if (context.state === 'closed') return;
      buildEngine();
      if (context.state !== 'running') await context.resume();
      if (musicEnabled) startMusicClock();
    } catch {
      // Some browsers refuse audio until the player interacts with the page again.
    }
  }

  function update({ speed = 0, drifting = false, boosting = false } = {}) {
    if (!context || context.state === 'closed' || !engine) return;

    const engineSpeed = 68 + Math.max(0, speed) * 1.42;
    engine.frequency.setTargetAtTime(engineSpeed, context.currentTime, 0.08);
    engineSecond.frequency.setTargetAtTime(engineSpeed * 2.013, context.currentTime, 0.09);
    engineFilter.frequency.setTargetAtTime(boosting ? 1800 : 380 + speed * 4.6, context.currentTime, 0.12);
    ramp(engineGain.gain, Math.min(0.16, 0.028 + Math.max(0, speed) / 1800 + (boosting ? 0.045 : 0)));
    ramp(skidGain.gain, drifting ? 0.035 : 0.0001, 0.2);
  }

  function play(name) {
    if (!context || context.state === 'closed') return;

    try {
      if (context.state !== 'running') resume();
      if (name === 'boost') {
        tone(240, context.currentTime + 0.02, 0.4, 'sawtooth', 0.065, 820);
      } else if (name === 'hit') {
        tone(170, context.currentTime + 0.02, 0.34, 'sawtooth', 0.11, 52);
      } else {
        const notes = NOTES[name];
        if (notes) playPhrase(notes, 0.105, name === 'pickup' ? 'sine' : 'triangle');
      }
    } catch {
      // Ignore a race event if the browser has suspended audio between frames.
    }
  }

  function setMusic(enabled) {
    musicEnabled = Boolean(enabled);
    if (musicEnabled) {
      if (context) startMusicClock();
    } else if (musicTimer !== undefined) {
      globalThis.clearInterval(musicTimer);
      musicTimer = undefined;
    }
  }

  return { resume, update, play, setMusic };
}
