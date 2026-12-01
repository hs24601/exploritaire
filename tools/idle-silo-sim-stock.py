from importlib import import_module
run = import_module("idle-silo-sim").run
import statistics as st
# Siloed deal, rank rules: how far a crew gets on a stock budget (receipts of 28, % cleared).
print("stock kin | receipts/28 cleared% longest")
for stock in [6,10,14,20]:
    for k in [1,2,3]:
        rs=[run(1,k,'rank',stock=stock,seed=s) for s in range(400)]
        print(f"{stock:5} {k:3} | {st.mean(r[0] for r in rs):6.1f} {100*sum(r[0]==28 for r in rs)/len(rs):7.0f}% {st.mean(r[1] for r in rs):6.1f}")
