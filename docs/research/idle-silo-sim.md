# Idle village: mixed vs siloed deals (sim, 2026-12-01)

Question (Eric): does mixing incongruent card types (wood, berries, ideas...) into one deal cut throughput and streaks, and do more kin per tableau help?

Model: 7 columns x 4 face-up cards, rank +-1 golf (K-A wraps), 14 stock unless noted, greedy play with one-step lookahead, a draw goes to the foundation it opens the most for. 400 seeded deals per row. Scripts: `tools/idle-silo-sim.py`, `tools/idle-silo-sim-stock.py`.

- **rank**: any card lands on any foundation; type only changes payout (the first idle.html slice).
- **typed**: a kin only takes cards of their own work type (Banks takes wood). This is the congruent version, where kin do what the deal shows.

| rules | types in deal | kin | receipts of 28 | longest run | avg run per draw |
|---|---|---|---|---|---|
| typed | 1 (siloed) | 1 | 21.5 | 6.4 | 1.43 |
| typed | 1 (siloed) | 2 | 23.6 | 10.1 | 1.57 |
| typed | 1 (siloed) | 3 | 24.9 | 13.5 | 1.66 |
| typed | 2 mixed | 2 | 17.9 | 4.7 | 1.19 |
| typed | 2 mixed | 3 | 19.3 | 5.7 | 1.29 |
| typed | 3 mixed | 3 | 15.7 | 3.9 | 1.05 |
| rank | 3 mixed | 3 | 24.7 | 13.0 | 1.65 |

Findings
- The math checks out once kin only take their own work: three mixed types with three kin clear 37% fewer cards than a siloed deal with the same three kin, and the longest run drops from 13.5 to 3.9 (-71%).
- In the first slice, types were payout only, so mixing cost nothing in throughput. It just spread the payout thin, and the kin's actions weren't congruent with the cards.
- Crew size is the big lever on a siloed deal: going from 1 to 3 kin raises receipts 16% and roughly doubles the longest run (6.4 to 13.5).

Stock budget per site (siloed, rank rules):

| stock | kin | receipts of 28 | deals cleared | longest run |
|---|---|---|---|---|
| 6 | 1 | 13.7 | 0% | 5.8 |
| 6 | 3 | 20.5 | 4% | 13.0 |
| 10 | 1 | 18.6 | 0% | 6.2 |
| 10 | 3 | 23.2 | 12% | 13.3 |
| 14 | 1 | 21.5 | 2% | 6.4 |
| 14 | 2 | 23.6 | 10% | 10.1 |
| 14 | 3 | 24.9 | 23% | 13.5 |
| 20 | 2 | 25.8 | 34% | 10.1 |
| 20 | 3 | 26.4 | 46% | 13.5 |

Tuning starting points: a site shift with a stock budget of about 10 to 14 lets a solo kin get through most of a deal without clearing it, and a full crew clear it often enough to feel like a run-on. Equipment, keru and the site's quality can add stock or depth on top.
