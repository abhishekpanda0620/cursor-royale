// Small helpers for painting on a canvas, shared by the websites and the game.

import { CONFIG } from './rules.js';

export const HEAD = '"Inter Display", Inter, "Segoe UI Variable Display", "SF Pro Display", "Segoe UI", Ubuntu, "Helvetica Neue", Roboto, system-ui, sans-serif';
export const BODY = 'Inter, "Segoe UI", Ubuntu, "Helvetica Neue", Roboto, system-ui, sans-serif';
export const INK = '#141a23';
export const PINE = '#0b6b5c';
export const MARIGOLD = '#f4b731';
export const SURFACE = '#f3f5f8';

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

export function fade(g, x0, y0, x1, y1, ...stops) {
  const paint = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((colour, i) => paint.addColorStop(i / (stops.length - 1), colour));
  return paint;
}

export function shape(g, fill, ...points) {
  g.fillStyle = fill;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.fill();
}

export function blob(g, fill, ...circles) {
  g.fillStyle = fill;
  for (const [x, y, r] of circles) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

export function ellipse(g, x, y, rx, ry, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

/** One line of type, made smaller until it fits the width. Returns the size used. */
export function fitted(g, str, x, y, width, size, style, family, fill, align = 'left') {
  g.font = `${style} ${size}px ${family}`;
  const used = Math.min(size, (size * width) / g.measureText(str).width);
  text(g, str, x, y, `${style} ${used}px ${family}`, fill, align);
  return used;
}

/** An outline that is not filled. */
export function outline(g, x, y, w, h, colour, width = 2, radius = 0) {
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.stroke();
}

export function line(g, colour, width, ...points) {
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.stroke();
}

/** Paints one section and keeps the paint inside it, because sections are deleted one at a time. */
export function section(g, id, paint) {
  const { x, y, w, h } = CONFIG.sections[id];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  paint(x, y, w, h);
  g.restore();
}
