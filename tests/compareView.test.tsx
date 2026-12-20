// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CompareView } from '../src/components/CompareView';
import { ALL_COUNTRIES, EQUIPMENT } from '../src/data/mockData';

beforeEach(() => {
  // jsdom keeps the URL between tests; start from a clean hash.
  window.history.replaceState(null, '', '/');
});

const renderCompare = () =>
  render(
    <CompareView
      countries={ALL_COUNTRIES}
      equipmentList={EQUIPMENT}
      onSelectEquipment={vi.fn()}
      onSelectCountry={vi.fn()}
    />
  );

describe('CompareView', () => {
  it('renders the 1v1 matchup by default', () => {
    renderCompare();
    expect(
      screen.getByRole('heading', { name: /Tactical Matchup/i })
    ).toBeInTheDocument();
  });

  it('switches to rankings and lists clickable rows', () => {
    renderCompare();
    fireEvent.click(screen.getByRole('button', { name: /Rankings/i }));
    expect(
      screen.getByText(/Ranked by catalogued equipment types/i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /Open .* dossier/i }).length
    ).toBeGreaterThan(0);
  });

  it('encodes the current matchup in the URL', () => {
    renderCompare();
    expect(window.location.hash).toMatch(/^#\/compare\/countries\//);
  });
});
