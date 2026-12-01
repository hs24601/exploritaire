# Golf throughput: does mixing card types in one deal hurt runs? Does adding kin foundations help?
# Deal: 7 cols x 4 deep face up, stock S. Rules: rank +-1 (K-A wraps).
# Modes: 'rank'  - any card on any foundation (type is only payout)
#        'typed' - a card must also match its foundation's type (each kin works one type)
# Deck types: k types mixed evenly (1 = siloed deal).
# Policy: greedy with 1-step lookahead (prefer moves that leave more follow-ups); draw when stuck,
# drawn card goes to the foundation whose new top opens the most moves.
import random, statistics as st, sys
def adj(a,b): d=abs(a-b); return d==1 or d==12
def run(types, founds, mode, stock=14, seed=0):
    R=random.Random(seed)
    cards=[(r,R.randrange(types)) for r in range(1,14) for _ in range(4)]*2
    R.shuffle(cards)
    piles=[[cards.pop() for _ in range(4)] for _ in range(7)]
    st_=[cards.pop() for _ in range(stock)]
    # foundation f works type f % types
    ftype=[f % types for f in range(founds)]
    tops=[cards.pop() for _ in range(founds)]
    def ok(c,f):
        return adj(c[0],tops[f][0]) and (mode=='rank' or c[1]==ftype[f])
    def moves():
        return [(i,f) for i,p in enumerate(piles) if p for f in range(founds) if ok(p[-1],f)]
    receipts=0; streaks=[]; cur=0
    while True:
        ms=moves()
        if ms:
            def score(m):
                i,f=m; c=piles[i].pop(); old=tops[f]; tops[f]=c; n=len(moves()); tops[f]=old; piles[i].append(c); return n
            i,f=max(ms,key=score); tops[f]=piles[i].pop(); receipts+=1; cur+=1
            continue
        streaks.append(cur); cur=0
        if not st_: break
        c=st_.pop()
        # draw onto the foundation it opens the most for (typed: same-type foundations only matter for payout)
        best=max(range(founds),key=lambda f:(sum(1 for p in piles if p and adj(p[-1][0],c[0]) and (mode=='rank' or p[-1][1]==ftype[f]))))
        tops[best]=c
    return receipts, max(streaks), st.mean([s for s in streaks]) if streaks else 0
N=400
if __name__=="__main__":
  print(f"{'mode':6} {'types':5} {'kin':3} | receipts/28  longest  avg run per draw")
  for mode in ['rank','typed']:
      for types in [1,2,3]:
          for founds in [1,2,3]:
              if mode=='typed' and founds<types: continue
              rs=[run(types,founds,mode,seed=s) for s in range(N)]
              print(f"{mode:6} {types:5} {founds:3} | {st.mean(r[0] for r in rs):6.1f}  {st.mean(r[1] for r in rs):8.1f}  {st.mean(r[2] for r in rs):6.2f}")
