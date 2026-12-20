// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CountryDossier } from '../src/components/CountryDossier';
import { ALL_COUNTRIES, EQUIPMENT } from '../src/data/mockData';

const renderDossier = () =>
  render(
    <CountryDossier
      countries={ALL_COUNTRIES}
      selectedCountryId="mar"
      onSelectCountry={vi.fn()}
      equipmentList={EQUIPMENT}
      onSelectEquipment={vi.fn()}
      watchlist={[]}
      onToggleWatchlist={vi.fn()}
      onSyncArsenal={vi.fn()}
      isSyncingArsenal={false}
      canSyncArsenal={false}
      activeTab="All"
      onTabChange={vi.fn()}
    />
  );

describe('CountryDossier', () => {
  it('renders the selected country', () => {
    renderDossier();
    expect(
      screen.getByRole('heading', { level: 1, name: /Morocco/i })
    ).toBeInTheDocument();
  });

  it('exposes the dossier sections as an accessible tablist', () => {
    renderDossier();
    expect(
      screen.getByRole('tablist', { name: /dossier sections/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(7);
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  it('does not show the legacy arsenal sync when the API is unavailable', () => {
    renderDossier();
    expect(
      screen.queryByRole('button', { name: /Sync Full/i })
    ).not.toBeInTheDocument();
  });
});
