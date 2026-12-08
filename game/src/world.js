// The match rules and state, with no drawing and no browser in it: two five-a-side teams
// on a pitch, a ball with real rolling and kicking, keepers, goals, a match clock and a
// full-time whistle. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.
// Red (Ember Foxes) defends the left goal and attacks right; blue (Harbor Gulls) the reverse.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_END = 2;

const RED = 'red';
const BLUE = 'blue';

/** Formation slots as fractions of the pitch, from each team's own goal outward. */
const FORMATION = [
  { role: 'keeper', fx: 0.03, fy: 0.50 },
  { role: 'defender', fx: 0.24, fy: 0.28 },
  { role: 'defender', fx: 0.24, fy: 0.72 },
  { role: 'forward', fx: 0.46, fy: 0.32 },
  { role: 'forward', fx: 0.46, fy: 0.68 },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function homeOf(team, slot) {
  const f = FORMATION[slot];
  const x = team === RED ? PITCH.x + f.fx * PITCH.width : PITCH.x + PITCH.width - f.fx * PITCH.width;
  return { x, y: PITCH.y + f.fy * PITCH.height };
}

function makePlayer(team, slot, index) {
  const home = homeOf(team, slot);
  return {
    team, slot, index, role: FORMATION[slot].role,
    x: home.x, y: home.y, vx: 0, vy: 0,
    homeX: home.x, homeY: home.y,
    radius: FORMATION[slot].role === 'keeper' ? PLAYER.keeperRadius : PLAYER.radius,
  };
}

export function createWorld(random) {
  const players = [];
  for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer(RED, slot, slot));
  for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer(BLUE, slot, 5 + slot));

  const state = {
    players,
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0 },
    scoreRed: 0,
    scoreBlue: 0,
    elapsed: 0,
    phase: 'play',
    goalTimer: 0,
    goalTeam: null,
    message: '',
    lastTouch: null,
    // A kick takes time to wind up again: without this, a player could re-kick the
    // ball every frame and no keeper could ever hold a save.
    kickCooldown: 0,
  };

  function reset(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
    }
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = null;
    state.message = '';
    state.lastTouch = kickoffTeam;
  }

  function resetMatch() {
    state.scoreRed = 0;
    state.scoreBlue = 0;
    state.elapsed = 0;
    reset(RED);
  }

  /** The red outfield player the human controls: the one nearest the ball. */
  function controlledPlayer() {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== RED || p.role === 'keeper') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function goalMouth() {
    const cy = PITCH.y + PITCH.height / 2;
    return { top: cy - GOAL.height / 2, bottom: cy + GOAL.height / 2, cy };
  }

  function moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
  }

  function aiTarget(p) {
    const ball = state.ball;
    const mouth = goalMouth();
    if (p.role === 'keeper') {
      const ownX = p.team === RED ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
      const mouth = goalMouth();
      // A shot is coming at this keeper's goal: cut across to where the ball will
      // cross the line, instead of shuffling after it. A keeper who only tracks the
      // ball's height never makes a save.
      const towardGoal = (p.team === RED && ball.vx < -80) || (p.team === BLUE && ball.vx > 80);
      if (towardGoal) {
        const goalX = p.team === RED ? PITCH.x : PITCH.x + PITCH.width;
        const t = (goalX - ball.x) / ball.vx;
        if (t > 0 && t < 1.2) {
          return { x: ownX + (p.team === RED ? 16 : -16), y: clamp(ball.y + ball.vy * t, mouth.top - 8, mouth.bottom + 8) };
        }
      }
      // A loose ball close to the goal: the keeper comes out to smother it.
      const distToGoal = Math.hypot(ball.x - ownX, ball.y - mouth.cy);
      if (distToGoal < 170 && Math.hypot(ball.vx, ball.vy) < 300) return { x: ball.x, y: ball.y };
      const ty = clamp(ball.y, mouth.top + 20, mouth.bottom - 20);
      const tx = ownX + (p.team === RED ? 1 : -1) * clamp(Math.abs(ball.x - ownX) * 0.06, 0, 34);
      return { x: tx, y: ty };
    }
    // The outfield player nearest the ball on each team chases it; the rest hold a
    // shape that shifts with the ball, like a real five-a-side team.
    let nearest = true;
    for (const q of players) {
      if (q.team !== p.team || q.role === 'keeper' || q === p) continue;
      const dq = Math.hypot(q.x - ball.x, q.y - ball.y);
      const dp = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (dq < dp - 6) {
        nearest = false;
        break;
      }
    }
    if (nearest) return { x: ball.x, y: ball.y };
    const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
    const shiftY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
    return { x: p.homeX + shift, y: p.homeY + shiftY };
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius - 2;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function kickBall(p, tx, ty, speed) {
    const ball = state.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    // No shot is perfectly placed: a small spread keeps the keeper in the game.
    const spread = (random() - 0.5) * 0.14;
    const cos = Math.cos(spread);
    const sin = Math.sin(spread);
    const ux = dx / d;
    const uy = dy / d;
    ball.vx = (ux * cos - uy * sin) * speed;
    ball.vy = (ux * sin + uy * cos) * speed;
    state.lastTouch = p.team;
  }

  function stepBall(dt) {
    const ball = state.ball;
    const mouth = goalMouth();
    // Rolling resistance: a small loss each step, so a hard shot still travels most of
    // the pitch while a tap dies quickly. (A 0.40 loss per step killed every shot.)
    ball.vx *= 1 - BALL.friction;
    ball.vy *= 1 - BALL.friction;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Top and bottom of the pitch: the ball bounces back in.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
    // The ends: a ball in the mouth is a goal; anywhere else it bounces off the line.
    if (ball.x < PITCH.x + BALL.radius) {
      if (ball.y > mouth.top && ball.y < mouth.bottom) return BLUE;
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
      if (ball.y > mouth.top && ball.y < mouth.bottom) return RED;
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    return null;
  }

  function touchBall(p) {
    const ball = state.ball;
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius + BALL.radius;
    if (d >= min || d === 0) return;
    // A keeper who gets to the ball clears it upfield, hard — no scrappy tap-ins
    // off a save, and the play restarts from open grass.
    if (p.role === 'keeper') {
      const cy = PITCH.y + PITCH.height / 2;
      const dir = p.team === RED ? 1 : -1;
      let cx = dir;
      let cyv = clamp((ball.y - cy) / 160, -0.6, 0.6);
      const len = Math.hypot(cx, cyv) || 1;
      ball.x = p.x + (cx / len) * min;
      ball.y = p.y + (cyv / len) * min;
      ball.vx = (cx / len) * 480;
      ball.vy = (cyv / len) * 480;
      state.lastTouch = p.team;
      return;
    }
    // Push the ball out of the player and dribble it along at the player's pace.
    let nx = dx / d;
    let ny = dy / d;
    // A ball pinned against a wall must escape along it, not be shoved into it
    // forever: turn the push away from any wall the ball is touching.
    if (ball.x > PITCH.x + PITCH.width - 14 && nx > 0) nx = -nx;
    if (ball.x < PITCH.x + 14 && nx < 0) nx = -nx;
    if (ball.y > PITCH.y + PITCH.height - 14 && ny > 0) ny = -ny;
    if (ball.y < PITCH.y + 14 && ny < 0) ny = -ny;
    ball.x = p.x + nx * min;
    ball.y = p.y + ny * min;
    const push = Math.max(Math.hypot(p.vx, p.vy) * 0.9, 60);
    ball.vx = nx * Math.min(push, BALL.dribbleSpeed) + p.vx * 0.4;
    ball.vy = ny * Math.min(push, BALL.dribbleSpeed) + p.vy * 0.4;
    state.lastTouch = p.team;
  }

  /**
   * Advance one fixed step. `control` is the human's steering vector; `shot` is null or
   * { tx, ty } — a shot from the controlled player toward that point. Returns event flags.
   */
  function step(dt, control, shot) {
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) reset(state.goalTeam === RED ? BLUE : RED);
      return 0;
    }
    state.elapsed += dt;
    if (state.kickCooldown > 0) state.kickCooldown -= dt;
    const ctrl = controlledPlayer();
    for (const p of players) {
      if (p === ctrl) {
        // Dribbling is slower than sprinting: a ball carrier cannot simply outrun
        // every chaser while glued to the ball.
        const nearBall = Math.hypot(state.ball.x - p.x, state.ball.y - p.y) < 46;
        const speed = nearBall ? PLAYER.speed * 0.86 : PLAYER.speed;
        p.vx = control.x * speed;
        p.vy = control.y * speed;
      } else {
        const target = aiTarget(p);
        let speed = p.role === 'keeper' ? PLAYER.keeperSpeed : PLAYER.speed * 0.94;
        // A keeper with a shot to save moves faster than one holding position.
        if (p.role === 'keeper') {
          const goalX = p.team === RED ? PITCH.x : PITCH.x + PITCH.width;
          if (Math.abs(state.ball.x - goalX) < 380) speed *= 1.45;
        }
        moveToward(p, target.x, target.y, speed, dt);
      }
      p.x = clamp(p.x + p.vx * dt, PITCH.x + p.radius, PITCH.x + PITCH.width - p.radius);
      p.y = clamp(p.y + p.vy * dt, PITCH.y + p.radius, PITCH.y + PITCH.height - p.radius);
    }
    separatePlayers();
    // The AI shoots too: a team-mate or an opponent with the ball in the attacking
    // half finishes the chance at the far post, on the same kick cooldown.
    for (const p of players) {
      if (p === ctrl || p.role === 'keeper' || state.kickCooldown > 0) continue;
      const inHalf =
        p.team === RED
          ? state.ball.x > PITCH.x + PITCH.width * 0.55
          : state.ball.x < PITCH.x + PITCH.width * 0.45;
      const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
      if (inHalf && d < p.radius + BALL.radius + 26) {
        const mouth = goalMouth();
        const aimY = state.ball.y < mouth.cy ? mouth.bottom - 18 : mouth.top + 18;
        const goalX = p.team === RED ? PITCH.x + PITCH.width + 40 : PITCH.x - 40;
        kickBall(p, goalX, aimY, BALL.shootSpeed * 0.92);
        state.kickCooldown = 0.6;
        break;
      }
    }
    if (shot && ctrl && state.kickCooldown <= 0) {
      const d = Math.hypot(state.ball.x - ctrl.x, state.ball.y - ctrl.y);
      if (d < ctrl.radius + BALL.radius + 40) {
        kickBall(ctrl, shot.tx, shot.ty, BALL.shootSpeed);
        state.kickCooldown = 0.6;
      }
    }
    for (const p of players) touchBall(p);
    const scorer = stepBall(dt);
    if (scorer) {
      if (scorer === RED) state.scoreRed += 1;
      else state.scoreBlue += 1;
      state.goalTeam = scorer;
      state.phase = 'goal';
      state.goalTimer = 1.8;
      state.message = `${TEAMS[scorer].name} score! ${state.scoreRed} — ${state.scoreBlue}`;
      return EVENT_GOAL;
    }
    if (state.elapsed >= MATCH_SECONDS) {
      state.phase = 'end';
      return EVENT_END;
    }
    return 0;
  }

  /** Match clock shown as 90:00 counting down to 00:00, in match minutes. */
  function clockText() {
    const remain = Math.max(0, MATCH_SECONDS - state.elapsed);
    const minutes = Math.floor((remain / MATCH_SECONDS) * 90);
    const seconds = Math.floor((((remain / MATCH_SECONDS) * 90) % 1) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  resetMatch();

  return {
    state,
    reset,
    resetMatch,
    step,
    controlledPlayer,
    clockText,
    goalMouth,
  };
}
