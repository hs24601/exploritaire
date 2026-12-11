import { describe, expect, it } from 'vitest';
import { dealTableau, receipt } from './tableau';

describe('seamless tableau', () => {
  it('deals seven columns of five reproducibly', () => {
    const tableau = dealTableau(42);
    expect(tableau.columns).toHaveLength(7);
    expect(tableau.columns.every(column => column.length === 5)).toBe(true);
    expect(tableau).toEqual(dealTableau(42));
    expect(tableau).not.toEqual(dealTableau(43));
  });
  it('rejects illegal receipts and refills an empty column without altering its neighbours', () => {
    const tableau = dealTableau(42);
    tableau.columns[0] = [{ id: 100, rank: 1 }];
    expect(receipt(tableau, 0, 5)).toBeNull();
    expect(receipt(tableau, -1, 13)).toBeNull();
    const result = receipt(tableau, 0, 13)!;
    expect(result.rank).toBe(1);
    expect(result.tableau.columns[0]).toHaveLength(5);
    expect(result.tableau.cursor).toBe(40);
    expect(result.tableau.columns.slice(1)).toEqual(tableau.columns.slice(1));
    expect(receipt(tableau, 0, 13)).toEqual(result);
    expect(tableau.columns[0]).toHaveLength(1);
  });
});
