export const startup = [
  { id: "publisher", duration: 1850 },
  { id: "studio", duration: 1850 },
  { id: "technology", duration: 2400 },
  { id: "title", duration: 2100 },
];

export const loadDurations = { initialize: 6300, reinitialize: 30000, training: 7700 };

export const initializeSteps = [
  ["init.renderer", .10, 11],
  ["init.pipeline", .23, 27],
  ["init.shaders", .48, 58],
  ["init.manifests", .61, 68],
  ["init.audio", .71, 75],
  ["init.world", .90, 93],
  ["init.config", 1, 100],
];

export const reinitializeSteps = [
  ["render.release", .08, 8],
  ["init.pipeline", .23, 25],
  ["init.shaders", .62, 67],
  ["render.buffers", .78, 79],
  ["init.config", .93, 95],
  ["render.ready", 1, 100],
];

export function trainingSteps(allegiance) {
  return [
    [`training.${allegiance}Zone`, .27, 31],
    [`training.${allegiance}Environment`, .64, 72],
    ["training.input", .84, 88],
    ["training.ready", 1, 100],
  ];
}

export function loadProgress(steps, elapsed) {
  let previousEnd = 0;
  let previousProgress = 0;

  for (const [key, end, value] of steps) {
    if (elapsed <= end) {
      const time = (elapsed - previousEnd) / (end - previousEnd);
      const effectiveTime = Math.min(time / .86, 1);
      const eased = 1 - (1 - effectiveTime) ** 1.55;
      const progress = Math.floor(previousProgress + (value - previousProgress) * eased);
      return { key, progress };
    }
    previousEnd = end;
    previousProgress = value;
  }
  return { key: steps.at(-1)[0], progress: 100 };
}

let skipActive = null;

export function runTimeline(duration, isPaused, draw = () => {}) {
  return new Promise(resolve => {
    let elapsed = 0;
    let previous = performance.now();
    let frame;

    function finish(skipped = false) {
      cancelAnimationFrame(frame);
      skipActive = null;
      draw(1);
      resolve(skipped);
    }

    function tick(now) {
      const paused = isPaused();
      if (!paused) elapsed += Math.max(0, now - previous);
      previous = now;
      if (elapsed >= duration) {
        finish();
        return;
      }
      if (!paused) draw(elapsed / duration);
      frame = requestAnimationFrame(tick);
    }

    draw(0);
    skipActive = () => finish(true);
    frame = requestAnimationFrame(tick);
  });
}

export function skipTimeline() {
  skipActive?.();
}
