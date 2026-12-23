const CONTROL_KEYS = new Map([
  ['ArrowUp', 'accelerate'], ['KeyW', 'accelerate'],
  ['ArrowDown', 'brake'], ['KeyS', 'brake'],
  ['ArrowLeft', 'left'], ['KeyA', 'left'],
  ['ArrowRight', 'right'], ['KeyD', 'right'],
  ['Space', 'item'], ['ShiftLeft', 'drift'], ['ShiftRight', 'drift'],
  ['KeyE', 'shortcut'], ['Escape', 'pause'], ['Enter', 'start'],
  ['KeyM', 'music'], ['KeyV', 'view'],
]);

export function createInput(onAction = () => {}) {
  const keys = new Set();
  const justPressed = new Set();
  const pointer = { active: false, x: 0 };

  const handleKeyDown = (event) => {
    const action = CONTROL_KEYS.get(event.code);
    if (!action) return;
    event.preventDefault();
    if (!keys.has(action)) justPressed.add(action);
    keys.add(action);
    if (!event.repeat && (action === 'item' || action === 'pause' || action === 'enter' || action === 'shortcut' || action === 'music' || action === 'view')) {
      onAction(action);
    }
  };

  const handleKeyUp = (event) => {
    const action = CONTROL_KEYS.get(event.code);
    if (action) keys.delete(action);
  };

  const updatePointer = (event) => {
    pointer.x = event.clientX / Math.max(1, window.innerWidth);
  };

  window.addEventListener('keydown', handleKeyDown, { passive: false });
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('pointermove', updatePointer, { passive: true });

  function releaseAll() {
    keys.clear();
    pointer.active = false;
  }

  function sample() {
    const pointerSteering = pointer.active ? Math.max(-1, Math.min(1, (pointer.x - 0.5) * 2.6)) : 0;
    const keySteering = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const steering = Math.max(-1, Math.min(1, keySteering + pointerSteering));
    const controls = {
      accelerating: keys.has('accelerate'),
      braking: keys.has('brake'),
      steering,
      drifting: keys.has('drift') && steering !== 0,
      usingItem: justPressed.has('item'),
      shortcut: justPressed.has('shortcut'),
      pointer,
    };
    justPressed.clear();
    return controls;
  }

  return {
    sample,
    setPointerSteering(active, clientX) {
      if (Number.isFinite(clientX)) {
        pointer.x = clientX / Math.max(1, window.innerWidth);
      }
      pointer.active = active;
    },
    setControl(action, active) {
      if (active) {
        if (!keys.has(action)) justPressed.add(action);
        keys.add(action);
      } else {
        keys.delete(action);
      }
    },
    trigger(action) {
      justPressed.add(action);
      onAction(action);
    },
    dispose() {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('pointermove', updatePointer);
    },
  };
}
