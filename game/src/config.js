// Every tuning number and colour in one place. The match is played in a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle inside the frame (room left for the scoreboard bar and margins). */
export const PITCH = { x: 40, y: 76, width: 1200, height: 600 };

/** Goal mouths sit on the left and right pitch edges, centred vertically. */
export const GOAL = { depth: 34, height: 190 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the clock shows it as 90 match minutes. */
export const MATCH_SECONDS = 120;

export const PLAYER = {
  radius: 15,
  keeperRadius: 17,
  speed: 265,
  keeperSpeed: 235,
  accel: 2600,
};

/** The ball: how fast it rolls, how it slows, and how hard a shot is. */
export const BALL = {
  radius: 9,
  friction: 0.02,
  maxSpeed: 900,
  dribbleSpeed: 330,
  shootSpeed: 660,
  clickShootSpeed: 640,
};

export const TEAMS = {
  red: { name: 'Ember Foxes', short: 'FOX', colour: '#e5484d', dark: '#8f1d22', attack: 1 },
  blue: { name: 'Harbor Gulls', short: 'GUL', colour: '#3b82f6', dark: '#1d4e9e', attack: -1 },
};

export const PALETTE = {
  grassA: '#2e8b3a',
  grassB: '#2a7f35',
  line: 'rgba(255,255,255,0.85)',
  board: '#101820',
  boardText: '#f2f5f0',
  muted: '#9aa5ad',
  gold: '#f2c94c',
  banner: 'rgba(10,16,12,0.78)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
