import { describe, expect, it } from 'vitest';
import {
  classifyEquipmentCategory,
  mergeQuantities,
  verifyEquipmentCategory,
} from '../scripts/pipeline/normalize';

describe('equipment category classification', () => {
  it('puts infantry gear in small arms, even with vague names', () => {
    expect(
      classifyEquipmentCategory(
        'Gallet TC 801',
        '',
        'Ground Troops',
        'Personal equipment'
      )
    ).toBe('Small Arms');
    expect(
      classifyEquipmentCategory(
        'EOTech 552',
        'Holographic sight',
        'Ground Troops'
      )
    ).toBe('Small Arms');
    expect(
      classifyEquipmentCategory(
        'Desert Lizard',
        '',
        'Ground Troops',
        'Infantry equipment'
      )
    ).toBe('Small Arms');
  });

  it('keeps vehicles out of small arms', () => {
    expect(
      classifyEquipmentCategory(
        'M1A2 Abrams',
        'Main battle tank',
        'Ground Troops',
        'Vehicles'
      )
    ).toBe('Main Battle Tanks');
    expect(
      classifyEquipmentCategory(
        'Namer',
        'Infantry fighting vehicle',
        'Ground Troops',
        'Infantry fighting vehicles'
      )
    ).toBe('Armored Vehicles');
    expect(
      classifyEquipmentCategory(
        'M777',
        'Howitzer',
        'Ground Troops',
        'Artillery'
      )
    ).toBe('Artillery & MLRS');
  });

  it('classifies air defense, MANPADS, drones, and aircraft correctly', () => {
    expect(
      classifyEquipmentCategory(
        'MIM-104 Patriot',
        'Air defense system',
        'Air Force'
      )
    ).toBe('Air Defense');
    expect(
      classifyEquipmentCategory('FIM-92 Stinger', 'MANPADS', 'Ground Troops')
    ).toBe('MANPADS');
    expect(
      classifyEquipmentCategory(
        'MQ-9 Reaper',
        'Unmanned aerial vehicle',
        'Air Force'
      )
    ).toBe('Drones & UAVs');
    expect(
      classifyEquipmentCategory(
        'AH-64 Apache',
        'Attack helicopter',
        'Ground Troops'
      )
    ).toBe('Helicopters');
    expect(
      classifyEquipmentCategory('F-35A', 'Stealth fighter', 'Air Force')
    ).toBe('Fighter Aircraft');
  });

  it('classifies naval equipment into naval subcategories', () => {
    expect(classifyEquipmentCategory('FREMM', 'Frigate', 'Navy')).toBe(
      'Frigates & Corvettes'
    );
    expect(
      classifyEquipmentCategory(
        'Virginia-class',
        'Nuclear attack submarine',
        'Navy'
      )
    ).toBe('Submarines');
    expect(
      classifyEquipmentCategory(
        'HMS Queen Elizabeth',
        'Aircraft carrier',
        'Navy'
      )
    ).toBe('Aircraft Carriers');
  });

  it('keeps aircraft operated by a navy as aircraft', () => {
    expect(
      classifyEquipmentCategory(
        'F-35C Lightning II',
        'Fighter Aircraft',
        'Navy'
      )
    ).toBe('Fighter Aircraft');
    expect(
      classifyEquipmentCategory(
        'C-2A Greyhound',
        'Carrier onboard delivery',
        'Navy'
      )
    ).toBe('Transport & Tankers');
    expect(
      classifyEquipmentCategory('E-6B Mercury', 'Airborne command post', 'Navy')
    ).toBe('Trainers & Recon');
    expect(
      classifyEquipmentCategory(
        'P-3C Orion',
        'Anti-submarine warfare aircraft',
        'Navy'
      )
    ).toBe('Trainers & Recon');
    expect(
      classifyEquipmentCategory(
        'P-8A Poseidon',
        'Anti-submarine warfare aircraft',
        'Navy'
      )
    ).toBe('Trainers & Recon');
  });

  it('keeps warships as ships', () => {
    expect(
      classifyEquipmentCategory('USS Arleigh Burke', 'Destroyer', 'Navy')
    ).toBe('Destroyers & Cruisers');
    expect(
      classifyEquipmentCategory(
        'USS Alabama',
        'Ballistic missile submarine',
        'Navy'
      )
    ).toBe('Submarines');
  });

  it('verifies contradictory categories', () => {
    expect(
      verifyEquipmentCategory(
        'F-16A/B/C/D Fighting Falcon',
        'Fighter Aircraft',
        'Patrol & Support Ships'
      )?.category
    ).toBe('Fighter Aircraft');
    expect(
      verifyEquipmentCategory(
        'E-6B Mercury',
        'Submarine communications',
        'Submarines'
      )?.category
    ).toBe('Trainers & Recon');
    expect(
      verifyEquipmentCategory('USS Arleigh Burke', 'Destroyer', 'Helicopters')
        ?.category
    ).toBe('Destroyers & Cruisers');
    expect(
      verifyEquipmentCategory('FREMM', 'Frigate', 'Frigates & Corvettes')
    ).toBeNull();
  });

  it('separates munitions from the platforms that carry them', () => {
    expect(
      classifyEquipmentCategory(
        'AIM-120 AMRAAM',
        'Air-to-air missile',
        'Air Force'
      )
    ).toBe('Missiles');
    expect(
      classifyEquipmentCategory('AGM-84 Harpoon', 'Anti-ship missile', 'Navy')
    ).toBe('Missiles');
    expect(
      classifyEquipmentCategory('GBU-31 JDAM', 'Guided bomb', 'Air Force')
    ).toBe('Bombs');
    expect(
      classifyEquipmentCategory('Mk 82', 'General-purpose bomb', 'Air Force')
    ).toBe('Bombs');
    // "Guided missile destroyer" is still a ship, not a missile.
    expect(
      classifyEquipmentCategory(
        'USS Arleigh Burke',
        'Guided missile destroyer',
        'Navy'
      )
    ).toBe('Destroyers & Cruisers');
    expect(
      classifyEquipmentCategory(
        'USS Alabama',
        'Ballistic missile submarine',
        'Navy'
      )
    ).toBe('Submarines');
  });

  it('uses the source page to recognise aviation rows', () => {
    expect(
      classifyEquipmentCategory(
        'NP-3C/D Orion',
        'Navy',
        'Navy',
        'Navy',
        'List_of_active_United_States_military_aircraft'
      )
    ).toBe('Trainers & Recon');
    // A ship list must still classify hulls as ships.
    expect(
      classifyEquipmentCategory(
        'USS Arleigh Burke',
        'Destroyer',
        'Navy',
        '',
        'List_of_current_ships_of_the_United_States_Navy'
      )
    ).toBe('Destroyers & Cruisers');
  });

  it('aggregates repeated quantity labels', () => {
    expect(mergeQuantities('1', '1')).toBe('2');
    expect(mergeQuantities('In Service', 'In Service')).toBe('2 in service');
    expect(mergeQuantities('12', 'In Service')).toBe('13');
    expect(mergeQuantities('2 in service', 'In Service')).toBe('3');
  });
});
