import { describe, expect, it } from 'vitest';
import type { ElementCategory, WallRun } from '../types';
import { createItem, createProjectData } from './defaults';
import { hasUnits } from './export';
import { lanes } from './lanes';

const wallWith = (...cats: ElementCategory[]): WallRun => ({
  ...createProjectData().walls[0],
  items: cats.map((c) => createItem(c)),
});

describe('PDF pages: only walls with cabinets or appliances', () => {
  it('a wall with only a window, a door or sockets gets no page', () => {
    expect(hasUnits(wallWith())).toBe(false);
    expect(hasUnits(wallWith('window', 'door', 'socket', 'power_socket', 'column'))).toBe(false);
  });
  it('a cabinet or an appliance gives the wall a page', () => {
    expect(hasUnits(wallWith('window', 'base_cabinet'))).toBe(true);
    expect(hasUnits(wallWith('door', 'fridge'))).toBe(true);
    expect(hasUnits(wallWith('upper_cabinet'))).toBe(true);
  });
});

describe('labels that would overlap are stacked', () => {
  it('a shelf under a wall cabinet of the same width gets the next lane', () => {
    expect(
      lanes([
        { x0: 0, x1: 50 },
        { x0: 0, x1: 50 },
        { x0: 60, x1: 90 },
      ]),
    ).toEqual([0, 1, 0]);
  });
});
