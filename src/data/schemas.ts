import { z } from 'zod';

/**
 * Runtime validation for the JSON the app fetches. These are deliberately a
 * subset of the full pipeline schemas: only the fields the frontend reads.
 */

export const ManifestFileSchema = z.object({
  generatedAt: z.string().optional(),
  contentHash: z.string().optional(),
  countries: z.array(z.object({ id: z.string(), file: z.string() })).optional(),
});
export type ManifestFile = z.infer<typeof ManifestFileSchema>;

export const BranchSchema = z.enum(['Air Force', 'Ground Troops', 'Navy']);

export const EconomySchema = z.object({
  defenseBudget: z.string(),
  budgetNumericBillions: z.number(),
  gdpShare: z.string(),
  budgetTrend: z.string(),
  economicHealth: z.enum(['Strong', 'Stable', 'Strained']),
  summary: z.string(),
});

export const RightTrackSchema = z.object({
  score: z.number(),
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
});

export const InventoryItemSchema = z.object({
  equipmentId: z.string(),
  branch: BranchSchema,
  quantity: z.string(),
  status: z.enum(['Active', 'On Order', 'Rumored', 'Retiring']),
  note: z.string().optional(),
});

export const DealSchema = z.object({
  id: z.string(),
  title: z.string(),
  supplier: z.string(),
  stage: z.enum(['Rumor', 'In Talks', 'Signed', 'Delivering', 'Operational']),
  value: z.string(),
  valueBillions: z.number().optional(),
  branch: BranchSchema,
  date: z.string(),
  summary: z.string(),
  confidence: z.enum(['Confirmed', 'Likely', 'Unverified']).optional(),
  source: z.string().optional(),
});

export const CountryFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  heroImageUrl: z.string(),
  activePersonnel: z.string(),
  activePersonnelNum: z.number(),
  economy: EconomySchema,
  budgetHistory: z.array(
    z.object({ year: z.string(), amountBillions: z.number() })
  ),
  inventory: z.array(InventoryItemSchema),
  suppliers: z.array(z.object({ country: z.string(), share: z.number() })),
  rightTrack: RightTrackSchema,
  deals: z.array(DealSchema),
  generatedAt: z.string().optional(),
});
export type CountryFile = z.infer<typeof CountryFileSchema>;

const EquipmentIndexEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  role: z.string(),
  branch: BranchSchema,
  category: z.string().optional(),
  manufacturer: z.string(),
  originCountry: z.string(),
  imageUrl: z.string().nullable(),
  sourcePage: z.string().optional(),
});
export type EquipmentIndexEntry = z.infer<typeof EquipmentIndexEntrySchema>;

export const EquipmentIndexFileSchema = z.object({
  equipment: z.array(EquipmentIndexEntrySchema),
});

export const RadarItemFileSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(['Purchase', 'Rumor', 'Movement', 'Economy']),
  countryId: z.string(),
  countryName: z.string(),
  countryFlag: z.string(),
  company: z.string().optional(),
  source: z.string(),
  sourceTier: z.enum([
    'Tier 1 · Official/Sat',
    'Tier 2 · Defense Press',
    'Tier 3 · OSINT Rumor',
  ]),
  publishedAt: z.string().optional(),
  timestamp: z.string(),
  confidence: z.enum(['Confirmed', 'Likely', 'Unverified']),
  impact: z.enum(['High', 'Medium', 'Low']),
  summary: z.string(),
  imageUrl: z.string().optional(),
  link: z.string().optional(),
});
export type RadarFileItem = z.infer<typeof RadarItemFileSchema>;

export const RadarFileSchema = z.object({
  items: z.array(RadarItemFileSchema),
});
