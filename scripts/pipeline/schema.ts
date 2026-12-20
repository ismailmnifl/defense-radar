import { z } from 'zod';

export const BranchSchema = z.enum(['Air Force', 'Ground Troops', 'Navy']);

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

export const GeneratedInventorySchema = z.object({
  equipmentId: z.string(),
  branch: BranchSchema,
  quantity: z.string(),
  status: z.enum(['Active', 'On Order', 'Rumored', 'Retiring']),
  note: z.string().optional(),
});

export const GeneratedDealSchema = z.object({
  id: z.string(),
  title: z.string(),
  supplier: z.string(),
  stage: z.enum(['Rumor', 'In Talks', 'Signed', 'Delivering', 'Operational']),
  value: z.string(),
  /** Normalized value in billions, when it can be parsed. */
  valueBillions: z.number().nonnegative().optional(),
  branch: BranchSchema,
  date: z.string(),
  summary: z.string(),
  confidence: z.enum(['Confirmed', 'Likely', 'Unverified']).optional(),
  source: z.string().optional(),
});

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
  economy: z.object({
    defenseBudget: z.string(),
    budgetNumericBillions: z.number().nonnegative(),
    gdpShare: z.string(),
    budgetTrend: z.string(),
    economicHealth: z.enum(['Strong', 'Stable', 'Strained']),
    summary: z.string(),
  }),
  budgetHistory: z.array(
    z.object({
      year: z.string(),
      amountBillions: z.number().nonnegative(),
    })
  ),
  inventory: z.array(GeneratedInventorySchema),
  suppliers: z.array(
    z.object({
      country: z.string(),
      share: z.number().min(0).max(100),
    })
  ),
  rightTrack: z.object({
    score: z.number().min(0).max(100),
    status: z.enum([
      'On Track',
      'Accelerating',
      'Mixed',
      'At Risk',
      'Awaiting Data',
    ]),
    modernization: z.number(),
    forceBalance: z.number(),
    supplyResilience: z.number(),
    sustainability: z.number(),
    analysis: z.string(),
  }),
  deals: z.array(GeneratedDealSchema),
  dataStatus: z.literal('generated'),
  generatedAt: z.string(),
  sources: z.object({
    budget: z.string(),
    equipment: z.array(z.string()),
  }),
});

export const RadarItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(['Purchase', 'Rumor', 'Movement', 'Economy']),
  countryId: z.string(),
  countryName: z.string(),
  countryFlag: z.string(),
  company: z.string().optional(),
  source: z.string(),
  sourceTier: z.string(),
  publishedAt: z.string(),
  timestamp: z.string(),
  confidence: z.enum(['Confirmed', 'Likely', 'Unverified']),
  impact: z.enum(['High', 'Medium', 'Low']),
  summary: z.string(),
  imageUrl: z.string().optional(),
  link: z.string().optional(),
});

export const RadarFileSchema = z.object({
  generatedAt: z.string(),
  items: z.array(RadarItemSchema),
});

export const ManifestSchema = z.object({
  // Defaults keep older manifests (before versioning) valid.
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
