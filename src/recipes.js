// Crumbly Recipes: a tin of handwritten recipe cards, tipped out on a gingham cloth.

import { CONFIG } from './rules.js';
import { HEAD, blob, box, ellipse, fade, fitted, line, outline, para, section, shape, text } from './paint.js';

const HAND = '"Segoe Print", "Bradley Hand", Noteworthy, "Chalkboard SE", "Comic Neue", "Comic Sans MS", "Purisa", "Z003", cursive';
const PEN = '#23356b';
const RED = '#c8303c';
const CARD = '#fffefa';
const CLOTH = '#3f78b5';

function gingham(g, x, y, w, h) {
  box(g, x, y, w, h, '#f4f8fc');
  g.globalAlpha = 0.38;
  for (let i = Math.floor(x / 40) * 40; i < x + w; i += 40) box(g, i, y, 20, h, CLOTH);
  for (let i = Math.floor(y / 40) * 40; i < y + h; i += 40) box(g, x, i, w, 20, CLOTH);
  g.globalAlpha = 1;
}

/** A ruled index card. */
function index(g, x, y, w, h, first = 54, step = 32) {
  box(g, x + 4, y + 5, w, h, 'rgb(20 40 80 / 0.28)');
  box(g, x, y, w, h, CARD);
  for (let i = y + first + step; i < y + h - 6; i += step) box(g, x, i, w, 1, '#a9c8e4');
  box(g, x, y + first, w, 2, '#e58a92');
}

const hand = (g, str, x, y, width, size, colour = PEN, style = '') => fitted(g, str, x, y, width, size, style, HAND, colour);

function stain(g, x, y, r) {
  g.lineWidth = 7;
  g.strokeStyle = 'rgb(140 84 30 / 0.24)';
  g.beginPath();
  g.arc(x, y, r, 0.4, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x + 2, y + 1, r - 6, 0, 5.2);
  g.stroke();
  blob(g, 'rgb(140 84 30 / 0.24)', [x + r + 14, y + 20, 4], [x + r + 6, y + 34, 2.5]);
}

function tape(g, x, y, turn) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  box(g, -46, -14, 92, 28, 'rgb(226 214 150 / 0.78)');
  g.restore();
}

function pancakes(g) {
    box(g, 0, 376, 1100, 120, '#8a4a3a');
  box(g, 0, 376, 1100, 8, '#a35b47');
  ellipse(g, 820, 412, 215, 26, 'rgb(0 0 0 / 0.25)');
  ellipse(g, 820, 400, 205, 25, '#fdf6ee');
  ellipse(g, 820, 396, 170, 17, '#e6d8cc');
  for (let i = 0; i < 6; i++) {
    const x = 820 + [4, -7, 6, -3, 8, 0][i];
    const y = 386 - i * 23;
    box(g, x - 134, y - 15, 268, 25, '#f3c27a', 13);
    ellipse(g, x, y - 13, 134, 15, '#c9793a');
  }
  ellipse(g, 820, 258, 108, 12, '#7a2f1c');
  for (const [x, h] of [[738, 58], [776, 96], [842, 70], [893, 104]]) box(g, x, 256, 17, h, '#7a2f1c', 9);
  shape(g, '#ffe9a3', [788, 244], [834, 236], [856, 250], [810, 259]);
  shape(g, '#f5cf6b', [788, 244], [810, 259], [810, 270], [788, 255]);
  blob(g, '#c92a4b', [886, 246, 13], [908, 253, 11], [752, 248, 12]);
  blob(g, '#2f4a9a', [870, 256, 8], [772, 257, 8]);
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.strokeStyle = 'rgb(255 255 255 / 0.35)';
  for (const x of [780, 822, 864]) {
    g.beginPath();
    g.moveTo(x, 216);
    g.bezierCurveTo(x - 24, 194, x + 24, 176, x, 146);
    g.stroke();
  }
}

const CARDS = [
  { name: 'Leek soup', from: 'from Auntie Pat', steps: ['3 leeks, butter, 1 potato', 'Sweat 10 min, lid ON', 'Stock to cover, then blend', 'Do not answer the phone'], art: 'pot' },
  { name: 'Soda bread', from: 'back of the flour bag', steps: ['450g flour, 1 tsp soda', 'Buttermilk, 400ml ish', 'Cut a cross in the top', '200 for 40 min. Tap it.'], art: 'loaf' },
  { name: 'Plum jam', from: 'makes 6 jars, or 5', steps: ['1kg plums, 1kg sugar', 'Boil hard for 12 min', 'Test on a cold saucer', 'Wear the OTHER shirt'], art: 'jar' },
  { name: 'Quick pickle', from: 'Mo at work', steps: ['Cucumber, sliced thin', 'Vinegar, sugar, salt', 'Leave it 20 minutes', 'Leave it, Mo'], art: 'cucumber' },
];

/** Little ballpoint drawings in the corner of a card. */
const DOODLES = {
  pot(g) {
    line(g, PEN, 3, [-30, -10], [-26, 28], [26, 28], [30, -10], [-36, -10], [36, -10]);
    line(g, PEN, 3, [-8, -10], [-8, -18], [8, -18], [8, -10]);
    line(g, RED, 3, [-14, -28], [-10, -36], [-14, -44]);
    line(g, RED, 3, [10, -28], [14, -36], [10, -44]);
  },
  loaf(g) {
    g.lineWidth = 3;
    g.strokeStyle = PEN;
    g.beginPath();
    g.ellipse(0, 6, 38, 28, 0, 0, Math.PI * 2);
    g.stroke();
    line(g, RED, 3, [-22, -2], [22, 14]);
    line(g, RED, 3, [14, -12], [-12, 24]);
  },
  jar(g) {
    outline(g, -22, -20, 44, 54, PEN, 3, 8);
    outline(g, -20, -32, 40, 11, PEN, 3, 2);
    box(g, -18, 2, 36, 28, 'rgb(200 48 60 / 0.4)', 5);
  },
  cucumber(g) {
    for (const [x, y] of [[-20, 10], [6, -8], [22, 18]]) {
      g.lineWidth = 3;
      g.strokeStyle = '#2f7a47';
      g.beginPath();
      g.arc(x, y, 18, 0, Math.PI * 2);
      g.stroke();
      blob(g, '#2f7a47', [x - 5, y - 4, 2], [x + 6, y - 2, 2], [x, y + 7, 2]);
    }
  },
};

function shopping(g, x, y) {
  box(g, x + 4, y + 5, 210, 330, 'rgb(20 40 80 / 0.28)');
  shape(g, '#fff3a8', [x, y], [x + 210, y], [x + 210, y + 330], [x + 24, y + 330], [x, y + 306]);
  shape(g, '#e2d17a', [x, y + 306], [x + 24, y + 306], [x + 24, y + 330]);
  hand(g, 'Shopping', x + 18, y + 42, 170, 28, RED, 'bold');
  ['eggs', 'butter', 'leeks x3', 'more butter', 'jam jars', 'card for Pat', 'plums'].forEach((item, i) => {
    const top = y + 82 + i * 34;
    hand(g, item, x + 20, top, 170, 22);
    if ([0, 2, 4].includes(i)) line(g, RED, 2.5, [x + 14, top - 7], [x + 26 + g.measureText(item).width, top - 10]);
  });
}

function oven(g, x, y) {
  box(g, x, y, 210, 330, '#fff');
  outline(g, x, y, 210, 330, RED, 4);
  box(g, x, y, 210, 46, RED);
  text(g, 'OVEN', x + 105, y + 33, `800 26px ${HEAD}`, '#fff', 'center');
  [['Gas', '°C', '°F'], ['1', '140', '275'], ['2', '150', '300'], ['3', '170', '325'], ['4', '180', '350'], ['5', '190', '375'], ['6', '200', '400'], ['7', '220', '425']].forEach((row, i) => {
    if (i === 4) box(g, x + 8, y + 50 + i * 34, 194, 34, '#ffe0e2');
    row.forEach((cell, c) => text(g, cell, x + [40, 106, 170][c], y + 74 + i * 34, `${i ? '' : 'bold '}18px ${HEAD}`, '#3a2c2c', 'center'));
  });
}

/** Paints the whole site onto a 1600 x 1000 context. */
export function paintRecipes(g) {
  section(g, 'header', (x, y, w, h) => {
    gingham(g, x, y, w, h);
    box(g, 28, 18, 440, 84, CARD);
    outline(g, 34, 24, 428, 72, RED, 2);
    hand(g, 'Crumbly Recipes', 52, 72, 392, 44, RED, 'bold');
    const b = CONFIG.searchBar;
    box(g, b.x, b.y, b.w, b.h, CARD);
    outline(g, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, PEN, 3);
    hand(g, 'what needs using up?', b.x + 26, b.y + 49, 400, 24, '#5f6c94');
    box(g, b.x + b.w - 116, b.y + 12, 104, b.h - 24, PEN);
    text(g, 'Look', b.x + b.w - 64, b.y + 48, `bold 21px ${HEAD}`, '#fff', 'center');
    ['Bakes', 'Soups', 'Regrets'].forEach((name, i) => {
      const at = 1130 + i * 150;
      shape(g, ['#f9d36b', '#a8d3a0', '#f3a9a4'][i], [at, 120], [at + 12, 46], [at + 126, 46], [at + 138, 120]);
      hand(g, name, at + 24, 92, 92, 24);
    });
  });

  section(g, 'hero', (x, y, w, h) => {
    gingham(g, x, y, w, h);
    index(g, 28, 136, 1044, 298, 66, 36);
    hand(g, 'Gran’s pancakes', 52, 186, 400, 44, RED, 'bold');
    hand(g, 'serves 4, or Dad', 470, 184, 170, 20);
    ['2 eggs', '1 mug of flour (HER mug)', 'milk, until it looks right', 'pinch of salt', 'Rest it 30 min. No peeking.', 'First one is always bad. Eat it.'].forEach((words, i) => {
      hand(g, words, 52, 230 + i * 36, 540, 26);
    });
    stain(g, 530, 372, 44);
    g.save();
    g.translate(850, 288);
    g.rotate(0.035);
    box(g, -196, -136, 400, 280, 'rgb(20 40 80 / 0.25)');
    box(g, -200, -140, 400, 280, '#fff');
    g.beginPath();
    g.rect(-184, -126, 368, 214);
    g.clip();
    g.translate(-820, -330);
    box(g, 600, 100, 500, 400, fade(g, 0, 150, 0, 400, '#8fb7c9', '#d9e4d4'));
    pancakes(g);
    g.restore();
    g.save();
    g.translate(850, 288);
    g.rotate(0.035);
    hand(g, 'the good batch, 1994', -150, 124, 300, 22);
    g.restore();
    tape(g, 850, 150, -0.06);
  });

  section(g, 'article', (x, y, w, h) => {
    gingham(g, x, y, w, h);
    CARDS.forEach(({ name, from, steps, art }, i) => {
      const cx = 28 + (i % 2) * 530;
      const cy = 464 + Math.floor(i / 2) * 208;
      index(g, cx, cy, 514, 194, 50, 33);
      hand(g, name, cx + 20, cy + 38, 220, 30, RED, 'bold');
      g.font = `17px ${HAND}`;
      text(g, from, cx + 494, cy + 36, g.font, '#6b7796', 'right');
      steps.forEach((step, n) => hand(g, step, cx + 20, cy + 77 + n * 33, 350, 21));
      g.save();
      g.translate(cx + 438, cy + 122);
      DOODLES[art](g);
      g.restore();
    });
    stain(g, 1010, 846, 38);
  });

  section(g, 'sidebar', (x, y, w, h) => {
    gingham(g, x, y, w, h);
    shopping(g, 1124, 146);
    oven(g, 1362, 146);
    index(g, 1124, 504, 448, 354, 54, 34);
    hand(g, 'People wrote in', 1144, 544, 400, 28, RED, 'bold');
    let at = 584;
    for (const [words, who] of [
      ['Made this twice. The second time was worse but I enjoyed it more.', 'Brenda'],
      ['Can I leave out the leeks? It is the leek soup.', 'Colin, Hull'],
      ['Gran would have used the big pan.', 'Gran'],
    ]) {
      at = para(g, words, 1144, at, 408, 34, `20px ${HAND}`, PEN);
      text(g, who, 1552, at, `18px ${HAND}`, RED, 'right');
      at += 34;
    }
  });

  section(g, 'footer', (x, y, w, h) => {
    box(g, x, y, w, h, CLOTH);
    for (let i = 0; i < 1600; i += 40) blob(g, '#f4f8fc', [i + 20, 880, 14]);
    hand(g, 'Kept in a biscuit tin since 1987', 32, 950, 460, 26, '#fff');
    ['Conversions', 'Swaps', 'What went wrong'].forEach((link, i) => {
      text(g, link, 640 + i * 150, 948, `bold 18px ${HEAD}`, '#fff');
      box(g, 640 + i * 150, 954, g.measureText(link).width, 2, '#fff');
    });
    box(g, 1180, 914, 388, 52, CARD);
    hand(g, 'send us one of yours', 1200, 948, 340, 22, '#5f6c94');
  });

  syrup(g);
}

function syrup(g) {
  for (const { x, y, r } of CONFIG.syrup.puddles) {
    blob(g, 'rgb(150 76 18 / 0.72)', [x, y, r]);
    blob(g, 'rgb(212 126 38 / 0.6)', [x, y, r - 9]);
    blob(g, 'rgb(255 226 160 / 0.6)', [x - r * 0.42, y - r * 0.45, r * 0.15], [x - r * 0.15, y - r * 0.62, r * 0.07]);
    text(g, 'Syrup', x, y + 8, `800 24px ${HEAD}`, 'rgb(74 34 6 / 0.8)', 'center');
  }
}
