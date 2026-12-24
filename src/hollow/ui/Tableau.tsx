// The seven columns. Tap a front card or drag it onto a foundation.
import type { CSSProperties, PointerEvent } from 'react';
import { rankLabel } from '../rules/data';
import type { Rank, Table } from '../rules/table';
import { Art } from './bits';

export const CardFace = ({ rank }: { rank: Rank }) => <span className="hl-card-face"><b>{rankLabel(rank)}</b><i aria-hidden="true">{rankLabel(rank)}</i></span>;

export function Tableau({ table, armed, refs, onDown, onKey }: {
  table: Table; armed: boolean; refs: (column: number, el: HTMLButtonElement | null) => void;
  onDown: (event: PointerEvent, column: number, rank: Rank) => void; onKey: (column: number) => void;
}) {
  return <div className="hl-tableau">
    {table.columns.map((cards, column) => <div key={column} className={`hl-column${table.bound[column] ? ' is-bound' : ''}${armed ? ' is-target' : ''}`} data-drop="place" data-index={column}>
      {cards.map((card, row) => {
        const front = row === cards.length - 1;
        return <button key={card.id} type="button" className={`hl-card${front ? '' : ' is-covered'}`} style={{ '--row': row } as CSSProperties} tabIndex={front ? 0 : -1} aria-hidden={!front}
          ref={front ? el => refs(column, el) : undefined} aria-label={`Column ${column + 1}, ${rankLabel(card.rank)}${table.bound[column] ? ', rooted' : ''}`}
          onPointerDown={event => { if (front) onDown(event, column, card.rank); }}
          onKeyDown={event => { if (front && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onKey(column); } }}>
          <CardFace rank={card.rank} />
        </button>;
      })}
      {table.bound[column] && <Art name="bind" className="hl-bind" />}
    </div>)}
  </div>;
}
