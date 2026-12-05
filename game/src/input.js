// Keyboard and mouse: WASD or arrows to thrust, click to set a nav target,
// E to scan, F to dock, R to restart, P to pause, Enter to launch. The game
// never reads a key it did not ask for, and a held key repeats nothing.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: null },
    pressed: new Set(),
  };

  const code = (event) => event.code;

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clicked = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  });

  return input;
}

// True while the key is held this frame.
export function keyDown(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

// True once, on the frame the key went down; consumed by the caller.
export function keyPressed(input, ...codes) {
  for (const c of codes) {
    if (input.pressed.has(c)) {
      input.pressed.delete(c);
      return true;
    }
  }
  return false;
}

// True once, on the frame the canvas was clicked; consumed by the caller.
export function clickConsumed(input) {
  const click = input.mouse.clicked;
  input.mouse.clicked = null;
  return click;
}

export function endFrame(input) {
  input.pressed.clear();
}
