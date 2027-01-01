import { targetText, entryText } from './store.js';

// 그림: 원본 양식(1369×753)과 같은 자리에 그린다. 좌표는 원본 이미지에서 잰 값.
export const W = 1369, H = 753;
const SCALE = 2;
const FONT = 'GmarketSans, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const BG = '#F9F0E9', GREEN = '#1F463B', YELLOW = '#FFB900', DASH = '#EBC75A', INK = '#1B1B1B', RED = '#D8231A', FOOT = '#F2C250';

export async function ensureFonts() {
  try {
    await Promise.race([
      Promise.all([300, 500, 700].map(w => document.fonts.load(`${w} 20px GmarketSans`, '가A1'))),
      new Promise(r => setTimeout(r, 6000)),
    ]);
  } catch { /* 글꼴을 못 받으면 기본 글꼴로 그린다 */ }
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

// 낱말 단위로 줄을 나누고, 한 낱말이 너무 길면 글자 단위로 자른다
function wrap(ctx, text, width) {
  const lines = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (ctx.measureText(next).width <= width) { cur = next; continue; }
    if (cur) lines.push(cur);
    cur = '';
    for (const ch of word) {
      if (cur && ctx.measureText(cur + ch).width > width) { lines.push(cur); cur = ch; } else cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// 점선(lineY) 바로 위에 글을 앉힌다. 길면 글자를 줄이고 여러 줄로 나눈다. 쓴 폭을 돌려준다
function onLine(ctx, text, x, lineY, width, height, max, color = INK) {
  const parts = String(text || '').split('\n').map(clean).filter(Boolean);
  if (!parts.length) return 0;
  let size = max, lines;
  for (; ; size--) {
    ctx.font = `500 ${size}px ${FONT}`;
    lines = parts.flatMap(p => wrap(ctx, p, width));
    if (lines.length * size * 1.25 <= height || size <= 9) break;
  }
  ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => ctx.fillText(l, x, lineY - 11 - (lines.length - 1 - i) * size * 1.25));
  return Math.max(...lines.map(l => ctx.measureText(l).width));
}

export function draw(day, dateLabel, scale = SCALE) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

  // width를 주면 원본 글자 폭에 맞춰 자간을 맞춘다
  const text = (s, x, y, size, weight, color, { align = 'left', width = 0, bold = 0 } = {}) => {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = align;
    ctx.save(); ctx.translate(x, y);
    if (width) ctx.scale(width / ctx.measureText(s).width, 1); ctx.fillText(s, 0, 0);
    if (bold) { ctx.strokeStyle = color; ctx.lineWidth = bold; ctx.lineJoin = 'round'; ctx.strokeText(s, 0, 0); }
    ctx.restore();
  };
  const box = (x, y, w, h) => {
    ctx.save();
    ctx.shadowColor = 'rgba(90,60,40,.16)'; ctx.shadowBlur = 8 * scale; ctx.shadowOffsetY = 3 * scale;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.restore();
  };
  const dash = (x1, x2, y) => {
    ctx.strokeStyle = DASH; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); ctx.setLineDash([]);
  };
  const heading = (n, s, x, y, width) => {
    ctx.strokeStyle = GREEN; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 14, y - 10, 12.5, 0, Math.PI * 2); ctx.stroke();
    text(n, x + 14, y - 3.5, 18, 500, GREEN, { align: 'center' });
    text(s, x + 37, y, 28, 500, GREEN, { width, bold: 0.9 });
  };

  text('목표를 행동으로 바꾸는 방법', 67, 90, 58, 700, GREEN, { width: 711 });

  // 노란 알약
  ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.roundRect(1075, 51, 229, 54, 27); ctx.fill();
  ctx.strokeStyle = GREEN; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1099, 89); ctx.lineTo(1101, 81); ctx.lineTo(1116, 66);
  ctx.quadraticCurveTo(1119, 64, 1122, 67); ctx.quadraticCurveTo(1124, 70, 1122, 72);
  ctx.lineTo(1107, 87); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1112, 90); ctx.lineTo(1124, 90); ctx.stroke();
  ctx.lineCap = 'butt';
  text('직접 작성 1~2분', 1135, 84, 20, 500, GREEN, { width: 142 });

  box(66, 148, 1238, 164);
  heading('1', '이번 회계연도 내가 반드시 만들고 싶은 결과', 102, 189, 547);
  dash(102, 1268, 276.5);
  onLine(ctx, clean(day.goals.goal), 106, 276, 1158, 66, 30);

  // 한 줄 = 목표(빨강) + 그날 적은 것(검정)
  const list = (x, n, title, key, ys, hs) => {
    box(x, 364, 603, 309);
    heading(n, title, x + 36, 399, 0);
    ys.forEach((y, i) => {
      text(`${i + 1}.`, x + 36, y - 9, 25, 500, INK);
      dash(x + 82, x + 563, y);
      const h = hs[i];
      const used = onLine(ctx, targetText(key, i, day.goals[key][i]), x + 86, y, 275, h, 22, RED);
      const left = used ? used + 16 : 0;
      onLine(ctx, clean(entryText(key, i, day[key][i])), x + 86 + left, y, 473 - left, h, 22);
    });
  };
  list(66, '2', '행동목표 3가지 (일 단위)', 'acts', [461.5, 546.5, 637.5], [46, 62, 62]);
  list(701, '3', '결과목표 4가지 (일 단위)', 'nums', [457.5, 519.5, 581.5, 643.5], [42, 46, 46, 46]);

  text('열심히만 해서는 성공할 수 없다', 66, 731, 14.5, 300, FOOT, { width: 207 });
  if (dateLabel) text(dateLabel, 1303, 731, 17, 500, GREEN, { align: 'right' });
  return canvas;
}

export const toBlob = canvas => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('이미지를 만들지 못했어요')), 'image/png'));
