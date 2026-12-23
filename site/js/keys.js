// Which key does what. Player 1 sits on the left of the keyboard, player 2 on the arrows.
import { NOTHING } from './sim.js';
const P1 = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'special',
};
const P2 = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Digit1: 'light',
  Digit2: 'heavy',
  Digit3: 'special',
  Numpad1: 'light',
  Numpad2: 'heavy',
  Numpad3: 'special',
};
export const KEYS = Object.freeze([Object.freeze(P1), Object.freeze(P2)]);
export const isGameKey = (code) => code in P1 || code in P2;
const read = (codes, map) =>
  [...codes].reduce((input, code) => (map[code] ? { ...input, [map[code]]: true } : input), NOTHING);
/** What both players hold down. Alone, one player may use both halves of the keyboard; `touch` are the buttons on the screen, always player 1. */
export function inputs(codes, touch, mode) {
  const pads = [...touch].reduce((i, k) => ({ ...i, [k]: true }), {}),
    one = { ...read(codes, mode === '2p' ? P1 : { ...P1, ...P2 }), ...pads };
  return [one, mode === '2p' ? read(codes, P2) : NOTHING];
}
