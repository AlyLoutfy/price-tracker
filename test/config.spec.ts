import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadTrackers } from '../src/config';

function configFile(trackers: unknown): string {
  const path = join(mkdtempSync(join(tmpdir(), 'trackers-')), 'trackers.json');
  writeFileSync(path, JSON.stringify(trackers));
  return path;
}

const tracker = {
  id: 'iphone-17',
  label: 'iPhone 17',
  url: 'https://www.dubizzle.com.eg/en/mobile-phones-tablets-accessories-numbers/mobile-phones/q-used-iphone-17/',
};

describe('loadTrackers', () => {
  it('accepts the committed config', () => {
    expect(() => loadTrackers()).not.toThrow();
  });

  it('accepts an empty list, for when nothing is tracked', () => {
    expect(loadTrackers(configFile([]))).toEqual([]);
  });

  it('rejects a misspelt option instead of silently not filtering', () => {
    const path = configFile([{ ...tracker, filters: { minBateryHealth: 96 } }]);
    expect(() => loadTrackers(path)).toThrow(/minBateryHealth/);
  });

  it('rejects a link to a site there is no parser for', () => {
    const path = configFile([{ ...tracker, url: 'https://sylndr.com/en/buy-used-cars' }]);
    expect(() => loadTrackers(path)).toThrow(/unsupported site/);
  });

  it('rejects duplicate ids, which would share one seen-state entry', () => {
    expect(() => loadTrackers(configFile([tracker, tracker]))).toThrow(/unique/);
  });

  it('requires discount mode, an exact ASICS variant and a reference price', () => {
    const shoe = { id: 'shoe', label: 'Shoe', mode: 'discount', referencePrice: 100,
      url: 'https://www.asics.com/fr/fr-fr/gel-venture-6/p/1203A297-002.html?size=9&width=Standard' };
    expect(loadTrackers(configFile([shoe]))).toHaveLength(1);
    expect(() => loadTrackers(configFile([{ ...shoe, referencePrice: undefined }]))).toThrow(/referencePrice/);
    expect(() => loadTrackers(configFile([{ ...shoe, url: tracker.url }]))).toThrow(/ASICS/);
    expect(() => loadTrackers(configFile([{ ...shoe, filters: { priceMin: 10 } }]))).toThrow(/listing filters/);
  });

  it('accepts a Nike France product only with the EU size to watch', () => {
    const dunk = { id: 'dunk', label: 'Dunk Low', mode: 'discount', referencePrice: 119.99,
      url: 'https://www.nike.com/fr/t/chaussures-nike-dunk-low-retro-pour-homme-GeHBr62V/HF5441-105?size=43' };
    expect(loadTrackers(configFile([dunk]))).toHaveLength(1);
    expect(() => loadTrackers(configFile([{ ...dunk, url: dunk.url.split('?')[0] }]))).toThrow(/Nike France/);
    expect(() => loadTrackers(configFile([{ ...dunk, url: dunk.url.replace('/fr/', '/us/') }]))).toThrow(/Nike France/);
  });

  it('accepts a Zara Egypt product only with its colour', () => {
    const jumper = { id: 'jumper', label: 'Jumper', mode: 'discount', referencePrice: 2590,
      url: 'https://www.zara.com/eg/en/brushed-effect-argyle-jumper-p05755112.html?v1=554794390' };
    expect(loadTrackers(configFile([jumper]))).toHaveLength(1);
    expect(loadTrackers(configFile([{ ...jumper, url: `${jumper.url}&size=M` }]))).toHaveLength(1);
    expect(() => loadTrackers(configFile([{ ...jumper, url: jumper.url.split('?')[0] }]))).toThrow(/Zara Egypt/);
  });

  it('accepts a stock watch for one size of a product, at any price', () => {
    const chinos = { id: 'chinos', label: 'Chinos', mode: 'stock',
      url: 'https://www.zara.com/eg/en/comfort-textured-chino-trousers-p00706650.html?v1=551275789&size=38' };
    const shoe = 'https://www.asics.com/fr/fr-fr/gel-venture-6/p/1203A297-002.html?size=9&width=Standard';
    expect(loadTrackers(configFile([chinos, { ...chinos, id: 'shoe', url: shoe }]))).toHaveLength(2);
    expect(() => loadTrackers(configFile([{ ...chinos, url: chinos.url.replace('&size=38', '') }]))).toThrow(/one size/);
    expect(() => loadTrackers(configFile([{ ...chinos, referencePrice: 2590 }]))).toThrow(/any price/);
    expect(() => loadTrackers(configFile([{ ...chinos, url: tracker.url }]))).toThrow(/stock tracking requires/);
    expect(() => loadTrackers(configFile([{ ...chinos, details: ['Year'] }]))).toThrow(/stock trackers/);
  });
});
