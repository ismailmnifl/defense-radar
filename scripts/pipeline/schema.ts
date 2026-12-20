import { z } from 'zod';
import {
  BranchSchema as SharedBranchSchema,
  DealSchema as SharedDealSchema,
  EconomySchema as SharedEconomySchema,
  InventoryItemSchema as SharedInventoryItemSchema,
  ManifestFileSchema as SharedManifestSchema,
  RadarItemFileSchema as SharedRadarItemSchema,
  RightTrackSchema as SharedRightTrackSchema,
} from '../../src/data/schemas';

// Common shapes are shared with the app so the two can never drift apart.
export const BranchSchema = SharedBranchSchema;

export const CategorySchema = z.enum([
  'Fighter Aircraft',
  'Bombers & Attack',
  'Transport & Tankers',
  'Trainers & Recon',
  'Helicopters',
  'Drones & UAVs',
  'Aircraft Carriers',
  'Submarines',
  'Destroyers & Cruisers',
  'Frigates & Corvettes',
  'Patrol & Support Ships',
  'Main Battle Tanks',
  'Armored Vehicles',
  'Artillery & MLRS',
  'Air Defense',
  'MANPADS',
  'Anti-Tank & Missiles',
  'Missiles',
  'Bombs',
  'Small Arms',
  'Support & Logistics',
]);

export const GeneratedEquipmentSchema = z.object({
  id: z.string().min(3),
  name: z.string().min(2),
  role: z.string(),
  branch: BranchSchema,
  category: CategorySchema,
  manufacturer: z.string(),
  originCountry: z.string(),
  imageUrl: z.string().nullable(),
  sourcePage: z.string(),
  description: z.string().optional(),
});

export const GeneratedInventorySchema = SharedInventoryItemSchema;

export const GeneratedDealSchema = SharedDealSchema;

export const GeneratedCountrySchema = z.object({
  id: z.string().length(3),
  name: z.string(),
  iso2: z.string().length(2),
  region: z.string(),
  globalRank: z.number().int().positive(),
  gfpRankSource: z.literal('Global Firepower 2026'),
  heroImageUrl: z.string(),
  activePersonnel: z.string(),
  activePersonnelNum: z.number().nonnegative(),
  economy: SharedEconomySchema,
  budgetHistory: z.array(
    z.object({
      year: z.string(),
      amountBillions: z.number().nonnegative(),
    })
  ),
  inventory: z.array(SharedInventoryItemSchema),
  suppliers: z.array(
    z.object({
      country: z.string(),
      share: z.number().min(0).max(100),
    })
  ),
  rightTrack: SharedRightTrackSchema,
  deals: z.array(SharedDealSchema),
  dataStatus: z.literal('generated'),
  generatedAt: z.string(),
  sources: z.object({
    budget: z.string(),
    equipment: z.array(z.string()),
  }),
});

// The app version allows undated curated items; pipeline items always have a date.
export const RadarItemSchema = SharedRadarItemSchema.extend({
  publishedAt: z.string(),
});

export const RadarFileSchema = z.object({
  generatedAt: z.string(),
  items: z.array(RadarItemSchema),
});

export const ManifestSchema = SharedManifestSchema.extend({
  schemaVersion: z.number().int().positive().default(1),
  generatedAt: z.string(),
  /** Deterministic hash of the dataset (timestamps excluded). */
  contentHash: z.string().default('legacy'),
  rankSource: z.literal('Global Firepower 2026'),
  maxTrackedRank: z.number().int().positive(),
  counts: z.object({
    countries: z.number().int().nonnegative(),
    equipment: z.number().int().nonnegative(),
    radarItems: z.number().int().nonnegative(),
  }),
  countries: z.array(
    z.object({
      id: z.string(),
      iso2: z.string(),
      name: z.string(),
      region: z.string(),
      gfpRank: z.number().int().positive(),
      pinned: z.boolean(),
      file: z.string(),
    })
  ),
});

export type GeneratedEquipment = z.infer<typeof GeneratedEquipmentSchema>;
export type GeneratedInventory = z.infer<typeof GeneratedInventorySchema>;
export type GeneratedDeal = z.infer<typeof GeneratedDealSchema>;
export type GeneratedCountry = z.infer<typeof GeneratedCountrySchema>;
