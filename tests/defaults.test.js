/**
 * Tests for the default parameters: the sliders in index.html start at them,
 * and the default egg is drawn as broad as its label says.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { DEFAULTS, eggProfile } from '../js/egg-formula.js';

const pageSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SLIDER_KEYS = ['L', 'w', 'B', 'DL4', 'seq01', 'seq02'];

/** The attributes of the range input for a parameter, as numbers. */
function sliderAttributes(key) {
  const inputTag = pageSource.match(new RegExp(`<input[^>]*data-param="${key}"[^>]*>`))[0];
  const attribute = (name) => Number(inputTag.match(new RegExp(`\\b${name}="([^"]*)"`))[1]);
  return { min: attribute('min'), max: attribute('max'), value: attribute('value') };
}

describe('the default parameters', () => {
  it.each(SLIDER_KEYS)('the %s slider and its readout start at the default', (key) => {
    const readout = pageSource.match(new RegExp(`id="val-${key}">([^<]*)<`))[1];
    expect(sliderAttributes(key).value).toBe(DEFAULTS[key]);
    expect(Number(readout)).toBe(DEFAULTS[key]);
  });

  it.each(SLIDER_KEYS)('the default of %s lies within the slider range', (key) => {
    const { min, max } = sliderAttributes(key);
    expect(DEFAULTS[key]).toBeGreaterThanOrEqual(min);
    expect(DEFAULTS[key]).toBeLessThanOrEqual(max);
  });

  it('draw an egg whose widest diameter, finely sampled, is within 0.001 of B', () => {
    const { L, w, B, DL4 } = DEFAULTS;
    const widestDiameter = 2 * Math.max(...eggProfile(L, w, B, DL4, 0.001).map((point) => point.y));
    expect(Math.abs(widestDiameter - B)).toBeLessThan(0.001);
  });
});
