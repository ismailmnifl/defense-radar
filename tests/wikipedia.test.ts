import { describe, expect, it } from 'vitest';
import { parseTables } from '../scripts/pipeline/wikipedia';

const table = (rows: string) => `
<table class="wikitable">
  <tr><th>Name</th><th>Class</th><th>Type</th><th>In service</th></tr>
  ${rows}
</table>`;

describe('wikipedia table parsing', () => {
  it('catalogs naval rows by class instead of individual ships', () => {
    const rows = parseTables(
      table(`
        <tr><td>USS Arleigh Burke</td><td>Arleigh Burke class</td><td>Destroyer</td><td>1</td></tr>
        <tr><td>USS Barry</td><td>Arleigh Burke class</td><td>Destroyer</td><td>1</td></tr>
        <tr><td>USS Wasp</td><td>Wasp class</td><td>Amphibious assault ship</td><td>1</td></tr>
      `),
      'Navy',
      'Test page'
    );
    expect(rows.map((row) => row.name)).toEqual([
      'Arleigh Burke class',
      'Arleigh Burke class',
      'Wasp class',
    ]);
  });

  it('never renames aircraft to a class', () => {
    const rows = parseTables(
      table(`
        <tr><td>F-35C Lightning II</td><td>Lightning class</td><td>Fighter</td><td>10</td></tr>
      `),
      'Navy',
      'Test page'
    );
    expect(rows[0]?.name).toBe('F-35C Lightning II');
  });

  it('keeps the raw name when there is no class column', () => {
    const rows = parseTables(
      `<table class="wikitable">
        <tr><th>Name</th><th>Type</th><th>In service</th></tr>
        <tr><td>USS Zumwalt</td><td>Destroyer</td><td>1</td></tr>
      </table>`,
      'Navy',
      'Test page'
    );
    expect(rows[0]?.name).toBe('USS Zumwalt');
  });
});
