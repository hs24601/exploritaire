// One foundation per kin: their card, their stamina, their knack. The same panel serves both loops.
import type { PointerEvent } from 'react';
import { KIN, KNACKS, SITES, SPENT, rankLabel } from '../rules/data';
import type { Rank } from '../rules/table';
import { canDraw, canKnack, canPlay, knackOf, stock, type Game } from '../rules/game';
import { CardFace } from './Tableau';
import { Face, Pips, Pops, type Pop } from './bits';

export function Seats({ game, pops, armed, landing, refs, onStock, onStockKey, onKnack, onKnackKey }: {
  game: Game; pops: Pop[]; armed: number | null; landing: { seat: number; was: Rank } | null;
  refs: { base: (seat: number, el: HTMLElement | null) => void; stock: (seat: number, el: HTMLElement | null) => void };
  onStock: (event: PointerEvent, seat: number) => void; onStockKey: (seat: number) => void;
  onKnack: (event: PointerEvent, seat: number) => void; onKnackKey: (seat: number) => void;
}) {
  const bout = game.bout!;
  const active = canPlay(game);
  const spent = !stock(bout);
  return <div className={`hl-seats is-${bout.seats.length}`}>
    {bout.seats.map((seat, i) => {
      const id = knackOf(seat), knack = id && KNACKS[id];
      const name = seat.kin ? KIN[seat.kin].name : 'The land';
      const force = !!seat.kin && spent && canDraw(game, i, i);
      return <section key={seat.kin ?? 'land'} className={`hl-seat${seat.kin ? '' : ' is-land'}`} aria-label={name} data-drop="seat" data-index={i}>
        <div className="hl-base" ref={el => refs.base(i, el)}>
          {landing?.seat === i && <span className="hl-base-was"><CardFace rank={landing.was} /></span>}
          <span className={`hl-base-now${landing?.seat === i ? ' is-coming' : ''}`} aria-label={`${name} holds ${rankLabel(seat.rank)}`}><CardFace rank={seat.rank} /></span>
        </div>
        <div className="hl-seat-side">
          <span className="hl-seat-name">{seat.kin ? <Face id={seat.kin} /> : null}<b>{seat.kin ? name : SITES[game.shift!.site].name.replace('The ', '')}</b></span>
          {seat.kin && <button type="button" className={`hl-stock${seat.stamina ? '' : force ? ' is-forced' : ' is-empty'}`} disabled={!active || !canDraw(game, i, i)}
            title={force ? `Push on: a new card for ${SPENT} HP` : `${seat.stamina} stamina. Draw a new foundation card, or drag it onto another foundation.`}
            ref={el => refs.stock(i, el)} onPointerDown={event => onStock(event, i)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onStockKey(i); } }}>
            {Array.from({ length: Math.min(4, Math.max(1, seat.stamina)) }, (_, n) => <i key={n} style={{ '--n': n } as React.CSSProperties} />)}
            <b style={{ '--n': Math.min(4, Math.max(1, seat.stamina)) - 1 } as React.CSSProperties}>{force ? `-${SPENT}` : seat.stamina}</b>
          </button>}
        </div>
        {knack && <button type="button" className={`hl-knack${canKnack(game, i) ? ' is-ready' : ''}${armed === i ? ' is-armed' : ''}`} disabled={!canKnack(game, i)} title={`${knack.text} (${knack.cost} AP)`}
          onPointerDown={event => onKnack(event, i)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onKnackKey(i); } }}>
          <span>{knack.name}</span><Pips n={seat.ap} of={knack.cost} kind="ap" />
        </button>}
        <Pops pops={pops.filter(pop => pop.seat === i)} />
      </section>;
    })}
  </div>;
}
