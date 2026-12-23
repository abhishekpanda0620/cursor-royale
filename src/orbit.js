// Orbit Desk: a mission control console, all painted metal, small screens and a teleprinter.

import { CONFIG } from './rules.js';
import { HEAD, blob, box, fitted, line, outline, section, text } from './paint.js';

const MONO = '"Consolas", "SF Mono", Menlo, "Ubuntu Mono", "Liberation Mono", "DejaVu Sans Mono", monospace';
const METAL = '#9fb5a9';
const DARK_METAL = '#7c9387';
const ENGRAVED = '#22332c';
const GLASS = '#123038';
const AMBER = '#ffb84a';
const CYAN = '#9fe3e6';
const RED = '#d8402f';

function screw(g, x, y) {
  blob(g, '#5f7469', [x, y, 7]);
  blob(g, '#c3d2c9', [x - 1, y - 1, 5.5]);
  line(g, '#5f7469', 2, [x - 4, y + 2], [x + 3, y - 4]);
}

/** A sheet of painted metal, held on with screws. */
function panel(g, x, y, w, h) {
  box(g, x, y, w, h, DARK_METAL);
  box(g, x + 3, y + 3, w - 6, h - 6, METAL);
  for (const [cx, cy] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) screw(g, x + cx, y + cy);
}

function screen(g, x, y, w, h) {
  box(g, x - 7, y - 7, w + 14, h + 14, '#4b5e55', 12);
  box(g, x, y, w, h, GLASS, 8);
}

/** Lettering cut into the metal. */
const label = (g, str, x, y, align = 'left', size = 15) => text(g, str, x, y, `bold ${size}px ${HEAD}`, ENGRAVED, align);

function toggle(g, x, y, name, on) {
  blob(g, '#4b5e55', [x, y, 15]);
  blob(g, '#22332c', [x, y, 10]);
  line(g, '#eef3ef', 9, [x, y], [x, y + (on ? -20 : 20)]);
  blob(g, '#eef3ef', [x, y + (on ? -21 : 21), 7]);
  label(g, name, x, y + 48, 'center', 14);
}

function lamp(g, x, y, w, h, words, colour) {
  box(g, x, y, w, h, '#4b5e55', 3);
  box(g, x + 3, y + 3, w - 6, h - 6, colour, 2);
  words.split('/').forEach((part, i, all) => text(g, part, x + w / 2, y + h / 2 + 5 + (i - (all.length - 1) / 2) * 17, `bold 14px ${HEAD}`, ENGRAVED, 'center'));
}

function dial(g, x, y, r, name, at) {
  blob(g, '#4b5e55', [x, y, r + 7]);
  blob(g, '#f2f1e6', [x, y, r]);
  const on = (turn, reach) => [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach];
  for (let i = 0; i <= 10; i++) {
    const turn = Math.PI * (0.8 + i * 0.14);
    line(g, i > 7 ? RED : ENGRAVED, i % 5 ? 2 : 4, on(turn, r - 5), on(turn, r - (i % 5 ? 13 : 19)));
  }
  line(g, RED, 4, [x, y], on(Math.PI * (0.8 + at * 1.4), r - 14));
  blob(g, ENGRAVED, [x, y, 7]);
  text(g, name, x, y + r * 0.62, `bold 14px ${HEAD}`, ENGRAVED, 'center');
}

/** Out towards the Moon, and straight back again. */
function plot(g, x, y, w, h) {
  screen(g, x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let i = 40; i < w; i += 40) box(g, x + i, y, 1, h, 'rgb(159 227 230 / 0.14)');
  for (let i = 36; i < h; i += 40) box(g, x, y + i, w, 1, 'rgb(159 227 230 / 0.14)');
  const earth = [x + 92, y + 142];
  g.lineWidth = 2;
  g.strokeStyle = CYAN;
  for (const r of [46, 72]) {
    g.beginPath();
    g.arc(...earth, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(...earth, 18, 46, 0, 0, Math.PI * 2);
  g.stroke();
  line(g, CYAN, 2, [earth[0] - 46, earth[1]], [earth[0] + 46, earth[1]]);
  g.beginPath();
  g.arc(x + w - 76, y + 72, 24, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = AMBER;
  g.beginPath();
  g.moveTo(earth[0] + 50, earth[1] - 52);
  g.bezierCurveTo(x + 210, y + 40, x + 300, y + 34, x + 352, y + 74);
  g.stroke();
  g.setLineDash([10, 8]);
  g.beginPath();
  g.moveTo(x + 352, y + 74);
  g.bezierCurveTo(x + 392, y + 120, x + 290, y + 196, earth[0] + 72, earth[1] + 8);
  g.stroke();
  g.setLineDash([]);
  blob(g, AMBER, [x + 352, y + 74, 8]);
  text(g, 'CHARGER NOTICED', x + 226, y + 30, `bold 16px ${MONO}`, AMBER);
  text(g, 'EARTH', earth[0], y + h - 8, `16px ${MONO}`, CYAN, 'center');
  text(g, 'MOON', x + w - 76, y + 120, `16px ${MONO}`, CYAN, 'center');
  text(g, 'RETURN 2D 14H', x + 262, y + 206, `16px ${MONO}`, AMBER);
  g.restore();
}

const LOG = [
  ['071:14:02', 'CDR', 'Houston, quick one. Is there a phone charger on the side?'],
  ['071:14:09', 'CAP', 'Say again?'],
  ['071:14:12', 'CDR', 'White one. By the kettle.'],
  ['071:15:40', 'CAP', 'We have eyes on a charger.'],
  ['071:15:44', 'CDR', 'Copy. That is ours.'],
  ['071:15:58', 'LMP', 'I did ask, before we left.'],
  ['071:16:03', 'CDR', 'You did ask.'],
  ['071:18:21', 'CAP', 'Flight says you can turn round if you do it now.'],
  ['071:18:30', 'CDR', 'Turning round.'],
];

/** Paints the whole site onto a 1600 x 1000 context. */
export function paintOrbit(g) {
  section(g, 'header', (x, y, w, h) => {
    panel(g, x, y, w, h);
    box(g, 34, 28, 420, 64, ENGRAVED);
    fitted(g, 'ORBIT DESK', 54, 76, 250, 44, '800', HEAD, '#e9f0ec');
    text(g, 'STATION 4', 436, 56, `bold 15px ${HEAD}`, AMBER, 'right');
    text(g, 'DO NOT LEAN', 436, 78, `bold 15px ${HEAD}`, AMBER, 'right');
    const b = CONFIG.searchBar;
    box(g, b.x, b.y, b.w, b.h, '#4b5e55', 10);
    box(g, b.x + 6, b.y + 6, b.w - 12, b.h - 12, '#f2f1e6', 5);
    text(g, 'SEARCH SKY', b.x + 26, b.y + 48, `22px ${MONO}`, '#4d5f56');
    box(g, b.x + 158, b.y + 28, 12, 25, '#4d5f56');
    lamp(g, b.x + b.w - 116, b.y + 14, 98, 52, 'FIND', AMBER);
    screen(g, 1136, 32, 214, 56);
    text(g, '071:18:34', 1243, 73, `bold 36px ${MONO}`, AMBER, 'center');
    toggle(g, 1408, 48, 'LIGHTS', true);
    toggle(g, 1478, 48, 'FAN', false);
    toggle(g, 1546, 48, 'FAN 2', true);
  });

  section(g, 'hero', (x, y, w, h) => {
    panel(g, x, y, w, h);
    screen(g, 42, 158, 440, 220);
    ['ROCKET TURNS', 'BACK FOR PHONE', 'CHARGER'].forEach((words, i) => fitted(g, words, 64, 206 + i * 46, 396, 44, 'bold', MONO, AMBER));
    text(g, 'CREW SAFE. BATTERY 4%.', 64, 356, `20px ${MONO}`, CYAN);
    ['GO', 'GO', 'NO GO', 'KETTLE'].forEach((words, i) => lamp(g, 40 + i * 112, 396, 100, 36, words, [CYAN, CYAN, '#ff8a75', AMBER][i]));
    plot(g, 526, 158, 534, 236);
    label(g, 'TRAJECTORY, NOT TO SCALE, NOT BY MUCH', 793, 426, 'center');
  });

  section(g, 'article', (x, y, w, h) => {
    panel(g, x, y, w, h);
    box(g, 40, 474, 1020, 18, ENGRAVED, 8);
    // Fanfold paper, striped so the eye does not lose its place.
    box(g, 60, 482, 980, 382, '#fbfcf7');
    for (let i = 0; i < 9; i += 2) box(g, 60, 532 + i * 36, 980, 36, '#d6ebda');
    for (let i = 0; i < 16; i++) blob(g, DARK_METAL, [74, 496 + i * 24, 5], [1026, 496 + i * 24, 5]);
    text(g, 'AIR TO GROUND, DAY 3', 104, 518, `bold 22px ${MONO}`, ENGRAVED);
    text(g, 'PAGE 212', 996, 518, `20px ${MONO}`, ENGRAVED, 'right');
    LOG.forEach(([time, who, words], i) => {
      const at = 557 + i * 36;
      text(g, time, 104, at, `20px ${MONO}`, '#5a6f64');
      text(g, who, 226, at, `bold 20px ${MONO}`, ENGRAVED);
      fitted(g, words, 290, at, 706, 21, '', MONO, ENGRAVED);
    });
  });

  section(g, 'sidebar', (x, y, w, h) => {
    panel(g, x, y, w, h);
    dial(g, 1190, 212, 54, 'FUEL', 0.55);
    dial(g, 1350, 212, 54, 'TEA', 0.12);
    dial(g, 1510, 212, 54, 'NERVES', 0.9);
    screen(g, 1140, 318, 420, 164);
    text(g, 'PULSE, COMMANDER', 1156, 344, `16px ${MONO}`, CYAN);
    const beats = [];
    for (let i = 0; i < 6; i++) {
      const at = 1140 + i * 70;
      beats.push([at, 420], [at + 26, 420], [at + 33, 408], [at + 40, 420], [at + 46, i === 4 ? 352 : 376], [at + 53, 446], [at + 59, 420]);
    }
    line(g, AMBER, 3, ...beats, [1560, 420]);
    text(g, 'ASKED ABOUT CHARGER', 1544, 470, `16px ${MONO}`, CYAN, 'right');
    ['CABIN/PRESSURE', 'DOOR', 'OTHER/DOOR', 'ANTENNA', 'COFFEE', 'HORN', 'SPARE', 'SPARE', 'DO NOT/PRESS'].forEach((words, i) => {
      lamp(g, 1134 + (i % 3) * 146, 514 + Math.floor(i / 3) * 74, 140, 64, words, [CYAN, '#dfe8e2', '#dfe8e2', '#dfe8e2', AMBER, '#dfe8e2', '#dfe8e2', '#dfe8e2', '#ff8a75'][i]);
    });
    box(g, 1136, 752, 430, 96, '#f4ecb4');
    text(g, 'Night shift: the red one is only the', 1154, 784, `18px ${HEAD}`, ENGRAVED);
    text(g, 'lights in the car park. Please stop', 1154, 808, `18px ${HEAD}`, ENGRAVED);
    text(g, 'reporting it as a star.   Dave', 1154, 832, `18px ${HEAD}`, ENGRAVED);
  });

  section(g, 'footer', (x, y, w, h) => {
    panel(g, x, y, w, h);
    for (let i = 0; i < 8; i++) {
      blob(g, '#4b5e55', [70 + i * 52, 930, 17]);
      blob(g, '#22332c', [70 + i * 52, 930, 9]);
    }
    line(g, RED, 8, [122, 930], [150, 968], [250, 968], [278, 930]);
    label(g, 'PATCH PANEL', 252, 906 - 4, 'center', 14);
    ['Star map', 'Shift rota', 'Lost property', 'Fire exit'].forEach((link, i) => {
      box(g, 520 + i * 146, 914, 134, 50, ENGRAVED);
      text(g, link, 587 + i * 146, 945, `bold 16px ${HEAD}`, '#e9f0ec', 'center');
    });
    screen(g, 1140, 912, 300, 54);
    text(g, 'NEXT PASS 04:12', 1290, 947, `bold 24px ${MONO}`, CYAN, 'center');
    blob(g, '#4b5e55', [1512, 938, 34]);
    blob(g, RED, [1512, 938, 26]);
    text(g, 'STOP', 1512, 943, `bold 15px ${HEAD}`, '#fff', 'center');
  });
}
