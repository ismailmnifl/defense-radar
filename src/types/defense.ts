export type MilitaryBranch = 'Air Force' | 'Ground Troops' | 'Navy';

/** Sections of the country dossier, also used in the URL. */
export type DossierTab =
  'All' | MilitaryBranch | 'Deals' | 'In Talks' | 'Small Arms' | 'Ammunition';

export type InventoryStatus = 'Active' | 'On Order' | 'Rumored' | 'Retiring';

export type DealStage =
  'Rumor' | 'In Talks' | 'Signed' | 'Delivering' | 'Operational';

export type DealConfidence = 'Confirmed' | 'Likely' | 'Unverified';

export type EquipmentCategory =
  | 'Fighter Aircraft'
  | 'Bombers & Attack'
  | 'Transport & Tankers'
  | 'Trainers & Recon'
  | 'Helicopters'
  | 'Drones & UAVs'
  | 'Aircraft Carriers'
  | 'Submarines'
  | 'Destroyers & Cruisers'
  | 'Frigates & Corvettes'
  | 'Patrol & Support Ships'
  | 'Main Battle Tanks'
  | 'Armored Vehicles'
  | 'Artillery & MLRS'
  | 'Air Defense'
  | 'MANPADS'
  | 'Anti-Tank & Missiles'
  | 'Missiles'
  | 'Bombs'
  | 'Small Arms'
  | 'Support & Logistics';

export type RadarCategory = 'Purchase' | 'Rumor' | 'Movement' | 'Economy';

export type VerdictLabel =
  'Excellent' | 'Good' | 'Mixed' | 'Outdated' | 'Unrated';

export type SourceTier =
  'Tier 1 · Official/Sat' | 'Tier 2 · Defense Press' | 'Tier 3 · OSINT Rumor';

export interface EquipmentRatings {
  capability: number;
  reliability: number;
  costEfficiency: number;
  combatProven: number;
  overall: number;
}

export interface EquipmentSpec {
  label: string;
  value: string;
}

export interface Equipment {
  id: string;
  name: string;
  role: string;
  branch: MilitaryBranch;
  category?: EquipmentCategory;
  manufacturer: string;
  originCountry: string;
  unitCost: string;
  imageUrl: string;
  verdict: VerdictLabel;
  ratings: EquipmentRatings;
  summary: string;
  description?: string;
  /** Wikipedia page this equipment was catalogued from (attribution). */
  sourcePage?: string;
  strengths: string[];
  weaknesses: string[];
  specs: EquipmentSpec[];
}

export interface CountryInventoryItem {
  equipmentId: string;
  branch: MilitaryBranch;
  quantity: string;
  status: InventoryStatus;
  note?: string;
}

export interface ProcurementDeal {
  id: string;
  title: string;
  supplier: string;
  stage: DealStage;
  value: string;
  /** In USD-equivalent billions, when the value could be parsed. */
  valueBillions?: number;
  branch: MilitaryBranch;
  date: string;
  summary: string;
  /** How solid the reporting is. Missing = treated as Confirmed for legacy data. */
  confidence?: DealConfidence;
  /** Where the claim comes from (analyst note, outlet, official statement). */
  source?: string;
}

export interface BudgetPoint {
  year: string;
  amountBillions: number;
}

export interface ArmsSupplier {
  country: string;
  share: number;
}

export interface CountryEconomy {
  defenseBudget: string;
  budgetNumericBillions: number;
  gdpShare: string;
  budgetTrend: string;
  economicHealth: 'Strong' | 'Stable' | 'Strained';
  summary: string;
}

export interface RightTrackAssessment {
  score: number;
  status: 'On Track' | 'Accelerating' | 'Mixed' | 'At Risk' | 'Awaiting Data';
  modernization: number;
  forceBalance: number;
  supplyResilience: number;
  sustainability: number;
  analysis: string;
}

export interface CountryDossier {
  id: string;
  name: string;
  code: string;
  flag: string;
  region: string;
  globalRank: number;
  powerTrend: 'Up' | 'Stable' | 'Down';
  mapCoords: { x: number; y: number };
  heroImageUrl: string;
  activePersonnel: string;
  activePersonnelNum: number;
  economy: CountryEconomy;
  budgetHistory: BudgetPoint[];
  suppliers: ArmsSupplier[];
  rightTrack: RightTrackAssessment;
  inventory: CountryInventoryItem[];
  deals: ProcurementDeal[];
  /** 'pending' = registry stub, 'generated' = filled by the data pipeline. */
  dataStatus?: 'curated' | 'pending' | 'generated';
  /** ISO date of the last pipeline verification, when generated. */
  generatedAt?: string;
}

export interface RadarItem {
  id: string;
  title: string;
  category: RadarCategory;
  countryId: string;
  countryName: string;
  countryFlag: string;
  company?: string;
  source: string;
  sourceTier: SourceTier;
  /** Real publish date (ISO) for pipeline/RSS items; curated samples may omit it. */
  publishedAt?: string;
  /** Preformatted label, kept only as a fallback for undated items. */
  timestamp: string;
  confidence: 'Confirmed' | 'Likely' | 'Unverified';
  impact: 'High' | 'Medium' | 'Low';
  summary: string;
  imageUrl?: string;
  /** Original article URL from the RSS feed. */
  link?: string;
}

export type ActiveTab = 'radar' | 'map' | 'countries' | 'arsenal' | 'compare';
