// The arena is a different website each match. The sections never move, because
// the rules depend on them: only what is painted on them changes.

import { paintGazette } from './gazette.js';
import { paintRecipes } from './recipes.js';
import { paintBargains } from './bargains.js';
import { paintOrbit } from './orbit.js';
import { paintPawfile } from './pawfile.js';

export const SITES = [
  {
    url: 'scrollfordgazette.example',
    twist: { id: 'news', name: 'Breaking news', text: 'Breaking news: every 15 seconds, three weapons drop at once.' },
    name: ['Scrollford', 'Gazette'],
    paint: paintGazette,
  },
  {
    url: 'crumbly.example',
    twist: { id: 'syrup', name: 'Syrup spill', text: 'Syrup spill: the sticky puddles halve your speed. Go around them.' },
    name: ['Crumbly', 'Recipes'],
    paint: paintRecipes,
  },
  {
    url: 'basketcase.example',
    twist: { id: 'sofas', name: 'Sliding sofas', text: 'Sliding sofas: stand on one and it carries you along.' },
    name: ['Basket', 'Case'],
    paint: paintBargains,
  },
  {
    url: 'orbitdesk.example',
    twist: { id: 'gravity', name: 'Low gravity', text: 'Low gravity: arrows drift. Turn early, or you slide past.' },
    name: ['Orbit', 'Desk'],
    paint: paintOrbit,
  },
  {
    url: 'pawfile.example',
    twist: { id: 'cat', name: 'Office cat', text: 'Office cat: when you see its paw, move. It swats arrows up or down, even off the page.' },
    name: ['Pawfile', 'Social'],
    paint: paintPawfile,
  },
];

/** Paints a whole site onto a 1600 x 1000 context. */
export function paintSite(g, site) {
  g.lineJoin = 'round';
  site.paint(g);
}
