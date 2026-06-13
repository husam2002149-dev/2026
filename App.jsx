import { useState, useEffect, useCallback } from "react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { PARTICIPANTS, MATCHES, FLAGS, GC, isLocked, getTimeLeft, calcPoints, doExport } from "./data.js";

const API = "/api";
const ADMIN_PIN = "2026";

// ── API HELPERS ──
async function apiFetch(path) {
  const r = await fetch(API + path);
  return r.json();
}
async function apiPost(path, body) {
  const r = await fetch(API + path, { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(body) });
  return r.json();
}

// ── MATCH CARD ──
function MatchCard({ match, myVote, results, allVotes, onVote }) {
  const locked = isLocked(match);
  const tl = getTimeLeft(match);
  const res = results[match.id];
  const stats = { home:0, away:0, draw:0 };
  PARTICIPANTS.forEach(p => { const v = allVotes[p]?.[match.id]; if(v) stats[v]++; });
  const total = stats.home + stats.away + stats.draw;
  const pct = v => total ? Math.round(v/total*100) : 0;

  return (
    <div style={{background:"#0f1923",border:`1px solid ${res?"#166534":locked?"#1a2332":"#1e3a5f"}`,borderRadius:13,marginBottom:10,overflow:"hidden"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 12px",background:"#080d13",borderBottom:"1px solid #0d1520"}}>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <span style={{background:GC[match.group],color:"#000",fontWeight:900,fontSize:10,padding:"2px 7px",borderRadius:8}}>{match.group}</span>
          <span style={{color:"#334155",fontSize:10}}>{match.round}</span>
        </div>
        <div style={{display:"flex",gap:5,alignItems:"center"}}>
          {tl && !locked && <span style={{color:"#f59e0b",fontSize:10}}>⏰ {tl}</span>}
          {locked && !res && <span style={{background:"#450a0a",color:"#fca5a5",fontSize:10,padding:"2px 6px",borderRadius:7}}>🔒</span>}
          {res && (
            <span style={{background:"#14532d",color:"#4ade80",fontSize:10,padding:"2px 8px",borderRadius:7,fontWeight:700}}>
              {res.home_score != null ? `${res.home_score} - ${res.away_score}` : "✓"}{" "}
              {res.result==="home"?`فوز ${match.home}`:res.result==="away"?`فوز ${match.away}`:"تعادل"}
            </span>
          )}
          <span style={{color:"#1e293b",fontSize:9}}>{match.date.slice(5).replace("-","/")} {match.time}</span>
        </div>
      </div>

      <div style={{padding:"12px 12px 10px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{textAlign:"center",flex:1}}>
            <div style={{fontSize:26}}>{FLAGS[match.home]||"🏳️"}</div>
            <div style={{color:"#cbd5e1",fontWeight:700,fontSize:12,marginTop:4}}>{match.home}</div>
          </div>
          <div style={{textAlign:"center",padding:"0 6px"}}>
            <div style={{color:"#ffd700",fontWeight:900,fontSize:16}}>VS</div>
            <div style={{color:"#1e293b",fontSize:9}}>#{match.id}</div>
          </div>
          <div style={{textAlign:"center",flex:1}}>
            <div style={{fontSize:26}}>{FLAGS[match.away]||"🏳️"}</div>
            <div style={{color:"#cbd5e1",fontWeight:700,fontSize:12,marginTop:4}}>{match.away}</div>
          </div>
        </div>

        <div style={{display:"flex",gap:5,marginBottom:8}}>
          {[
            {key:"home",label:match.home,icon:FLAGS[match.home]||"🏳️"},
            {key:"draw",label:"تعادل",icon:"🤝"},
            {key:"away",label:match.away,icon:FLAGS[match.away]||"🏳️"},
          ].map(opt => {
            const sel = myVote===opt.key;
            const correct = res?.result && opt.key===res.result;
            const wrong = res?.result && sel && opt.key!==res.result;
            return (
              <button key={opt.key} disabled={locked} onClick={()=>onVote(match.id, opt.key)} style={{
                flex:1,padding:"7px 3px",borderRadius:8,
                border: correct&&sel?"2px solid #4ade80": wrong?"2px solid #f87171": sel?"2px solid #ffd700":"1px solid #1e293b",
                background: correct&&sel?"#14532d22": wrong?"#45090922": sel?"#ffd70015":"#080d13",
                color: correct&&sel?"#4ade80": wrong?"#f87171": sel?"#ffd700":"#475569",
                fontWeight:sel?700:400,fontSize:10,cursor:locked?"not-allowed":"pointer",
                opacity:locked&&!sel?0.35:1,transition:"all 0.15s",lineHeight:1.3
              }}>
                <div style={{fontSize:14,marginBottom:2}}>{opt.icon}</div>
                <div style={{fontSize:9}}>{opt.label}</div>
                {correct&&sel && <div style={{fontSize:9,color:"#4ade80"}}>✓ صح</div>}
                {wrong && <div style={{fontSize:9,color:"#f87171"}}>✗ خطأ</div>}
              </button>
            );
          })}
        </div>

        <div style={{color:"#1e293b",fontSize:9,marginBottom:3}}>تصويت المجموعة ({total}/{PARTICIPANTS.length})</div>
        {[
          {key:"home",label:match.home,color:"#3b82f6"},
          {key:"draw",label:"تعادل",color:"#8b5cf6"},
          {key:"away",label:match.away,color:"#10b981"},
        ].map(bar=>(
          <div key={bar.key} style={{display:"flex",alignItems:"center",gap:5,marginBottom:2}}>
            <span style={{color:"#334155",fontSize:9,width:58,textAlign:"right",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{bar.label}</span>
            <div style={{flex:1,background:"#111827",borderRadius:3,height:4}}>
              <div style={{width:`${pct(stats[bar.key])}%`,height:"100%",background:bar.color,borderRadius:3,transition:"width 0.4s"}}/>
            </div>
            <span style={{color:"#334155",fontSize:9,width:22}}>{pct(stats[bar.key])}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── LEADERBOARD ──
function Leaderboard({ votes, results }) {
  const hasR = Object.keys(results).length > 0;
  const scores = PARTICIPANTS.map(name => ({
    name, pts: calcPoints(name, votes, results),
    voted: Object.keys(votes[name]||{}).length
  })).sort((a,b)=>b.pts-a.pts||b.voted-a.voted);
  const max = scores[0]?.pts || 1;
  const medals = ["🥇","🥈","🥉"];

  return (
    <div style={{background:"#0f1923",border:"1px solid #1e3a5f",borderRadius:13,overflow:"hidden"}}>
      <div style={{padding:"12px 14px",background:"#080d13",borderBottom:"1px solid #0d1520",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <h3 style={{margin:0,color:"#ffd700",fontSize:14,fontWeight:900}}>🏆 لوحة المتصدرين</h3>
        <span style={{color:"#334155",fontSize:11}}>{hasR?`${Object.keys(results).length} نتيجة`:"في انتظار النتائج"}</span>
      </div>
      {scores.map((s,i)=>(
        <div key={s.name} style={{
          display:"flex",alignItems:"center",gap:8,padding:"10px 14px",
          borderBottom:"1px solid #080d13",
          background:i===0?"#ffd70008":i===1?"#ffffff04":i===2?"#cd7f3208":"transparent"
        }}>
          <span style={{fontSize:16,width:24,textAlign:"center",flexShrink:0}}>
            {i<3?medals[i]:<span style={{color:"#334155",fontSize:12}}>{i+1}</span>}
          </span>
          <span style={{flex:1,color:i<3?"#e2e8f0":"#94a3b8",fontSize:13,fontWeight:i<3?700:400}}>{s.name}</span>
          {hasR && (
            <div style={{width:70,background:"#111827",borderRadius:4,height:5}}>
              <div style={{width:`${(s.pts/max)*100}%`,height:"100%",borderRadius:4,
                background:i===0?"#ffd700":i===1?"#c0c0c0":i===2?"#cd7f32":"#3b82f6"}}/>
            </div>
          )}
          {hasR && <span style={{color:i===0?"#ffd700":i===1?"#c0c0c0":i===2?"#cd7f32":"#64748b",fontSize:14,fontWeight:700,width:24,textAlign:"center"}}>{s.pts}</span>}
          <span style={{color:"#334155",fontSize:10,width:36,textAlign:"left"}}>{s.voted}/{MATCHES.length}</span>
        </div>
      ))}
    </div>
  );
}

// ── ADMIN TAB ──
function AdminTab({ results, syncStatus, onSaveResult, onRefreshSync }) {
  const [pin, setPin] = useState("");
  const [authed, setAuthed] = useState(false);
  const [pinErr, setPinErr] = useState(false);
  const [round, setRound] = useState("الجولة الأولى");
  const [saving, setSaving] = useState({});
  const rounds = ["الجولة الأولى","الجولة الثانية","الجولة الثالثة"];

  const tryLogin = () => {
    if (pin === ADMIN_PIN) { setAuthed(true); setPinErr(false); }
    else { setPinErr(true); setPin(""); }
  };

  if (!authed) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:320}}>
      <div style={{background:"#0f1923",border:"1px solid #7c2d12",borderRadius:16,padding:28,width:"100%",maxWidth:300,textAlign:"center"}}>
        <div style={{fontSize:36,marginBottom:10}}>🔐</div>
        <div style={{color:"#fb923c",fontWeight:800,fontSize:15,marginBottom:4}}>لوحة الإدارة</div>
        <div style={{color:"#475569",fontSize:11,marginBottom:20}}>أدخل الرقم السري للمتابعة</div>
        <input type="password" value={pin}
          onChange={e=>{setPin(e.target.value);setPinErr(false);}}
          onKeyDown={e=>e.key==="Enter"&&tryLogin()}
          placeholder="••••" maxLength={6}
          style={{width:"100%",padding:"11px 14px",background:"#080d13",color:"#e2e8f0",
            border:pinErr?"2px solid #f87171":"1.5px solid #1e3a5f",
            borderRadius:9,fontSize:20,textAlign:"center",letterSpacing:6,
            outline:"none",boxSizing:"border-box",direction:"ltr"}}
        />
        {pinErr && <div style={{color:"#f87171",fontSize:12,marginTop:8}}>❌ رقم سري خاطئ</div>}
        <button onClick={tryLogin} style={{width:"100%",marginTop:14,padding:11,
          background:"linear-gradient(135deg,#7c2d12,#9a3412)",border:"1.5px solid #fb923c",
          borderRadius:9,color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer"}}>
          دخول ⟵
        </button>
      </div>
    </div>
  );

  const handleResult = async (matchId, choice) => {
    setSaving(p=>({...p,[matchId]:true}));
    await onSaveResult(matchId, choice);
    setSaving(p=>({...p,[matchId]:false}));
  };

  return (
    <div>
      {/* Auto sync status */}
      <div style={{background:"#0f1923",border:`1px solid ${syncStatus?.autoEnabled?"#1e3a5f":"#1e293b"}`,borderRadius:12,padding:12,marginBottom:12}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{color:syncStatus?.autoEnabled?"#38bdf8":"#475569",fontSize:12,fontWeight:700}}>
              {syncStatus?.autoEnabled?"🔄 تحديث تلقائي مفعّل":"⚙️ تحديث تلقائي"}
            </div>
            <div style={{color:"#334155",fontSize:10,marginTop:2}}>
              {syncStatus?.autoEnabled
                ? (syncStatus.lastSynced?`آخر تحديث: ${new Date(syncStatus.lastSynced).toLocaleTimeString("ar")}`:"لم يتم التحديث بعد")
                : "أضف FOOTBALL_API_KEY لتفع��ل النتائج التلقائية"}
            </div>
          </div>
          <button onClick={onRefreshSync} style={{background:"#1e293b",border:"none",color:"#64748b",fontSize:11,padding:"5px 10px",borderRadius:7,cursor:"pointer"}}>
            🔄 تحديث
          </button>
        </div>
      </div>

      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <div style={{color:"#fb923c",fontSize:12,fontWeight:700}}>📝 إدخال النتائج يدوياً</div>
        <button onClick={()=>setAuthed(false)} style={{background:"#1e293b",border:"none",color:"#64748b",fontSize:11,padding:"5px 10px",borderRadius:7,cursor:"pointer"}}>
          🔒 خروج
        </button>
      </div>

      <div style={{display:"flex",gap:5,marginBottom:10}}>
        {rounds.map(r=>(
          <button key={r} onClick={()=>setRound(r)} style={{
            flex:1,padding:"7px 4px",borderRadius:8,fontSize:10,cursor:"pointer",
            border:round===r?"2px solid #fb923c":"1px solid #1e293b",
            background:round===r?"#7c2d1222":"#080d13",
            color:round===r?"#fb923c":"#475569",fontWeight:round===r?700:400
          }}>{r}</button>
        ))}
      </div>

      {MATCHES.filter(m=>m.round===round).map(m=>{
        const res = results[m.id];
        return (
          <div key={m.id} style={{background:"#0f1923",border:`1px solid ${res?"#166534":"#1e293b"}`,borderRadius:10,padding:"10px 12px",marginBottom:8}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <span style={{color:"#94a3b8",fontSize:11,fontWeight:600}}>
                {FLAGS[m.home]||"🏳️"} {m.home} × {m.away} {FLAGS[m.away]||"🏳️"}
              </span>
              <div style={{display:"flex",gap:4,alignItems:"center"}}>
                {res && <span style={{background:"#14532d",color:"#4ade80",fontSize:9,padding:"2px 6px",borderRadius:5}}>✓ مدخلة</span>}
                {saving[m.id] && <span style={{color:"#f59e0b",fontSize:9}}>💾...</span>}
                <span style={{color:"#1e293b",fontSize:9}}>{m.date.slice(5).replace("-","/")} {m.time}</span>
              </div>
            </div>
            <div style={{display:"flex",gap:5}}>
              {[{key:"home",label:`فوز ${m.home}`},{key:"draw",label:"تعادل"},{key:"away",label:`فوز ${m.away}`}].map(opt=>(
                <button key={opt.key} onClick={()=>handleResult(m.id, res?.result===opt.key?null:opt.key)} style={{
                  flex:1,padding:"6px 4px",borderRadius:7,fontSize:10,cursor:"pointer",
                  border:res?.result===opt.key?"2px solid #4ade80":"1px solid #1e293b",
                  background:res?.result===opt.key?"#14532d44":"#080d13",
                  color:res?.result===opt.key?"#4ade80":"#475569",
                  fontWeight:res?.result===opt.key?700:400
                }}>{opt.label}</button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── EXPORT TAB ──
function ExportTab({ votes, results, onExport }) {
  const [done, setDone] = useState(false);
  const total = PARTICIPANTS.reduce((s,p)=>s+Object.keys(votes[p]||{}).length,0);
  const voters = PARTICIPANTS.filter(p=>Object.keys(votes[p]||{}).length>0).length;
  const handle = () => { onExport(); setDone(true); setTimeout(()=>setDone(false),4000); };

  return (
    <div style={{background:"#0f1923",border:"1px solid #1e3a5f",borderRadius:13,padding:18}}>
      <h3 style={{color:"#ffd700",margin:"0 0 14px",fontSize:15}}>📥 تصدير البيانات</h3>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:16}}>
        {[
          {l:"إجمالي التصويتات",v:total},
          {l:"المشاركون",v:`${voters}/${PARTICIPANTS.length}`},
          {l:"نتائج مدخلة",v:`${Object.keys(results).length}/${MATCHES.length}`},
        ].map(s=>(
          <div key={s.l} style={{background:"#080d13",border:"1px solid #1e293b",borderRadius:9,padding:"10px 6px",textAlign:"center"}}>
            <div style={{color:"#ffd700",fontWeight:900,fontSize:17}}>{s.v}</div>
            <div style={{color:"#334155",fontSize:9,marginTop:3}}>{s.l}</div>
          </div>
        ))}
      </div>
      <button onClick={handle} style={{
        width:"100%",padding:13,
        background:"linear-gradient(135deg,#1e4d2b,#2d7a4a)",
        border:"1.5px solid #10b981",borderRadius:10,
        color:"#fff",fontWeight:700,fontSize:14,cursor:"pointer"
      }}>⬇️ تحميل ملف CSV (Excel)</button>
      {done && <div style={{color:"#4ade80",fontSize:12,textAlign:"center",marginTop:8}}>✅ تم بدء التحميل!</div>}
      <div style={{color:"#1e3a5f",fontSize:11,textAlign:"center",marginTop:6}}>يفتح في Excel أو Google Sheets</div>
    </div>
  );
}

// ── MAIN APP ──
export default function App() {
  const [votes, setVotes]           = useState({});
  const [results, setResults]       = useState({});
  const [syncStatus, setSyncStatus] = useState(null);
  const [user, setUser]             = useState(PARTICIPANTS[0]);
  const [tab, setTab]               = useState("matches");
  const [round, setRound]           = useState("الجولة الأولى");
  const [toast, setToast]           = useState(null);
  const [loading, setLoading]       = useState(true);

  const showToast = (msg, color="#10b981") => {
    setToast({msg,color}); setTimeout(()=>setToast(null),2500);
  };

  const loadData = useCallback(async () => {
    try {
      const d = await apiFetch("/data");
      setVotes(d.votes || {});
      setResults(d.results || {});
    } catch(e) { console.error(e); }
    setLoading(false);
  }, []);

  const loadSync = async () => {
    try { const s = await apiFetch("/sync-status"); setSyncStatus(s); } catch(_){}
  };

  useEffect(()=>{
    loadData();
    loadSync();
    const t = setInterval(loadData, 20000);
    return ()=>clearInterval(t);
  },[loadData]);

  const handleVote = async (matchId, choice) => {
    const m = MATCHES.find(m=>m.id===matchId);
    if (isLocked(m)) return;
    // Optimistic update
    setVotes(prev => ({...prev, [user]:{...(prev[user]||{}), [matchId]:choice}}));
    try {
      await apiPost("/vote", { participant: user, matchId, choice });
      showToast("✅ تم حفظ تصويتك!");
    } catch(_) {
      showToast("❌ خطأ في الحفظ", "#ef4444");
      loadData();
    }
  };

  const handleSaveResult = async (matchId, choice) => {
    if (!choice) {
      // delete result not implemented in this minimal version — just ignore
      return;
    }
    try {
      await apiPost("/result", { pin: ADMIN_PIN, matchId, result: choice });
      setResults(prev=>({...prev,[matchId]:{result:choice}}));
      showToast("✅ تم حفظ النتيجة!");
    } catch(_) {
      showToast("❌ خطأ في الحفظ","#ef4444");
    }
  };

  const myPts   = calcPoints(user, votes, results);
  const myVoted = Object.keys(votes[user]||{}).length;
  const totalVoters = PARTICIPANTS.filter(p=>Object.keys(votes[p]||{}).length>0).length;
  const rounds  = ["الجولة الأولى","الجولة الثانية","الجولة الثالثة"];

  if (loading) return (
    <div style={{background:"#060d14",minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",direction:"rtl"}}>
      <div style={{color:"#ffd700",fontSize:18,textAlign:"center"}}>
        <div style={{fontSize:40,marginBottom:10}}>⚽</div>جاري التحميل...
      </div>
    </div>
  );

  return (
    <div style={{background:"#060d14",minHeight:"100vh",fontFamily:"'Segoe UI',Tahoma,Arial,sans-serif",direction:"rtl",color:"#e2e8f0"}}>
      <div style={{maxWidth:520,margin:"0 auto"}}>

        {/* HEADER */}
        <div style={{background:"linear-gradient(135deg,#080d1a,#0d1f3c)",padding:"16px 14px 12px",borderBottom:"1px solid #ffd70022",position:"sticky",top:0,zIndex:100}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
            <div>
              <h1 style={{margin:0,fontSize:17,fontWeight:900,background:"linear-gradient(90deg,#ffd700,#ff8c00)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>
                🏆 كأس العالم 2026
              </h1>
              <div style={{color:"#334155",fontSize:10,marginTop:2}}>{totalVoters}/{PARTICIPANTS.length} مشارك • {MATCHES.length} مباراة</div>
            </div>
            <div style={{textAlign:"left"}}>
              <div style={{color:"#ffd700",fontWeight:900,fontSize:15}}>{myPts} نقطة</div>
              <div style={{color:"#475569",fontSize:10}}>{myVoted}/{MATCHES.length} صوّتت</div>
            </div>
          </div>
          <select value={user} onChange={e=>setUser(e.target.value)} style={{
            width:"100%",marginTop:10,padding:"8px 10px",
            background:"#0a1628",color:"#e2e8f0",border:"1px solid #1e3a5f",
            borderRadius:8,fontSize:13,cursor:"pointer",direction:"rtl"
          }}>
            {PARTICIPANTS.map(p=>{
              const pts=calcPoints(p,votes,results);
              const cnt=Object.keys(votes[p]||{}).length;
              return <option key={p} value={p}>{p} — {pts} نقطة ({cnt}/{MATCHES.length})</option>;
            })}
          </select>
        </div>

        {/* TABS */}
        <div style={{display:"flex",padding:"10px 10px 0",gap:5}}>
          {[{k:"matches",l:"🏟️ مباريات"},{k:"leaderboard",l:"🏆 ترتيب"},{k:"export",l:"📥 تصدير"},{k:"admin",l:"⚙️ نتائج"}].map(t=>(
            <button key={t.k} onClick={()=>setTab(t.k)} style={{
              flex:1,padding:"8px 2px",borderRadius:8,
              border:tab===t.k?"2px solid #ffd700":"1px solid #1e293b",
              background:tab===t.k?"#ffd70010":"#080d13",
              color:tab===t.k?"#ffd700":"#475569",
              fontWeight:tab===t.k?700:400,fontSize:10,cursor:"pointer"
            }}>{t.l}</button>
          ))}
        </div>

        <div style={{padding:10}}>
          {tab==="matches" && (
            <>
              <div style={{display:"flex",gap:5,marginBottom:10}}>
                {rounds.map(r=>(
                  <button key={r} onClick={()=>setRound(r)} style={{
                    flex:1,padding:"6px 3px",borderRadius:7,fontSize:9,cursor:"pointer",
                    border:round===r?"2px solid #3b82f6":"1px solid #1e293b",
                    background:round===r?"#1e3a5f22":"#080d13",
                    color:round===r?"#93c5fd":"#334155",fontWeight:round===r?700:400
                  }}>{r}</button>
                ))}
              </div>
              {MATCHES.filter(m=>m.round===round).map(m=>(
                <MatchCard key={m.id} match={m}
                  myVote={votes[user]?.[m.id]}
                  results={results} allVotes={votes}
                  onVote={handleVote}
                />
              ))}
            </>
          )}
          {tab==="leaderboard" && <Leaderboard votes={votes} results={results}/>}
          {tab==="export"      && <ExportTab votes={votes} results={results} onExport={()=>doExport(votes,results)}/>}
          {tab==="admin"       && <AdminTab results={results} syncStatus={syncStatus} onSaveResult={handleSaveResult} onRefreshSync={loadSync}/>}
        </div>
      </div>

      {toast && (
        <div style={{position:"fixed",bottom:20,left:"50%",transform:"translateX(-50%)",
          background:toast.color,color:"#fff",padding:"9px 22px",borderRadius:20,
          fontWeight:700,fontSize:13,boxShadow:"0 4px 20px #00000066",zIndex:999,whiteSpace:"nowrap"}}>
          {toast.msg}
        </div>
      )}
      <SpeedInsights />
    </div>
  );
}
