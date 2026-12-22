"""Builds src/data.js for the deck from the team's verified outputs. No AM-IDs are exported except the 40 candidates."""
import pandas as pd, numpy as np, json, sys
R="D:/FF/Forensix/code/"; O=R+"out/aryan_factor/"
A=pd.read_csv(R+"data/period_A.csv",low_memory=False).set_index("AM-ID"); B=pd.read_csv(R+"data/period_B.csv",low_memory=False).set_index("AM-ID")
F=pd.read_csv(sys.argv[1]).set_index("AM-ID")
c=pd.read_csv(O+"B/candidate_audit.csv").set_index("AM-ID"); P=pd.read_csv(O+"B/portfolio_full.csv").set_index("AM-ID")
ha=pd.read_csv(O+"inputs/factor_scores/period_A_factor_handoff.csv").set_index("AM-ID")
M="Market Cap (₹ Cr)"
d=pd.DataFrame(index=B.index); d["sec"]=pd.Categorical(B.Sector).codes
d["la"]=np.log10(A[M].reindex(d.index)); d["lb"]=np.log10(B[M])
d["fa"]=ha.flagged_veto_count.reindex(d.index)
for k,v in dict(g="sales_growth_score",q="margin_stability_score",v="valuation_score",s="confidence_score",b="beta_1y").items(): d[k]=c[v].reindex(d.index)
o=c.screen_outcome.reindex(d.index)
st=np.where(o.isna(),0,np.where(o=="CANDIDATE",4,np.where(o.str.contains("PRICE",na=False),3,np.where(o.str.contains("LIQUIDITY",na=False),2,1))))
d["st"]=st; d.loc[P.index,"st"]=5; d.loc[F.index,"st"]=6
d["nv"]=c.in_naive_top40.reindex(d.index).fillna(False).astype(int)
d["rk"]=d.index.map(lambda i:P.confidence_score.rank(ascending=False).get(i,999))
d["rnd"]=np.random.default_rng(7).random(len(d))
d=d.sort_values(["st","rk","rnd"],ascending=[False,True,True])
print(d.st.value_counts().to_dict())
def col(x,n): return [None if pd.isna(v) else round(float(v),n) if n else int(round(v)) for v in d[x]]
H=[]
T=sum(F.Units*c.price.reindex(F.index))
for i in d.index[:40]:
    r=c.loc[i]; u=int(F.Units.get(i,0)); cost=u*r.price
    H.append(dict(id=i,sec=r.Sector,u=u,p=round(float(r.price),2),cost=round(cost,2),w=round(cost/T*100,3),cw=round(float(P.actual_weight[i])*100,3),b=round(float(r.beta_1y),3),s=round(float(r.confidence_score),2),f=int(r.flagged_veto_count)))
K=pd.read_csv(O+"inputs/outputs/kashan_final_19_ranked.csv")
rs=pd.read_csv(O+"A_validation/cross_sectional_resampling.csv")
ex=list(d.index).index("AM-1087")
out=dict(sec=col("sec",0),la=col("la",3),lb=col("lb",3),fa=col("fa",0),g=col("g",1),q=col("q",1),v=col("v",1),s=col("s",1),b=col("b",2),st=col("st",0),nv=col("nv",0),H=H,ex=ex,
 K=[dict(m=r.Metric,s=round(r.SR_Spread_pp,5),role=r.Role if isinstance(r.Role,str) else None,why=r.Reason,b=round(r.Bottom_excess_pp,5),t=round(r.Top_excess_pp,5)) for r in K.itertuples()],
 C=[round(x,2) for x in rs.return_raw_pct])
open("src/data.js","w",encoding="utf8").write("export default "+json.dumps(out,separators=(",",":"),ensure_ascii=False)+";\n")
print("dropped weight",sum(h["cw"] for h in H[24:]),"kept",sum(h["cw"] for h in H[:24]),"sum final",sum(h["w"] for h in H), "top6",sum(sorted([h["w"] for h in H])[-6:]))
print("cand mean conf",c.confidence_score[P.index].mean(),"naive",c[c.in_naive_top40==True].confidence_score.mean(), "s range complete",d.s.min(),d.s.max(),"b range cands",d.b[d.st>=4].min(),d.b[d.st>=4].max())
print([ (h["id"],h["s"]) for h in H[22:26]])
