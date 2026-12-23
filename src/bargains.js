// Basket Case: a discount shop that has never left a gap on a shelf.

import { CONFIG } from './rules.js';
import { BODY, HEAD, blob, box, ellipse, fitted, line, outline, section, shape, text } from './paint.js';

const LOUD = 'Impact, Haettenschweiler, "Anton", "Arial Narrow", "Ubuntu Condensed", "DejaVu Sans Condensed", sans-serif';
const TILL = '"Courier New", "Liberation Mono", "DejaVu Sans Mono", monospace';
const BLUE = '#0b3fae';
const YELLOW = '#ffe000';
const RED = '#e0121f';
const BLACK = '#141414';

const loud = (g, str, x, y, width, size, colour, align) => fitted(g, str, x, y, width, size, 'bold', LOUD, colour, align);

/** The spiky star that prices live in. */
function burst(g, x, y, r, fill, points = 18) {
  shape(g, fill, ...Array.from({ length: points * 2 }, (_, i) => {
    const reach = i % 2 ? r * 0.82 : r;
    const turn = (i * Math.PI) / points;
    return [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach];
  }));
}

function sofa(g, x, y) {
  g.save();
  g.translate(x, y);
  ellipse(g, 210, 196, 230, 16, 'rgb(0 0 0 / 0.35)');
  for (const at of [34, 370]) box(g, at, 170, 16, 26, BLACK);
  box(g, 26, 0, 368, 130, '#c93f7a', 22);
  box(g, 0, 58, 70, 122, '#a92c62', 22);
  box(g, 350, 58, 70, 122, '#a92c62', 22);
  box(g, 58, 110, 304, 40, '#8f1f50');
  box(g, 58, 92, 150, 52, '#e0609a', 10);
  box(g, 212, 92, 150, 52, '#e0609a', 10);
  box(g, 58, 140, 304, 36, '#b93369', 6);
  for (const at of [120, 210, 300]) blob(g, '#8f1f50', [at, 46, 5]);
  g.restore();
}

/** Each drawn around 0, 0 in about 80 x 80. */
const GOODS = {
  lamp(g) { box(g, -3, -4, 6, 36, BLACK); box(g, -18, 30, 36, 6, BLACK); shape(g, '#f39a1f', [-18, -38], [18, -38], [32, -2], [-32, -2]); },
  mug(g) { outline(g, 14, -14, 22, 26, BLUE, 7, 10); box(g, -26, -24, 46, 52, BLUE, 5); text(g, 'OK', -3, 9, `bold 20px ${HEAD}`, '#fff', 'center'); },
  sock(g) { shape(g, '#2c9a5b', [-14, -38], [12, -38], [12, 6], [34, 22], [28, 36], [2, 34], [-14, 16]); box(g, -14, -38, 26, 9, '#fff'); box(g, -14, -34, 26, 4, RED); },
  chair(g) { box(g, -22, -38, 7, 74, '#9a5b2c'); box(g, 18, 2, 7, 34, '#9a5b2c'); box(g, -22, -4, 47, 9, '#7d4720'); box(g, -22, -34, 9, 24, '#7d4720'); for (const y of [-34, -22]) box(g, -20, y, 30, 6, '#9a5b2c'); },
  plant(g) { for (const [x, y] of [[-24, -20], [-8, -38], [12, -34], [26, -14]]) line(g, '#5b8c3a', 6, [0, 12], [x, y]); shape(g, '#c4622d', [-20, 8], [20, 8], [14, 36], [-14, 36]); },
  kettle(g) { outline(g, -14, -38, 32, 26, BLACK, 6, 10); shape(g, '#9aa3ad', [-22, -18], [24, -18], [32, 32], [-28, 32]); shape(g, '#9aa3ad', [-24, 0], [-42, -14], [-38, -20], [-20, -10]); box(g, -28, 32, 60, 5, BLACK); },
  mop(g) { g.save(); g.rotate(0.35); box(g, -3, -44, 6, 62, '#d8a04a'); for (let i = -20; i <= 20; i += 8) line(g, '#8f9aa6', 6, [0, 14], [i, 40]); g.restore(); },
  bin(g) { box(g, -28, -30, 56, 8, BLACK); shape(g, '#5d6873', [-24, -20], [24, -20], [18, 36], [-18, 36]); for (const x of [-9, 0, 9]) box(g, x - 1.5, -12, 3, 38, '#3d464f'); },
  clock(g) { blob(g, RED, [0, 0, 36]); blob(g, '#fff', [0, 0, 29]); line(g, BLACK, 4, [0, -20], [0, 0], [13, 9]); },
  tape(g) { blob(g, '#d8b45c', [0, 0, 34]); blob(g, '#a8823a', [0, 0, 19]); blob(g, '#fff', [0, 0, 14]); box(g, 0, 26, 44, 8, '#d8b45c'); },
};

const SHELF = [
  ['Lamp', 'lamp', '9.99', '10'], ['Mug, says OK', 'mug', '1.50', '6'], ['Sock, left', 'sock', '0.75', '2'], ['Chair for coats', 'chair', '14', '45'], ['Plant (tired)', 'plant', '3', '12'],
  ['Kettle, loud', 'kettle', '11', '25'], ['Mop', 'mop', '4', '9'], ['Bin', 'bin', '7', '15'], ['Clock, 5 min fast', 'clock', '5', '12'], ['Parcel tape', 'tape', '1', '3'],
];

const RECEIPT = [
  ['BAG', '0.10'], ['BAG FOR THE BAG', '0.10'], ['SCREWS, ASSORTED', '2.49'], ['SOFA', '299.00'], ['LEFT SOCK', '0.75'], ['LEFT SOCK', '0.75'], ['MULTIBUY SAVING', '-0.02'],
];

/** Paints the whole site onto a 1600 x 1000 context. */
export function paintBargains(g) {
  section(g, 'header', (x, y, w, h) => {
    box(g, x, y, w, h, YELLOW);
    loud(g, 'BASKET CASE', 30, 80, 330, 66, RED);
    box(g, 30, 90, 330, 5, RED);
    text(g, 'Open till', 382, 56, `bold 18px ${HEAD}`, BLUE);
    text(g, 'we close', 382, 80, `bold 18px ${HEAD}`, BLUE);
    const b = CONFIG.searchBar;
    box(g, b.x, b.y, b.w, b.h, BLUE);
    box(g, b.x + 6, b.y + 6, b.w - 12, b.h - 12, '#fff');
    text(g, 'Search 40,000 things in no order', b.x + 26, b.y + 48, `20px ${BODY}`, '#5c6470');
    box(g, b.x + b.w - 126, b.y + 6, 120, b.h - 12, RED);
    loud(g, 'FIND IT', b.x + b.w - 66, b.y + 52, 96, 32, '#fff', 'center');
    ['SOFAS', 'LAMPS', 'BITS'].forEach((name, i) => {
      box(g, 1124 + i * 106, 38, 98, 46, BLUE);
      loud(g, name, 1173 + i * 106, 71, 82, 28, '#fff', 'center');
    });
    text(g, 'Basket (1)', 1580, 58, `bold 20px ${HEAD}`, BLACK, 'right');
    text(g, 'it is a sofa', 1580, 80, `16px ${BODY}`, BLACK, 'right');
  });

  section(g, 'hero', (x, y, w, h) => {
    box(g, x, y, w, h, BLUE);
    box(g, 0, 408, 1100, 42, '#072c80');
    loud(g, 'SOFA WEEK', 32, 226, 500, 104, YELLOW);
    text(g, 'Now in its ninth year', 34, 268, `bold 26px ${HEAD}`, '#fff');
    text(g, 'Seats three. Four if nobody', 34, 316, `20px ${BODY}`, '#fff');
    text(g, 'breathes. Legs sold separately,', 34, 344, `20px ${BODY}`, '#fff');
    text(g, 'both of them.', 34, 372, `20px ${BODY}`, '#fff');
    text(g, 'Display model has been slept on. Delivery 6 to 90 days.', 32, 436, `17px ${BODY}`, '#fff');
    sofa(g, 520, 222);
    burst(g, 972, 224, 102, RED);
    burst(g, 972, 224, 92, YELLOW);
    text(g, 'was £1,999', 972, 188, `bold 18px ${HEAD}`, BLACK, 'center');
    line(g, RED, 3, [924, 184], [1020, 180]);
    loud(g, '£299', 972, 252, 150, 66, RED, 'center');
    text(g, 'ish', 972, 278, `bold 18px ${HEAD}`, BLACK, 'center');
  });

  section(g, 'article', (x, y, w, h) => {
    box(g, x, y, w, h, '#fff');
    box(g, x, y, w, 38, RED);
    loud(g, 'EVERYTHING MUST GO. IT HAS BEEN HERE FOR YEARS.', 20, 479, 1060, 27, '#fff');
    SHELF.forEach(([name, art, price, was], i) => {
      const cx = (i % 5) * 220;
      const cy = 488 + Math.floor(i / 5) * 196;
      outline(g, cx, cy, 220, 196, '#c5cad1', 2);
      g.save();
      g.translate(cx + 66, cy + 74);
      GOODS[art](g);
      g.restore();
      text(g, name, cx + 14, cy + 152, `bold 18px ${HEAD}`, BLACK);
      text(g, `was £${was}`, cx + 14, cy + 176, `16px ${BODY}`, '#5c6470');
      if (i % 3 === 0) burst(g, cx + 160, cy + 72, 54, YELLOW, 14);
      loud(g, `£${price}`, cx + 160, cy + 88, 84, 42, RED, 'center');
    });
  });

  section(g, 'sidebar', (x, y, w, h) => {
    box(g, x, y, w, h, YELLOW);
    g.setLineDash([12, 8]);
    outline(g, 1124, 144, 452, 176, BLACK, 4);
    g.setLineDash([]);
    box(g, 1132, 152, 436, 160, '#fff');
    loud(g, '10% OFF', 1152, 230, 290, 76, RED);
    text(g, 'one item, once, on a Tuesday', 1152, 264, `bold 18px ${HEAD}`, BLACK);
    text(g, 'Not with any other joy.', 1152, 290, `16px ${BODY}`, BLACK);
    for (let i = 0; i < 15; i++) box(g, 1470 + i * 5.4, 172, [2, 4, 1, 3][(i * 7) % 4], 116, BLACK);

    // Somebody left their receipt behind.
    const teeth = Array.from({ length: 23 }, (_, i) => [1548 - i * 18, i % 2 ? 862 : 848]);
    shape(g, '#c9b200', [1158, 352], [1554, 352], ...teeth.map(([a, b]) => [a + 6, b + 6]));
    shape(g, '#fdfdfb', [1152, 344], [1548, 344], ...teeth);
    text(g, 'BASKET CASE', 1350, 384, `bold 26px ${TILL}`, BLACK, 'center');
    text(g, 'UNIT 9, RING ROAD', 1350, 408, `17px ${TILL}`, BLACK, 'center');
    text(g, 'YOU WERE SERVED BY: TILL', 1350, 430, `17px ${TILL}`, BLACK, 'center');
    RECEIPT.forEach(([item, cost], i) => {
      text(g, item, 1176, 474 + i * 28, `19px ${TILL}`, BLACK);
      text(g, cost, 1524, 474 + i * 28, `19px ${TILL}`, BLACK, 'right');
    });
    line(g, BLACK, 2, [1176, 662], [1524, 662]);
    text(g, 'TOTAL', 1176, 698, `bold 28px ${TILL}`, BLACK);
    text(g, '303.17', 1524, 698, `bold 28px ${TILL}`, BLACK, 'right');
    text(g, 'CASH', 1176, 728, `19px ${TILL}`, BLACK);
    text(g, '303.17', 1524, 728, `19px ${TILL}`, BLACK, 'right');
    text(g, 'NO REFUNDS ON SOCKS', 1350, 768, `17px ${TILL}`, BLACK, 'center');
    for (let i = 0; i < 52; i++) box(g, 1194 + i * 6, 784, [2, 3, 1, 4, 2][(i * 3) % 5], 44, BLACK);
  });

  section(g, 'footer', (x, y, w, h) => {
    box(g, x, y, w, h, BLACK);
    box(g, x, y, w, 8, RED);
    loud(g, 'BASKET CASE', 32, 954, 230, 42, YELLOW);
    ['Returns (aisle 14)', 'Where is aisle 14', 'Lost trolleys', 'Jobs'].reduce((at, link) => {
      text(g, link, at, 948, `18px ${BODY}`, '#fff');
      box(g, at, 954, g.measureText(link).width, 1.5, '#fff');
      return at + g.measureText(link).width + 34;
    }, 330);
    box(g, 1150, 912, 420, 54, '#fff');
    text(g, 'Email, for offers daily', 1168, 946, `18px ${BODY}`, '#5c6470');
    box(g, 1450, 912, 120, 54, YELLOW);
    loud(g, 'GO ON', 1510, 950, 90, 30, BLACK, 'center');
  });
}
