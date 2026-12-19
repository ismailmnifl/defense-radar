import { describe, expect, it } from 'vitest';
import {
  canonicalEquipmentKey,
  cleanText,
  equipmentIdFromName,
  slugify,
} from '../scripts/pipeline/normalize';

describe('equipment normalization', () => {
  it('strips parentheticals and punctuation', () => {
    expect(canonicalEquipmentKey('F-16 Fighting Falcon (Block 70)')).toBe(
      'f 16 fighting falcon'
    );
  });

  it('ignores case and extra whitespace', () => {
    expect(canonicalEquipmentKey('  M1A2   Abrams ')).toBe(
      canonicalEquipmentKey('m1a2 abrams')
    );
  });

  it('builds stable shared ids for the same platform', () => {
    expect(equipmentIdFromName('F-16 Fighting Falcon')).toBe(
      equipmentIdFromName('F-16 Fighting Falcon (Block 72)')
    );
    expect(equipmentIdFromName('M1A2 Abrams')).not.toBe(
      equipmentIdFromName('Leopard 2A7')
    );
  });

  it('slugifies safely', () => {
    expect(slugify('K2 Black Panther / MBT')).toBe('k2-black-panther-mbt');
    expect(slugify('---')).toBe('');
  });

  it('cleans wikipedia footnote markers', () => {
    expect(cleanText('F-16C/D[12]  Block  70')).toBe('F-16C/D Block 70');
  });
});
