// Everything the eye sees, drawn on one canvas in the fixed 1280x720 logical area and
// scaled to the window: the pitch and its lines, two goals, two teams, the ball, the
// scoreboard with its clock, and the title, goal and full-time screens over the top.
import { BALL, FIELD, GOAL, PALETTE, PITCH, TEAMS, FONT } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(x, y, width, height);
  // Mowing stripes.
  ctx.fillStyle = PALETTE.grassB;
  for (let i = 0; i < 10; i += 2) {
    ctx.fillRect(x + (i * width) / 10, y, width / 10, height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(x, y + height / 2 - 130, 130, 260);
  ctx.strokeRect(x + width - 130, y + height / 2 - 130, 130, 260);
  ctx.strokeRect(x, y + height / 2 - 70, 56, 140);
  ctx.strokeRect(x + width - 56, y + height / 2 - 70, 56, 140);
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0],
    [x + width, y, Math.PI / 2],
    [x + width, y + height, Math.PI],
    [x, y + height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx, mouth) {
  const { x, y, width, height } = PITCH;
  // Goal frames and nets: white posts, crossbar, a hint of netting behind the line.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL.depth : x + width;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(gx, mouth.top, GOAL.depth, mouth.bottom - mouth.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, mouth.top + ((mouth.bottom - mouth.top) * i) / 5);
      ctx.lineTo(gx + GOAL.depth, mouth.top + ((mouth.bottom - mouth.top) * i) / 5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side === 0 ? x : x + width, mouth.top);
    ctx.lineTo(gx, mouth.top);
    ctx.moveTo(side === 0 ? x : x + width, mouth.bottom);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, controlled) {
  const team = TEAMS[p.team];
  if (controlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + p.radius * 0.85, p.radius * 0.9, p.radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.index + 1), p.x, p.y + 1);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius * 0.9, BALL.radius, BALL.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const s = world.state;
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.fillStyle = TEAMS.red.colour;
  ctx.fillRect(0, 60, FIELD.width, 4);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.boardText;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('EMBER FOXES', 28, 33);
  ctx.textAlign = 'right';
  ctx.fillText('HARBOR GULLS', FIELD.width - 28, 33);
  ctx.font = `bold 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${s.scoreRed} — ${s.scoreBlue}`, FIELD.width / 2, 33);
  // Clock sits under the score, small and gold.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(world.clockText(), FIELD.width / 2, 52);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SUNSET CUP', 28, 52);
  ctx.textAlign = 'right';
  ctx.fillText('Arrows / WASD move · Space shoot · Click to shoot there', FIELD.width - 28, 52);
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = PALETTE.banner;
  ctx.fillRect(0, FIELD.height / 2 - 92, FIELD.width, 184);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 28);
  ctx.fillStyle = PALETTE.boardText;
  ctx.font = `26px ${FONT}`;
  ctx.fillText(sub, FIELD.width / 2, FIELD.height / 2 + 42);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(world, screen) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = canvas.clientWidth || FIELD.width;
    const ch = canvas.clientHeight || FIELD.height;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
    ctx.fillStyle = '#0c1f14';
    ctx.fillRect(-100, -100, FIELD.width + 200, FIELD.height + 200);

    const s = world.state;
    const mouth = world.goalMouth();
    drawPitch(ctx);
    drawGoals(ctx, mouth);
    const ctrl = screen === SCREEN_PLAY ? world.controlledPlayer() : null;
    for (const p of s.players) drawPlayer(ctx, p, p === ctrl);
    drawBall(ctx, s.ball);
    drawScoreboard(ctx, world);

    if (screen === SCREEN_TITLE) {
      drawBanner(ctx, 'SUNSET CUP', 'Ember Foxes vs Harbor Gulls — press Space or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      drawBanner(ctx, 'PAUSED', 'Press P or Space to keep playing');
    } else if (s.phase === 'goal' && screen === SCREEN_PLAY) {
      drawBanner(ctx, 'GOAL!', s.message);
    } else if (screen === SCREEN_OVER) {
      const result =
        s.scoreRed > s.scoreBlue
          ? 'Ember Foxes win the Sunset Cup!'
          : s.scoreBlue > s.scoreRed
            ? 'Harbor Gulls win the Sunset Cup!'
            : 'A draw under the sunset — honours shared.';
      drawBanner(ctx, 'FULL TIME', `${s.scoreRed} — ${s.scoreBlue} · ${result} Press Space to play again`);
    }
  }

  return { draw };
}
