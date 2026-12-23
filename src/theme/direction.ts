/**
 * One place that decides the shape language: how a card sits on the page, how round it is,
 * and how loud its edge is. Colours come from the palette; these come from the direction.
 */
export type CardStyle = 'panel' | 'outline' | 'rule';

export interface Direction {
  id: 'board' | 'ticket' | 'archive';
  cardStyle: CardStyle;
  radiusCard: number;
  radiusChip: number;
  chipH: number;
  borderWidth: number;
  /** Shadow opacity for cards; 0 means flat. */
  shadow: number;
  /** A coloured bar down the start edge of a card. */
  accentBar: number;
}

export const active: Direction = {
  id: 'board',
  cardStyle: 'panel',
  radiusCard: 6,
  radiusChip: 6,
  chipH: 40,
  borderWidth: 1,
  shadow: 0,
  accentBar: 4,
};

export function setDirection(next: Partial<Direction>): void {
  Object.assign(active, next);
}
