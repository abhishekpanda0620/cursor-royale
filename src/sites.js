// The arena is a different website each match. The sections never move, because
// the rules depend on them: only what is printed on them changes.

import { CONFIG } from './rules.js';

const { w: W } = CONFIG.world;
export const HEAD = '"Inter Display", Inter, "Segoe UI Variable Display", "SF Pro Display", "Segoe UI", Ubuntu, "Helvetica Neue", Roboto, system-ui, sans-serif';
export const BODY = 'Inter, "Segoe UI", Ubuntu, "Helvetica Neue", Roboto, system-ui, sans-serif';
export const INK = '#141a23';
export const MUTED = '#5a6675';
export const PINE = '#0b6b5c';
export const MARIGOLD = '#f4b731';
export const SURFACE = '#f3f5f8';
const LINE = '#e3e7ed';
let blur = 1; // canvas shadows ignore scaling, so they need the page's scale

export function box(g, x, y, w, h, fill, radius = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.fill();
}

export function text(g, str, x, y, font, fill, align = 'left') {
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(str, x, y);
}

/** Draws wrapped text and returns the y of the line after it. */
export function para(g, str, x, y, width, lineHeight, font, fill) {
  g.font = font;
  let line = '';
  for (const word of str.split(' ')) {
    if (line && g.measureText(`${line} ${word}`).width > width) {
      text(g, line, x, y, font, fill);
      y += lineHeight;
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  text(g, line, x, y, font, fill);
  return y + lineHeight;
}

/** Tight, heavy headline. Returns the y of the line after it. */
function headline(g, str, x, y, width, size, fill, lineHeight = size * 1.12) {
  g.letterSpacing = `${-size * 0.022}px`;
  const next = para(g, str, x, y, width, lineHeight, `800 ${size}px ${HEAD}`, fill);
  g.letterSpacing = '0px';
  return next;
}

/** Rounded label. Returns its width. */
function pill(g, label, x, y, fill, colour) {
  g.font = `600 14px ${BODY}`;
  const w = g.measureText(label).width + 24;
  box(g, x, y, w, 28, fill, 14);
  text(g, label, x + 12, y + 19, g.font, colour);
  return w;
}

function card(g, x, y, w, h) {
  g.save();
  g.shadowColor = 'rgb(20 30 50 / 0.1)';
  g.shadowBlur = 18 * blur;
  g.shadowOffsetY = 4 * blur;
  box(g, x, y, w, h, '#ffffff', 18);
  g.restore();
}

function fade(g, x0, y0, x1, y1, ...stops) {
  const paint = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((colour, i) => paint.addColorStop(i / (stops.length - 1), colour));
  return paint;
}

function shape(g, fill, ...points) {
  g.fillStyle = fill;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.fill();
}

function blob(g, fill, ...circles) {
  g.fillStyle = fill;
  for (const [x, y, r] of circles) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

// ------------------------------------------------------------------ photos
// Each fills the right side of the main photo, from about x 540 to 1100.

function yacht(g) {
  blob(g, 'rgb(255 236 200 / 0.25)', [742, 300, 74]);
  blob(g, '#ffe9bf', [742, 300, 46]);
  blob(g, 'rgb(255 255 255 / 0.22)', [900, 170, 16], [924, 162, 23], [952, 171, 17], [520, 190, 14], [540, 183, 19], [562, 191, 13]);
  blob(g, '#6d6a8c', [120, 440, 130], [360, 450, 140], [640, 470, 140], [930, 460, 130], [1090, 450, 110]);
  blob(g, '#4d5c70', [30, 470, 130], [260, 480, 130], [820, 480, 130], [1040, 480, 120]);
  box(g, 0, 376, 1100, 80, '#3f6457');
  g.translate(456, 0);
  // House, lights on
  box(g, 40, 200, 230, 182, '#d9b79f');
  shape(g, '#b8937f', [220, 200], [270, 200], [270, 382], [220, 382]);
  box(g, 206, 142, 26, 50, '#6b4650');
  shape(g, '#7a3f47', [16, 206], [155, 134], [294, 206]);
  shape(g, '#5f3240', [155, 134], [294, 206], [226, 206]);
  for (const x of [66, 186]) {
    box(g, x - 8, 224, 78, 72, 'rgb(255 214 130 / 0.3)', 10);
    box(g, x, 232, 62, 56, '#fff4dc', 4);
    box(g, x + 5, 237, 24, 46, '#ffcf6e', 2);
    box(g, x + 33, 237, 24, 46, '#ffc354', 2);
  }
  box(g, 128, 298, 54, 84, '#1f5a51', 6);
  box(g, 137, 308, 36, 24, '#ffcf6e', 4);
  blob(g, '#2f5146', [52, 376, 20], [80, 380, 17], [106, 383, 13], [212, 380, 17], [240, 377, 20]);
  shape(g, '#7c8494', [250, 382], [612, 382], [660, 450], [190, 450]);
  // Yacht on its trailer
  shape(g, 'rgb(0 0 0 / 0.28)', [300, 420], [610, 420], [630, 434], [280, 434]);
  blob(g, '#1b222c', [400, 414, 15], [470, 414, 15]);
  blob(g, '#98a3af', [400, 414, 6], [470, 414, 6]);
  shape(g, '#fdf6ee', [284, 322], [628, 306], [564, 408], [336, 408]);
  shape(g, '#d9cdd0', [318, 380], [582, 380], [564, 408], [336, 408]);
  shape(g, '#13a08a', [290, 334], [620, 320], [612, 334], [298, 347]);
  box(g, 372, 262, 146, 58, '#f4e9e2', [18, 12, 0, 0]);
  for (const x of [386, 430, 474]) box(g, x, 274, 34, 24, '#33506e', 7);
  box(g, 520, 152, 6, 162, '#453a45');
  shape(g, MARIGOLD, [528, 154], [596, 178], [528, 202]);
  text(g, 'Consent', 548, 367, `italic 700 20px ${HEAD}`, PINE, 'right');
  g.translate(-456, 0);
}

function ellipse(g, x, y, rx, ry, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function pancakes(g) {
  blob(g, 'rgb(255 255 255 / 0.16)', [1010, 170, 60], [620, 210, 44], [930, 150, 26]);
  box(g, 0, 376, 1100, 80, '#8a4a3a');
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

function livingRoom(g) {
  box(g, 0, 388, 1100, 70, '#b98a63');
  box(g, 600, 152, 150, 130, '#fdf6ee', 8);
  box(g, 610, 162, 130, 110, fade(g, 0, 162, 0, 272, '#8fd0ee', '#d8f0f6'), 4);
  box(g, 672, 162, 6, 110, '#fdf6ee');
  blob(g, 'rgb(255 226 150 / 0.32)', [1010, 226, 92]);
  box(g, 1006, 240, 8, 154, '#3a3f4d');
  shape(g, '#ffd66b', [976, 190], [1044, 190], [1066, 246], [954, 246]);
  ellipse(g, 1010, 398, 38, 8, '#3a3f4d');
  ellipse(g, 790, 416, 240, 20, '#e6c9ab');
  box(g, 640, 264, 296, 110, '#e8604c', 26);
  box(g, 652, 280, 132, 74, '#f27a63', 16);
  box(g, 792, 280, 132, 74, '#f27a63', 16);
  box(g, 614, 308, 58, 84, '#d14f3d', 22);
  box(g, 904, 308, 58, 84, '#d14f3d', 22);
  box(g, 650, 344, 276, 48, '#d95843', 12);
  box(g, 642, 390, 12, 20, '#3a3f4d', 3);
  box(g, 922, 390, 12, 20, '#3a3f4d', 3);
  g.save();
  g.translate(706, 320);
  g.rotate(-0.2);
  box(g, -28, -28, 56, 56, MARIGOLD, 12);
  g.restore();
  for (const [dx, dy] of [[-34, -52], [-12, -74], [14, -70], [34, -46]]) {
    shape(g, '#2f7d5b', [565, 356], [565 + dx - 12, 356 + dy + 14], [565 + dx, 356 + dy - 22], [565 + dx + 12, 356 + dy + 14]);
  }
  shape(g, '#fdf6ee', [540, 352], [590, 352], [582, 400], [548, 400]);
}

function rocket(g) {
  for (let i = 0; i < 90; i++) {
    blob(g, `rgb(255 255 255 / ${0.25 + ((i * 37) % 60) / 100})`, [(i * 197) % 1100, 120 + ((i * 89) % 330), 1 + (i % 3) * 0.7]);
  }
  blob(g, 'rgb(120 150 255 / 0.14)', [900, 300, 175]);
  blob(g, fade(g, 780, 180, 1010, 420, '#ffc48a', '#e0628c', '#5a2f8f'), [900, 300, 122]);
  g.save();
  g.beginPath();
  g.arc(900, 300, 122, 0, Math.PI * 2);
  g.clip();
  for (const [y, h] of [[222, 16], [262, 26], [318, 14], [352, 30]]) box(g, 770, y, 260, h, 'rgb(255 255 255 / 0.14)', 8);
  g.restore();
  g.lineWidth = 13;
  g.strokeStyle = 'rgb(255 226 190 / 0.75)';
  g.beginPath();
  g.ellipse(900, 300, 196, 42, -0.28, -0.25, Math.PI + 0.25);
  g.stroke();
  blob(g, '#c9d2ee', [1046, 172, 23]);
  blob(g, '#a7b3d8', [1040, 166, 5], [1053, 178, 4]);
  g.save();
  g.translate(655, 270);
  g.rotate(0.62);
  shape(g, '#ffb03a', [-16, 66], [16, 66], [0, 128]);
  shape(g, '#fff0b8', [-8, 66], [8, 66], [0, 98]);
  shape(g, '#e2453c', [-24, 28], [-48, 72], [-20, 62]);
  shape(g, '#e2453c', [24, 28], [48, 72], [20, 62]);
  ellipse(g, 0, 8, 28, 68, '#f7f8fc');
  shape(g, '#e2453c', [-20, -40], [0, -70], [20, -40]);
  blob(g, '#33406f', [0, -8, 14]);
  blob(g, '#8fd0ee', [0, -8, 9]);
  g.restore();
}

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

// ------------------------------------------------------------------- sites

/*
 * layout: 'story' is one article beside three smaller ones, 'flipped' is its
 * mirror image, 'grid' is four cards. A thumb is an emoji, or a number for a
 * hand-drawn one.
 */
export const SITES = [
  {
    url: 'scrollfordgazette.example',
    twist: { id: 'news', name: 'Breaking news', text: 'Breaking news: every 15 seconds, three weapons drop at once.' },
    name: ['Scrollford', 'Gazette'],
    colours: ['#13a08a', PINE],
    nav: ['News', 'Ducks', 'Parking'],
    search: 'Search 140 years of parking disputes',
    aside: ['11°', 'Drizzle, sulking', '🌧️'],
    button: 'Subscribe',
    layout: 'story',
    sidebar: ['list', 'ad', 'poll'],
    hero: {
      photo: yacht, sky: ['#27406f', '#8c6a94', '#f0a07c', '#ffd8a3'], shade: '13 20 36',
      tag: 'Local', meta: '3 min read',
      title: 'Man clicks “Accept all”, now owns a yacht',
      text: 'It arrived overnight with a note: “Thank you for your preferences.”',
    },
    article: {
      tag: 'Technology', title: 'Cursor idle for nine minutes was “just thinking”',
      author: 'Paige Turner', role: 'Pointer correspondent, 4 seconds ago',
      text: 'The arrow was found motionless above a “Continue” button on Mill Lane. “I had a plan,” it told reporters. “Then the page moved.”',
      quote: '“It blinked once. We think it was a yes.”', by: 'A nearby scrollbar',
    },
    cards: [
      ['Roundabout wins best newcomer', 'Travel', 0, ['#ff9f7a', '#e2577d']],
      ['Duck pond drained, ducks “fine”', 'Ducks', 1, ['#6cc5f0', '#3a7bd5']],
      ['Clock tower now an hour ahead of its rivals', 'Culture', 2, ['#a592f5', '#5b4bc4']],
    ],
    list: {
      title: 'Trending',
      items: [
        ['Pigeon elected to council, turnout “crumbs”', '12k reading'],
        ['Wi-Fi password changed, family meets', '9k reading'],
        ['Printer admits it was never out of cyan', '7k reading'],
        ['Last bun sold, town enters mourning', '5k reading'],
      ],
    },
    ad: { title: 'Hot printers near you want ink', button: 'Feed them', art: '🖨️', colours: ['#2b2f77', '#7b3fa8', '#d65a8b'] },
    poll: { title: 'Is this page getting smaller?', options: [['Yes', 62], ['Help', 38]] },
    footer: { line: 'Recycled opinions since 1884', links: ['About us', 'About you', 'Complaints', 'Cookies (oat)'], sign: 'Email, for eleven newsletters a day' },
  },
  {
    url: 'crumbly.example',
    twist: { id: 'syrup', name: 'Syrup spill', text: 'Syrup spill: the sticky puddles halve your speed. Go around them.' },
    name: ['Crumbly', 'Recipes'],
    colours: ['#f0655a', '#b3264a'],
    nav: ['Bakes', 'Soups', 'Regrets'],
    search: 'Search by what is going off in the fridge',
    aside: ['180°', 'Fan, or give up', '🍳'],
    button: 'Save recipe',
    layout: 'grid',
    sidebar: ['ad', 'list', 'poll'],
    hero: {
      photo: pancakes, sky: ['#d9546b', '#f08a6a', '#f8c08a'], shade: '74 16 34',
      tag: 'Breakfast', meta: '10 minutes, or 90',
      title: 'Pancakes, after a 4,000 word story about my gran',
      text: 'Scroll past the lighthouse, the divorce and the dog to reach the flour.',
    },
    article: { title: 'Popular with people who own a whisk' },
    cards: [
      ['Soup that is technically tea', '20 min', '🍲', ['#ffd29a', '#f0925a']],
      ['One pan dinner, nine bowls to wash', '45 min', '🍝', ['#ffb3a8', '#e2577d']],
      ['Toast, reimagined as warm bread', '3 min', '🍞', ['#ffe3a3', '#e8ab3f']],
      ['Salad for people watching', '5 min', '🥗', ['#c6ecb0', '#5fae6a']],
    ],
    list: {
      title: 'Top comments',
      items: [
        ['“Swapped eggs for gravel. One star.”', 'Brenda, home cook'],
        ['“Made this without making it. Lovely.”', 'Colin, optimist'],
        ['“Where is the recipe?”', '4,112 people agree'],
        ['“My husband is also a pancake now.”', 'Anonymous'],
      ],
    },
    ad: { title: 'A pan that finally respects you', button: 'Meet it', art: '🍳', colours: ['#17554d', '#2f8f74', '#9ccf6a'] },
    poll: { title: 'How much garlic is enough?', options: [['More', 91], ['Even more', 9]] },
    footer: { line: 'Measured with the heart', links: ['Conversions', 'Substitutes', 'Apologies', 'Crumbs'], sign: 'Email, for a daily casserole' },
  },
  {
    url: 'basketcase.example',
    twist: { id: 'sofas', name: 'Sliding sofas', text: 'Sliding sofas: stand on one and it carries you along.' },
    name: ['Basket', 'Case'],
    colours: ['#4a6cf7', '#2a2f9e'],
    nav: ['Sofas', 'Lamps', 'Bin'],
    search: 'Search for something you do not need',
    aside: ['1 item', 'It misses you', '🛒'],
    button: 'Check out',
    layout: 'grid',
    sidebar: ['poll', 'ad', 'list'],
    hero: {
      photo: livingRoom, sky: ['#6d8fd8', '#a9bfe8', '#f3dcc4'], shade: '22 26 78',
      tag: 'Sale', meta: 'Ends in 4 minutes, every 4 minutes',
      title: 'The sofa you looked at once in 2019',
      text: 'It has followed you across eleven websites. Take it home.',
    },
    article: { title: 'Because you bought one, here are forty more' },
    cards: [
      ['Lamp, slightly judgemental', '£39', '💡', ['#ffe59a', '#f0b13a']],
      ['Chair for coats, not sitting', '£85', '🪑', ['#ffc4a3', '#d9774a']],
      ['Left sock, right sock sold out', '£4', '🧦', ['#b9e3f7', '#4f8fd6']],
      ['Plant, already dying', '£12', '🪴', ['#c9eeb8', '#58a86c']],
    ],
    list: {
      title: 'Reviews',
      items: [
        ['“Arrived as described: eventually.”', 'Verified sigh'],
        ['“The box is excellent.”', 'A cat'],
        ['“Bought it twice by accident.”', 'Verified thumb'],
        ['“Still assembling. Send food.”', 'Day 11'],
      ],
    },
    ad: { title: 'Pay in 900 easy instalments', button: 'Oh no', art: '💳', colours: ['#0f3d3a', '#1b7a6b', '#79c98a'] },
    poll: { title: 'Do you need another mug?', options: [['Yes', 88], ['Obviously', 12]] },
    footer: { line: 'Free returns, to sender', links: ['Track parcel', 'Lose parcel', 'Refunds', 'Sofas'], sign: 'Email, for 10% off regret' },
  },
  {
    url: 'orbitdesk.example',
    twist: { id: 'gravity', name: 'Low gravity', text: 'Low gravity: arrows drift. Turn early, or you slide past.' },
    name: ['Orbit', 'Desk'],
    colours: ['#8a5cf6', '#3b1f8f'],
    nav: ['Moons', 'Rovers', 'Doom'],
    search: 'Search the observable universe',
    aside: ['-270°', 'Clear, forever', '🔭'],
    button: 'Launch',
    layout: 'flipped',
    sidebar: ['list', 'poll', 'ad'],
    hero: {
      photo: rocket, sky: ['#0d1033', '#2a1d63', '#5a2f7d'], shade: '9 10 38',
      tag: 'Launch', meta: 'T minus a while',
      title: 'Rocket turns back, forgot its phone charger',
      text: 'Mission control confirms it was “on the side, by the kettle”.',
    },
    article: {
      tag: 'Planets', title: 'New planet found, asks not to be told about Earth',
      author: 'Luna Module', role: 'Orbit reporter, 8 light minutes ago',
      text: 'The world, slightly larger than expected, has already changed its number. Scientists will keep waving until it makes eye contact.',
      quote: '“We come in peace. It said it was busy.”', by: 'A tired antenna',
    },
    cards: [
      ['Black hole reviews its first restaurant', 'Deep space', '🕳️', ['#6a5bd6', '#241a5c']],
      ['Moon to be cleaned, then hung straight', 'Moons', '🌙', ['#8fa3d9', '#3d4c8f']],
      ['Alien tourists rate us “two of five arms”', 'Visitors', '👽', ['#a5e8b0', '#3f9a76']],
    ],
    list: {
      title: 'Seen tonight',
      items: [
        ['A star, possibly a plane', 'North-ish'],
        ['A plane, definitely a plane', 'Over the shops'],
        ['Something Dave says is Venus', 'Above Dave'],
        ['The neighbours, waving back', 'Eye level'],
      ],
    },
    ad: { title: 'Own a crater. Garage included', button: 'Move in', art: '🪐', colours: ['#7a2f1c', '#d9653f', '#f7b25a'] },
    poll: { title: 'Are we alone?', options: [['Hope so', 57], ['Who asked?', 43]] },
    footer: { line: 'Looking up so you need not', links: ['Star map', 'Lost socks', 'Gravity', 'Contact (us)'], sign: 'Email, delivered at light speed' },
  },
  {
    url: 'pawfile.example',
    twist: { id: 'cat', name: 'Office cat', text: 'Office cat: when you see its paw, move. It swats arrows up or down, even off the page.' },
    name: ['Pawfile', 'Social'],
    colours: ['#f59331', '#c2541b'],
    nav: ['Cats', 'Dogs', 'Other'],
    search: 'Search good boys, sort by goodest',
    aside: ['9 lives', '3 remaining', '🐾'],
    button: 'Follow',
    layout: 'flipped',
    sidebar: ['ad', 'poll', 'list'],
    hero: {
      photo: cat, sky: ['#3f9a93', '#8accb4', '#f7e3b8'], shade: '10 52 54',
      tag: 'Pinned', meta: '2.1m purrs',
      title: 'Local cat replies all, brings down company',
      text: '“I sat where it was warm,” says Biscuit, now head of IT.',
    },
    article: {
      tag: 'Dogs', title: 'Dog hears word that sounds like walk, packs a bag',
      author: 'Barkley Woof', role: 'Senior sniffer, posted from under a table',
      text: 'The word was “chalk”. Family members have apologised, but the lead is out, the shoes are on, and there is no going back now.',
      quote: '“I have been good for eleven minutes.”', by: 'The dog, at the door',
    },
    cards: [
      ['Hamster finishes marathon, still in cage', 'Sport', '🐹', ['#ffd9a8', '#e8964a']],
      ['Goldfish celebrates anniversary, again', 'Family', '🐠', ['#9fdcf5', '#3f8fd0']],
      ['Tortoise recalls 1911 “like it was Tuesday”', 'History', '🐢', ['#bfe8a8', '#5c9e58']],
    ],
    list: {
      title: 'Who to follow',
      items: [
        ['Sir Barks-a-Lot', 'Follows the postman'],
        ['Duchess Mittens', 'Will not follow back'],
        ['Kevin, a goose', 'Already following you'],
        ['Slow Lorraine', 'Joined, eventually'],
      ],
    },
    ad: { title: 'A box, for the cat who has it all', button: 'If I fits', art: '📦', colours: ['#2b2f77', '#4a6cf7', '#7fd0f0'] },
    poll: { title: 'Who is a good boy?', options: [['Me', 99], ['The cat', 1]] },
    footer: { line: 'No humans verified', links: ['Treats', 'Vet (no)', 'Lost balls', 'Privacy flap'], sign: 'Email, to be chewed daily' },
  },
];

// ---------------------------------------------------------------- printing

/** Paints a whole site onto a 1600 x 1000 context. */
export function paintSite(g, site, scale) {
  blur = scale;
  g.lineJoin = 'round';
  paintHeader(g, site);
  paintHero(g, site.hero);
  paintArticle(g, site);
  box(g, 1100, 120, 500, 760, SURFACE);
  const parts = { list: [330, paintList], ad: [178, paintAd], poll: [168, paintPoll] };
  let y = 144;
  for (const name of site.sidebar) {
    const [h, paint] = parts[name];
    paint(g, site[name], y, site);
    y += h + 20;
  }
  paintFooter(g, site);
  if (site.twist.id === 'syrup') paintSyrup(g);
}

function paintSyrup(g) {
  for (const { x, y, r } of CONFIG.syrup.puddles) {
    blob(g, 'rgb(150 76 18 / 0.72)', [x, y, r]);
    blob(g, 'rgb(212 126 38 / 0.6)', [x, y, r - 9]);
    blob(g, 'rgb(255 226 160 / 0.6)', [x - r * 0.42, y - r * 0.45, r * 0.15], [x - r * 0.15, y - r * 0.62, r * 0.07]);
    text(g, 'Syrup', x, y + 8, `800 24px ${HEAD}`, 'rgb(74 34 6 / 0.8)', 'center');
  }
}

function logo(g, site, x, y, size) {
  box(g, x, y, size, size, fade(g, x, y, x + size, y + size, ...site.colours), size * 0.29);
  text(g, site.name[0][0], x + size / 2, y + size * 0.75, `800 ${size * 0.68}px ${HEAD}`, '#ffffff', 'center');
}

function paintHeader(g, site) {
  box(g, 0, 0, W, 120, '#ffffff');
  box(g, 0, 118, W, 2, LINE);
  logo(g, site, 32, 32, 56);
  headline(g, site.name[0], 104, 58, 300, 30, INK);
  headline(g, site.name[1], 104, 88, 300, 30, site.colours[1]);
  site.nav.reduceRight((right, label, i) => {
    text(g, label, right, 68, `600 17px ${BODY}`, i ? MUTED : INK, 'right');
    return right - g.measureText(label).width - 18;
  }, 482);
  const b = CONFIG.searchBar;
  box(g, b.x, b.y, b.w, b.h, LINE, 26);
  box(g, b.x + 2, b.y + 2, b.w - 4, b.h - 4, SURFACE, 24);
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.strokeStyle = MUTED;
  g.beginPath();
  g.arc(b.x + 38, b.y + 37, 10, 0, Math.PI * 2);
  g.moveTo(b.x + 46, b.y + 45);
  g.lineTo(b.x + 53, b.y + 52);
  g.stroke();
  text(g, site.search, b.x + 70, b.y + 47, `19px ${BODY}`, MUTED);
  box(g, b.x + b.w - 124, b.y + 14, 110, 52, site.colours[1], 18);
  text(g, 'Search', b.x + b.w - 69, b.y + 47, `600 18px ${BODY}`, '#ffffff', 'center');
  const [title, sub, icon] = site.aside;
  text(g, icon, 1176, 75, `38px ${BODY}`, INK, 'center');
  text(g, title, 1210, 58, `700 20px ${BODY}`, INK);
  text(g, sub, 1210, 80, `14px ${BODY}`, MUTED);
  box(g, 1370, 36, 132, 48, MARIGOLD, 24);
  text(g, site.button, 1436, 66, `700 17px ${BODY}`, INK, 'center');
  blob(g, '#d9e0f2', [1542, 60, 24]);
  blob(g, '#7d8db8', [1542, 53, 9]);
  g.beginPath();
  g.arc(1542, 78, 15, Math.PI, 0);
  g.fill();
}

function paintHero(g, hero) {
  g.save();
  g.beginPath();
  g.rect(0, 120, 1100, 330);
  g.clip();
  box(g, 0, 120, 1100, 330, fade(g, 0, 120, 0, 400, ...hero.sky));
  hero.photo(g);
  const shade = (alpha) => `rgb(${hero.shade} / ${alpha})`;
  box(g, 0, 120, 760, 330, fade(g, 0, 0, 760, 0, shade(0.88), shade(0.72), shade(0)));
  const w = pill(g, hero.tag, 32, 150, MARIGOLD, INK);
  text(g, hero.meta, 32 + w + 14, 169, `14px ${BODY}`, '#e3e8f2');
  const y = headline(g, hero.title, 32, 232, 490, 43, '#ffffff');
  para(g, hero.text, 32, y - 4, 430, 26, `18px ${BODY}`, '#e3e8f2');
  g.restore();
}

function thumb(g, art, x, y, size) {
  if (typeof art === 'number') drawnThumb(g, art, x, y);
  else text(g, art, x, y + size * 0.36, `${size}px ${BODY}`, INK, 'center');
}

function paintArticle(g, site) {
  box(g, 0, 450, 1100, 430, '#ffffff');
  if (site.layout === 'grid') paintGrid(g, site);
  else paintStory(g, site, site.layout === 'flipped');
}

function paintGrid(g, site) {
  headline(g, site.article.title, 32, 502, 1000, 30, INK);
  site.cards.forEach(([title, meta, art, tint], i) => {
    const x = 32 + i * 262;
    card(g, x, 526, 246, 326);
    box(g, x, 526, 246, 176, fade(g, x, 526, x + 246, 702, ...tint), [18, 18, 0, 0]);
    thumb(g, art, x + 123, 614, 92);
    headline(g, title, x + 18, 734, 214, 20, INK, 26);
    const w = pill(g, meta, x + 18, 806, SURFACE, site.colours[1]);
    text(g, '♥', x + 30 + w, 826, `18px ${BODY}`, '#c3ccd8');
  });
}

function paintStory(g, { article, cards, colours }, flipped) {
  const x = flipped ? 488 : 32;
  const side = flipped ? 32 : 652;
  pill(g, article.tag, x, 478, SURFACE, colours[1]);
  let y = headline(g, article.title, x, 548, 580, 38, INK);
  blob(g, '#f3c9b5', [x + 18, y + 2, 18]);
  const initials = article.author.split(' ').map((n) => n[0]).join('');
  text(g, initials, x + 18, y + 7, `700 14px ${BODY}`, '#8a3b12', 'center');
  text(g, article.author, x + 48, y, `600 15px ${BODY}`, INK);
  text(g, article.role, x + 48, y + 19, `14px ${BODY}`, MUTED);
  y = para(g, article.text, x, y + 58, 580, 27, `17px ${BODY}`, '#3a4552');
  box(g, x, y - 6, 580, 856 - y, SURFACE, 18);
  headline(g, article.quote, x + 26, y + 34, 540, 25, colours[1]);
  text(g, article.by, x + 26, y + 61, `14px ${BODY}`, MUTED);
  cards.forEach(([title, section, art, tint], i) => {
    const top = 478 + i * 128;
    box(g, side, top, 148, 112, fade(g, side, top, side + 148, top + 112, ...tint), 16);
    thumb(g, art, side + 74, top + 56, 60);
    text(g, section, side + 168, top + 24, `600 14px ${BODY}`, colours[1]);
    headline(g, title, side + 168, top + 52, 250, 21, INK, 27);
  });
}

/** White pictograms: a roundabout, a duck, a clock. */
function drawnThumb(g, i, x, y) {
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  if (i === 0) {
    g.lineWidth = 13;
    g.beginPath();
    g.arc(x, y, 25, 0, Math.PI * 2);
    g.stroke();
    blob(g, '#ffffff', [x, y, 8]);
  } else if (i === 1) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(x - 5, y + 11, 30, 17, 0, 0, Math.PI * 2);
    g.fill();
    blob(g, '#ffffff', [x + 20, y - 14, 14]);
    shape(g, MARIGOLD, [x + 32, y - 19], [x + 50, y - 12], [x + 32, y - 7]);
    blob(g, '#2a5aa8', [x + 23, y - 17, 3]);
  } else {
    blob(g, '#ffffff', [x, y, 33]);
    g.lineWidth = 6;
    g.strokeStyle = '#5b4bc4';
    g.beginPath();
    g.moveTo(x, y - 18); g.lineTo(x, y); g.lineTo(x + 14, y + 8);
    g.stroke();
  }
}

function paintList(g, list, top) {
  card(g, 1124, top, 452, 330);
  headline(g, list.title, 1150, top + 44, 300, 26, INK);
  list.items.forEach(([title, meta], i) => {
    const y = top + 88 + i * 62;
    if (i) box(g, 1150, y - 25, 400, 1, LINE);
    text(g, String(i + 1), 1150, y + 13, `800 28px ${HEAD}`, '#b3bdc9');
    text(g, title, 1186, y + 2, `600 17px ${BODY}`, INK);
    text(g, meta, 1186, y + 23, `14px ${BODY}`, MUTED);
  });
}

function paintAd(g, ad, top) {
  box(g, 1124, top, 452, 178, fade(g, 1124, top, 1576, top + 178, ...ad.colours), 18);
  text(g, 'Sponsored', 1150, top + 32, `14px ${BODY}`, 'rgb(255 255 255 / 0.8)');
  headline(g, ad.title, 1150, top + 72, 265, 29, '#ffffff');
  g.font = `700 16px ${BODY}`;
  const w = g.measureText(ad.button).width + 40;
  box(g, 1150, top + 124, w, 38, '#ffffff', 19);
  text(g, ad.button, 1150 + w / 2, top + 149, g.font, ad.colours[0], 'center');
  blob(g, 'rgb(255 255 255 / 0.18)', [1490, top + 92, 66]);
  text(g, ad.art, 1490, top + 122, `84px ${BODY}`, INK, 'center');
}

function paintPoll(g, poll, top, site) {
  card(g, 1124, top, 452, 168);
  headline(g, poll.title, 1150, top + 38, 400, 22, INK);
  poll.options.forEach(([label, share], i) => {
    const y = top + 58 + i * 50;
    box(g, 1150, y, 400, 40, SURFACE, 20);
    g.globalAlpha = i ? 0.2 : 0.38;
    box(g, 1150, y, Math.max(40, 3.3 * share), 40, site.colours[0], 20);
    g.globalAlpha = 1;
    text(g, label, 1168, y + 26, `600 16px ${BODY}`, INK);
    text(g, `${share}%`, 1532, y + 26, `600 16px ${BODY}`, MUTED, 'right');
  });
}

function paintFooter(g, site) {
  box(g, 0, 880, W, 120, '#dde4ed');
  logo(g, site, 32, 914, 48);
  headline(g, site.name.join(' '), 96, 936, 400, 22, INK);
  text(g, site.footer.line, 96, 960, `15px ${BODY}`, MUTED);
  site.footer.links.reduce((x, link) => {
    text(g, link, x, 945, `600 16px ${BODY}`, INK);
    return x + g.measureText(link).width + 40;
  }, 470);
  box(g, 1080, 912, 488, 56, '#ffffff', 28);
  text(g, site.footer.sign, 1108, 946, `16px ${BODY}`, MUTED);
  box(g, 1452, 918, 110, 44, MARIGOLD, 22);
  text(g, 'Sign up', 1507, 946, `700 16px ${BODY}`, INK, 'center');
}
