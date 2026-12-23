// What the game around the fight knows: which screen is open and what the player chose. `change` takes that and one action, and gives the next.
import { FIGHTERS, other } from './rules.js';
import { LEVELS } from './ai.js';

export const FRESH = Object.freeze({
  screen: 'select',
  mode: '1p',
  level: 'normal',
  pick: 'homeowner',
  sfx: true,
});
const known = {
  mode: ['1p', '2p'],
  level: Object.keys(LEVELS),
  pick: Object.keys(FIGHTERS),
  sfx: [true, false],
};
/** What was saved, checked: anything unknown falls back to a fresh start. */
export const restore = (saved) => {
  const old = saved && typeof saved === 'object' ? saved : {};
  return Object.freeze({
    ...FRESH,
    ...Object.fromEntries(
      Object.entries(known)
        .filter(([k, ok]) => ok.includes(old[k]))
        .map(([k]) => [k, old[k]]),
    ),
  });
};
export const keep = ({ mode, level, pick, sfx }) => ({ mode, level, pick, sfx });

/** Screens: select, fight, menu (the fight waits), controls (opened from select or menu), result. */
export function change(ui, { type, value }) {
  switch (type) {
    case 'pick':
    case 'mode':
    case 'level':
      return known[type].includes(value) ? { ...ui, [type]: value } : ui;
    case 'other':
      return { ...ui, pick: other(ui.pick) };
    case 'sfx':
      return { ...ui, sfx: !ui.sfx };
    case 'fight':
      return { ...ui, screen: 'fight' };
    case 'select':
      return { ...ui, screen: 'select' };
    case 'menu':
      return ui.screen === 'fight' ? { ...ui, screen: 'menu' } : ui;
    case 'resume':
      return ui.screen === 'menu' ? { ...ui, screen: 'fight' } : ui;
    case 'controls':
      return ui.screen === 'select' || ui.screen === 'menu'
        ? { ...ui, screen: 'controls', from: ui.screen }
        : ui;
    case 'close':
      return ui.screen === 'controls' ? { ...ui, screen: ui.from ?? 'select' } : ui;
    case 'result':
      return ui.screen === 'fight' ? { ...ui, screen: 'result' } : ui;
    default:
      return ui;
  }
}
