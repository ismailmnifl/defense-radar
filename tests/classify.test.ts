import { describe, expect, it } from 'vitest';
import { classifyEquipmentCategory } from '../scripts/pipeline/normalize';

describe('equipment category classification', () => {
  it('puts infantry gear in small arms, even with vague names', () => {
    expect(
      classifyEquipmentCategory('Gallet TC 801', '', 'Ground Troops', 'Personal equipment')
    ).toBe('Small Arms');
    expect(
      classifyEquipmentCategory('EOTech 552', 'Holographic sight', 'Ground Troops')
    ).toBe('Small Arms');
    expect(
      classifyEquipmentCategory('Desert Lizard', '', 'Ground Troops', 'Infantry equipment')
    ).toBe('Small Arms');
  });

  it('keeps vehicles out of small arms', () => {
    expect(
      classifyEquipmentCategory('M1A2 Abrams', 'Main battle tank', 'Ground Troops', 'Vehicles')
    ).toBe('Armor');
    expect(
      classifyEquipmentCategory(
        'Namer',
        'Infantry fighting vehicle',
        'Ground Troops',
        'Infantry fighting vehicles'
      )
    ).toBe('Armor');
    expect(
      classifyEquipmentCategory('M777', 'Howitzer', 'Ground Troops', 'Artillery')
    ).toBe('Artillery');
  });

  it('classifies air defense and aircraft correctly', () => {
    expect(
      classifyEquipmentCategory('MIM-104 Patriot', 'Air defense system', 'Air Force')
    ).toBe('Air Defense');
    expect(
      classifyEquipmentCategory('AH-64 Apache', 'Attack helicopter', 'Ground Troops')
    ).toBe('Helicopters');
    expect(
      classifyEquipmentCategory('F-35A', 'Stealth fighter', 'Air Force')
    ).toBe('Combat Aircraft');
  });

  it('classifies naval equipment as naval', () => {
    expect(
      classifyEquipmentCategory('FREMM', 'Frigate', 'Navy')
    ).toBe('Naval');
  });
});
