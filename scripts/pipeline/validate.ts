import { access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { COUNTRY_REGISTRY } from '../../src/data/countryRegistry';
import type { EquipmentCategory } from '../../src/types/defense';
import { verifyEquipmentCategory } from './normalize';
import {
  CountryFileSchema as AppCountryFileSchema,
  EquipmentIndexFileSchema as AppEquipmentIndexFileSchema,
  ManifestFileSchema as AppManifestFileSchema,
  RadarFileSchema as AppRadarFileSchema,
} from '../../src/data/schemas';
import {
  GeneratedCountrySchema,
  ManifestSchema,
  RadarFileSchema,
} from './schema';

/**
 * Data-quality report for the generated dataset. Runs in CI and writes
 * data-quality.md:
 * - hard failures: invalid JSON/schema, duplicate ranks, duplicate equipment ids
 * - warnings: supplier shares off 100, missing hero images/flags, undated news
 */

const OUT_DIR = path.resolve('public/data');
const REPORT_PATH = path.resolve('data-quality.md');

interface EquipmentFile {
  equipment?: {
    id: string;
    name: string;
    role: string;
    category?: string;
    imageUrl: string | null;
  }[];
}

async function readJson(filePath: string): Promise<unknown> {
  return JSON.parse(await readFile(filePath, 'utf8'));
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const problems: string[] = [];
  const warnings: string[] = [];
  const facts: string[] = [];

  let manifest;
  try {
    const rawManifest = await readJson(path.join(OUT_DIR, 'manifest.json'));
    manifest = ManifestSchema.parse(rawManifest);
    if (!AppManifestFileSchema.safeParse(rawManifest).success) {
      problems.push('manifest.json is rejected by the app runtime schema');
    }
  } catch (error) {
    console.error('manifest.json is invalid:', (error as Error).message);
    process.exit(1);
  }
  facts.push(
    `Manifest schema v${manifest.schemaVersion} · hash ${manifest.contentHash} · ${manifest.countries.length} countries`
  );

  let equipmentIds = new Set<string>();
  const equipmentById = new Map<
    string,
    { name: string; role: string; category?: string }
  >();
  try {
    const equipmentFile = (await readJson(
      path.join(OUT_DIR, 'equipment.json')
    )) as EquipmentFile;
    const entries = equipmentFile.equipment ?? [];
    equipmentIds = new Set(entries.map((entry) => entry.id));
    for (const entry of entries) equipmentById.set(entry.id, entry);
    facts.push(
      `Equipment: ${entries.length} systems · ${
        entries.filter((entry) => !entry.imageUrl).length
      } without an image`
    );
    if (equipmentIds.size !== entries.length) {
      problems.push(
        `equipment.json has ${entries.length - equipmentIds.size} duplicate ids`
      );
    }

    // The app loads the slim index instead of the full file.
    const indexFile = (await readJson(
      path.join(OUT_DIR, 'equipment-index.json')
    )) as { equipment?: { id: string }[] };
    const appIndex = AppEquipmentIndexFileSchema.safeParse(indexFile);
    if (!appIndex.success) {
      problems.push(
        'equipment-index.json is rejected by the app runtime schema'
      );
    }
    const indexIds = new Set(
      (indexFile.equipment ?? []).map((entry) => entry.id)
    );
    const missingFromIndex = [...equipmentIds].filter(
      (id) => !indexIds.has(id)
    );
    if (missingFromIndex.length > 0) {
      problems.push(
        `equipment-index.json is missing ${missingFromIndex.length} ids from equipment.json`
      );
    }
  } catch {
    problems.push(
      'equipment.json or equipment-index.json is missing or invalid'
    );
  }

  const ranks = new Map<number, string>();
  let totalInventory = 0;
  let unknownInventory = 0;
  const misclassified: string[] = [];
  for (const entry of manifest.countries) {
    try {
      const raw = await readJson(path.join(OUT_DIR, entry.file));
      const country = GeneratedCountrySchema.parse(raw);
      const appParsed = AppCountryFileSchema.safeParse(raw);
      if (!appParsed.success) {
        problems.push(
          `${entry.id}: app runtime schema rejects the file (${appParsed.error.issues[0]?.message})`
        );
      }
      totalInventory += country.inventory.length;
      unknownInventory += country.inventory.filter(
        (item) => !equipmentIds.has(item.equipmentId)
      ).length;

      for (const item of country.inventory) {
        const equipment = equipmentById.get(item.equipmentId);
        if (!equipment?.category) continue;
        const mismatch = verifyEquipmentCategory(
          equipment.name,
          equipment.role,
          equipment.category as EquipmentCategory
        );
        if (mismatch) {
          misclassified.push(
            `${country.name}: ${equipment.name} filed as ${equipment.category} (${mismatch.reason})`
          );
        }
      }

      if (country.suppliers.length > 0) {
        const shareSum = country.suppliers.reduce(
          (sum, supplier) => sum + supplier.share,
          0
        );
        if (Math.abs(shareSum - 100) > 1) {
          warnings.push(`${country.name}: supplier shares sum to ${shareSum}%`);
        }
      }
      if (!country.heroImageUrl) {
        warnings.push(`${country.name}: no hero image`);
      }

      const previous = ranks.get(country.globalRank);
      if (previous) {
        problems.push(
          `Duplicate GFP rank #${country.globalRank}: ${previous} and ${country.name}`
        );
      } else {
        ranks.set(country.globalRank, country.name);
      }
    } catch (error) {
      problems.push(`${entry.id}: ${(error as Error).message}`);
    }
  }
  facts.push(
    `Inventory entries: ${totalInventory} · ${unknownInventory} not in the generated equipment catalog (curated ids are expected)`
  );

  if (misclassified.length > 0) {
    warnings.push(
      `${misclassified.length} equipment entries look misclassified: ${misclassified
        .slice(0, 6)
        .join('; ')}${misclassified.length > 6 ? '…' : ''}`
    );
  }

  try {
    const rawRadar = await readJson(path.join(OUT_DIR, 'radar.json'));
    const radar = RadarFileSchema.parse(rawRadar);
    if (!AppRadarFileSchema.safeParse(rawRadar).success) {
      problems.push('radar.json is rejected by the app runtime schema');
    }
    const withoutDate = radar.items.filter((item) => !item.publishedAt).length;
    const withoutLink = radar.items.filter((item) => !item.link).length;
    facts.push(
      `Radar: ${radar.items.length} items · ${withoutDate} without a date · ${withoutLink} without a source link`
    );
    if (withoutDate > 0) {
      warnings.push(`${withoutDate} radar items have no publishedAt`);
    }
  } catch {
    problems.push('radar.json is missing or invalid');
  }

  for (const country of COUNTRY_REGISTRY) {
    if (
      !(await fileExists(path.resolve('public/flags', `${country.iso2}.svg`)))
    ) {
      warnings.push(`Missing flag asset: public/flags/${country.iso2}.svg`);
    }
  }

  const report = [
    '# AEGIS data quality report',
    '',
    ...facts.map((fact) => `- ${fact}`),
    '',
    '## Problems',
    ...(problems.length
      ? problems.map((problem) => `- ${problem}`)
      : ['- None']),
    '',
    '## Warnings',
    ...(warnings.length
      ? warnings.map((warning) => `- ${warning}`)
      : ['- None']),
    '',
  ].join('\n');

  await writeFile(REPORT_PATH, report);
  console.log(report);
  if (problems.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
