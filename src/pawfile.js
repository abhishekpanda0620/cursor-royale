// Pawfile Social: a pet network somebody built in 2004 and nobody has dared to touch.

import { CONFIG } from './rules.js';
import { HEAD, blob, box, ellipse, fade, fitted, line, outline, para, section, shape, text } from './paint.js';

const VERDANA = 'Verdana, Tahoma, Geneva, "DejaVu Sans", sans-serif';
const NAVY = '#33418f';
const BAR = '#6c83c9';
const PALE = '#dfe6f7';
const PINK = '#d6237e';
const LINK = '#1a2fd0';
const GREEN = '#2f9e44';
const INK = '#1c2035';

function cat(g) {
  box(g, 0, 392, 1100, 60, '#c98a6a');
  blob(g, 'rgb(255 255 255 / 0.3)', [640, 190, 44], [1030, 210, 58]);
  ellipse(g, 822, 440, 170, 118, '#f0933e');
  shape(g, '#f0933e', [736, 222], [742, 140], [806, 190]);
  shape(g, '#f0933e', [908, 222], [902, 140], [838, 190]);
  shape(g, '#ffc6b0', [750, 204], [753, 160], [790, 190]);
  shape(g, '#ffc6b0', [894, 204], [891, 160], [854, 190]);
  ellipse(g, 822, 256, 100, 84, '#f7a24f');
  for (const x of [804, 822, 840]) box(g, x - 4, 174, 8, 34, '#d9742a', 4);
  for (const x of [784, 860]) {
    ellipse(g, x, 252, 17, 20, '#fdf6ee');
    ellipse(g, x + 2, 256, 9, 14, '#1c2b22');
    blob(g, '#ffffff', [x + 5, 250, 4]);
  }
  ellipse(g, 822, 296, 34, 22, '#fff1e2');
  shape(g, '#e0647a', [813, 284], [831, 284], [822, 294]);
  g.lineWidth = 3;
  g.strokeStyle = '#8a4a22';
  for (const side of [-1, 1]) {
    for (const dy of [-6, 6]) {
      g.beginPath();
      g.moveTo(822 + side * 36, 294 + dy / 2);
      g.lineTo(822 + side * 106, 290 + dy * 2);
      g.stroke();
    }
  }
  box(g, 700, 330, 244, 92, '#39435c', 12);
  box(g, 676, 416, 292, 14, '#232b3f', 7);
  blob(g, '#8fd0ee', [822, 376, 14]);
  ellipse(g, 732, 420, 34, 17, '#f7a24f');
  ellipse(g, 912, 420, 34, 17, '#f7a24f');
}

/** Printed at a quarter of its size and blown up again, like a 2004 webcam. */
function webcam(g, x, y, w, h) {
  const CELL = 4;
  const small = document.createElement('canvas');
  small.width = Math.ceil(w / CELL);
  small.height = Math.ceil(h / CELL);
  const s = small.getContext('2d');
  s.scale(1 / CELL, 1 / CELL);
  s.translate(-600, -134);
  box(s, 560, 100, 560, 400, fade(s, 0, 134, 0, 420, '#5c8f96', '#b9c9a4'));
  cat(s);
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(small, x, y, w, h);
  g.restore();
  small.width = 0; // hand the pixels back at once
  text(g, '12/11/2004  02:14 AM', x + w - 12, y + h - 12, `bold 18px ${VERDANA}`, '#ffd23c', 'right');
}

/** A box with raised edges and a blue title bar. */
function panel(g, title, x, y, w, h, bar = BAR) {
  box(g, x, y, w, h, '#fff');
  outline(g, x + 1, y + 1, w - 2, h - 2, NAVY, 2);
  box(g, x + 2, y + 2, w - 4, 30, bar);
  box(g, x + 2, y + 2, w - 4, 2, 'rgb(255 255 255 / 0.5)');
  text(g, title, x + 12, y + 23, `bold 16px ${VERDANA}`, '#fff');
}

function link(g, str, x, y, size = 16) {
  text(g, str, x, y, `${size}px ${VERDANA}`, LINK);
  const w = g.measureText(str).width;
  box(g, x, y + 3, w, 1.5, LINK);
  return w;
}

/** A square photo of a friend: [background, fur, ears]. */
function friend(g, x, y, s, [back, fur, ears]) {
  g.save();
  g.translate(x, y);
  g.scale(s / 80, s / 80);
  g.beginPath();
  g.rect(0, 0, 80, 80);
  g.clip();
  box(g, 0, 0, 80, 80, back);
  if (ears === 'up') { shape(g, fur, [18, 40], [20, 10], [40, 28]); shape(g, fur, [62, 40], [60, 10], [40, 28]); }
  if (ears === 'round') blob(g, fur, [21, 24, 11], [59, 24, 11]);
  if (ears === 'fin') { shape(g, fur, [40, 20], [60, 8], [58, 34]); shape(g, fur, [66, 46], [80, 30], [80, 64]); }
  if (ears === 'neck') box(g, 30, 34, 22, 50, fur);
  ellipse(g, 40, 46, ears === 'neck' ? 20 : 27, ears === 'neck' ? 17 : 24, fur);
  if (ears === 'down') { ellipse(g, 14, 44, 9, 20, '#4a3020'); ellipse(g, 66, 44, 9, 20, '#4a3020'); }
  blob(g, '#fff', [31, 41, 5.5], [49, 41, 5.5]);
  blob(g, INK, [32, 42, 3], [48, 42, 3]);
  if (ears === 'neck') shape(g, '#f08a1d', [32, 50], [48, 50], [40, 62]);
  else ellipse(g, 40, 53, 5, 3.5, INK);
  outline(g, 1, 1, 78, 78, NAVY, 2);
  g.restore();
}

const FRIENDS = [
  ['Rex', ['#bfe0f5', '#b07a48', 'down']], ['Mittens', ['#f7cfe0', '#55586a', 'up']], ['Nibbles', ['#fff0b8', '#dba765', 'round']], ['Kevin', ['#cfeccb', '#f4f4f0', 'neck']],
  ['Bubbles', ['#9ed3f0', '#f08a1d', 'fin']], ['Duke', ['#e7d7c4', '#7a5638', 'down']], ['Soot', ['#e3d7f5', '#2b2c38', 'up']], ['Slow Jim', ['#e4efc2', '#6f9a4c', 'plain']],
];

const COMMENTS = [
  ['Rex', '2 minutes ago', 'WHAT IS THAT NOISE OUTSIDE'],
  ['Rex', '1 minute ago', 'it was a leaf'],
  ['Kevin', 'just now', 'I know where you live. It is the same pond.'],
];

function wallpaper(g, x, y, w, h) {
  box(g, x, y, w, h, '#a9b9e6');
  for (let row = 0; row * 60 < h + 60; row++) {
    for (let at = (row % 2) * 45; at < w; at += 90) {
      const [px, py] = [x + at + 20, y + row * 60 + 26];
      blob(g, '#9aabdc', [px, py, 9], [px - 11, py - 10, 4], [px - 4, py - 15, 4], [px + 5, py - 15, 4], [px + 12, py - 9, 4]);
    }
  }
}

/** Paints the whole site onto a 1600 x 1000 context. */
export function paintPawfile(g) {
  section(g, 'header', (x, y, w, h) => {
    box(g, x, y, w, h, NAVY);
    box(g, x, 114, w, 6, PINK);
    fitted(g, 'pawfile', 30, 72, 250, 62, 'bold italic', VERDANA, '#fff');
    text(g, 'a place for paws', 34, 98, `16px ${VERDANA}`, '#c3cdf0');
    text(g, 'BETA', 300, 44, `bold 16px ${VERDANA}`, '#ffd23c');
    const b = CONFIG.searchBar;
    box(g, b.x, b.y, b.w, b.h, PALE);
    outline(g, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, '#fff', 3);
    box(g, b.x + 18, b.y + 18, 420, 44, '#fff');
    line(g, '#7d86a8', 3, [b.x + 19, b.y + 62], [b.x + 19, b.y + 19], [b.x + 438, b.y + 19]);
    text(g, 'name, breed or smell', b.x + 34, b.y + 47, `18px ${VERDANA}`, '#69708c');
    box(g, b.x + 454, b.y + 18, 128, 44, '#d5d5d5');
    line(g, '#fff', 3, [b.x + 455, b.y + 61], [b.x + 455, b.y + 19], [b.x + 581, b.y + 19]);
    line(g, '#7b7b7b', 3, [b.x + 455, b.y + 61], [b.x + 581, b.y + 61], [b.x + 581, b.y + 19]);
    text(g, 'Sniff!', b.x + 518, b.y + 47, `bold 18px ${VERDANA}`, '#111', 'center');
    text(g, 'Hello, Guest!', 1130, 52, `bold 18px ${VERDANA}`, '#fff');
    text(g, 'You have 1 new bark', 1130, 80, `16px ${VERDANA}`, '#ffd23c');
    text(g, 'Home | Mail | Log out', 1570, 66, `16px ${VERDANA}`, '#fff', 'right');
  });

  section(g, 'hero', (x, y, w, h) => {
    wallpaper(g, x, y, w, h);
    panel(g, 'Biscuit’s profile', 24, 138, 1052, 298);
    fitted(g, '~*~ BiScUiT ~*~', 46, 220, 500, 46, 'bold', VERDANA, PINK);
    [['Status', 'Asleep'], ['Mood', 'warm'], ['Here for', 'the radiator'], ['Job', 'Head of IT (sat on it)'], ['Song', 'Can opener, extended mix']].forEach(([key, value], i) => {
      const at = 240 + i * 35;
      box(g, 46, at, 130, 31, '#b9c6ee');
      box(g, 180, at, 380, 31, PALE);
      text(g, key, 56, at + 22, `bold 16px ${VERDANA}`, NAVY);
      text(g, value, 192, at + 22, `16px ${VERDANA}`, INK);
    });
    webcam(g, 600, 180, 456, 240);
    outline(g, 600, 180, 456, 240, NAVY, 3);
  });

  section(g, 'article', (x, y, w, h) => {
    wallpaper(g, x, y, w, h);
    panel(g, 'Biscuit’s top 8 (Duke, you know what you did)', 24, 462, 496, 404);
    FRIENDS.forEach(([name, look], i) => {
      const fx = 46 + (i % 4) * 116;
      const fy = 510 + Math.floor(i / 4) * 174;
      friend(g, fx, fy, 104, look);
      text(g, name, fx + 52, fy + 130, `bold 16px ${VERDANA}`, LINK, 'center');
    });
    panel(g, 'Comments (3 of 3, all Rex and a goose)', 540, 462, 536, 404, PINK);
    COMMENTS.forEach(([who, when, words], i) => {
      const at = 510 + i * 100;
      box(g, 554, at - 6, 508, 92, i % 2 ? '#fff' : '#fbe6f1');
      friend(g, 564, at, 76, FRIENDS.find(([name]) => name === who)[1]);
      const used = link(g, who, 656, at + 20);
      text(g, when, 668 + used, at + 20, `15px ${VERDANA}`, '#69708c');
      para(g, words, 656, at + 46, 396, 23, `17px ${VERDANA}`, INK);
    });
    link(g, 'Add a comment', 564, 844);
    link(g, 'Report the goose', 720, 844);
  });

  section(g, 'sidebar', (x, y, w, h) => {
    wallpaper(g, x, y, w, h);
    panel(g, 'Biscuit’s blog', 1120, 138, 456, 230);
    text(g, 'replied all', 1140, 200, `bold 22px ${VERDANA}`, PINK);
    para(g, 'today i walked on the keyboard and 4,000 people wrote back. they are all very upset. i have gone to sit in the box.', 1140, 230, 416, 25, `17px ${VERDANA}`, INK);
    link(g, '212 purrs', 1140, 350);
    panel(g, 'Poll: who is a good boy?', 1120, 384, 456, 176, GREEN);
    [['me', 0.97], ['also me', 0.72], ['the cat', 0.03]].forEach(([name, share], i) => {
      const at = 446 + i * 36;
      outline(g, 1140, at - 14, 16, 16, INK, 2, 8);
      if (!i) blob(g, INK, [1148, at - 6, 4]);
      text(g, name, 1168, at, `16px ${VERDANA}`, INK);
      box(g, 1260, at - 14, 290, 18, PALE);
      box(g, 1260, at - 14, 290 * share, 18, GREEN);
    });
    // Building work that began in 2004
    box(g, 1120, 576, 456, 74, '#ffd23c');
    for (let i = -1; i < 24; i++) {
      for (const at of [576, 636]) shape(g, '#1a1a1a', [1120 + i * 40, at + 14], [1134 + i * 40, at], [1154 + i * 40, at], [1140 + i * 40, at + 14]);
    }
    box(g, 1100, 570, 20, 90, '#a9b9e6');
    box(g, 1576, 570, 24, 90, '#a9b9e6');
    text(g, 'DOG SECTION UNDER CONSTRUCTION', 1348, 620, `bold 18px ${HEAD}`, '#1a1a1a', 'center');
    panel(g, 'Visitor number', 1120, 666, 220, 108);
    [...'0041207'].forEach((digit, i) => {
      box(g, 1136 + i * 27, 712, 25, 40, '#111');
      text(g, digit, 1148 + i * 27, 741, `bold 26px ${VERDANA}`, '#ff5a4a', 'center');
    });
    panel(g, 'Online now', 1356, 666, 220, 108);
    text(g, '3 dogs, 1 goose', 1372, 726, `16px ${VERDANA}`, INK);
    text(g, '0 cats (they say)', 1372, 752, `16px ${VERDANA}`, INK);
    box(g, 1120, 790, 456, 72, '#fff');
    outline(g, 1121, 791, 454, 70, NAVY, 2);
    text(g, 'The Good Pet Webring', 1348, 818, `bold 17px ${VERDANA}`, NAVY, 'center');
    link(g, 'previous', 1150, 846);
    link(g, 'random', 1318, 846);
    link(g, 'next', 1498, 846);
  });

  section(g, 'footer', (x, y, w, h) => {
    box(g, x, y, w, h, PALE);
    box(g, x, y, w, 4, NAVY);
    text(g, 'Best viewed in 800 x 600, from the floor', 30, 934, `17px ${VERDANA}`, INK);
    text(g, '© 2004 Pawfile. Made by Darren', 30, 962, `16px ${VERDANA}`, '#59607d');
    ['Treats', 'The vet', 'Lost balls', 'Tell Darren'].reduce((at, name) => at + link(g, name, at, 946, 17) + 30, 530);
    [['#1a1a1a', 'MADE WITH', 'NOTEPAD'], [PINK, 'I STOP FOR', 'SQUIRRELS'], [GREEN, '100% FUR', 'NO COOKIES'], [NAVY, 'SIGN THE', 'GUESTBOOK']].forEach(([back, one, two], i) => {
      const at = 1010 + i * 142;
      box(g, at, 914, 132, 48, back);
      outline(g, at + 2, 916, 128, 44, 'rgb(255 255 255 / 0.65)', 2);
      text(g, one, at + 66, 934, `bold 13px ${VERDANA}`, '#fff', 'center');
      text(g, two, at + 66, 952, `bold 14px ${VERDANA}`, '#ffd23c', 'center');
    });
  });
}
