// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { RadarFeed } from '../src/components/RadarFeed';
import { ALL_COUNTRIES, RADAR_ITEMS } from '../src/data/mockData';

const renderRadar = (
  overrides: Partial<Parameters<typeof RadarFeed>[0]> = {}
) =>
  render(
    <RadarFeed
      items={RADAR_ITEMS}
      countries={ALL_COUNTRIES}
      onSelectCountry={vi.fn()}
      onSelectBriefing={vi.fn()}
      savedIds={[]}
      onToggleSave={vi.fn()}
      {...overrides}
    />
  );

describe('RadarFeed', () => {
  it('lists briefings on the All view instead of hiding them behind the hero', () => {
    renderRadar();
    expect(screen.getByText('Latest Briefings')).toBeInTheDocument();
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0);
  });

  it('opens the briefing reader from a card', () => {
    const onSelectBriefing = vi.fn();
    renderRadar({ onSelectBriefing });
    const [firstCard] = screen.getAllByRole('article');
    const [contentButton] = within(firstCard).getAllByRole('button');
    fireEvent.click(contentButton);
    expect(onSelectBriefing).toHaveBeenCalledTimes(1);
  });

  it('saves a briefing without opening it', () => {
    const onToggleSave = vi.fn();
    const onSelectBriefing = vi.fn();
    renderRadar({ onToggleSave, onSelectBriefing });
    const [firstCard] = screen.getAllByRole('article');
    const [, bookmarkButton] = within(firstCard).getAllByRole('button');
    fireEvent.click(bookmarkButton);
    expect(onToggleSave).toHaveBeenCalledTimes(1);
    expect(onSelectBriefing).not.toHaveBeenCalled();
  });
});
