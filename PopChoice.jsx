import { useState } from "react";

const OMDB_KEY  = import.meta.env.VITE_OMDB_API_KEY;
const SAMBA_KEY = import.meta.env.VITE_SAMBANOVA_API_KEY;
console.log("SAMBA KEY:", SAMBA_KEY);
const MOODS = ["Fun", "Serious", "Inspiring", "Scary", "Romantic", "Action"];
const ERAS  = ["New", "Classic", "Either"];

export default function PopChoice() {
  const [screen, setScreen]       = useState("start");
  const [numPeople, setNumPeople] = useState(null);
  const [timeAvail, setTimeAvail] = useState("");
  const [currentP, setCurrentP]   = useState(0);
  const [responses, setResponses] = useState([]);
  const [fav, setFav]             = useState("");
  const [island, setIsland]       = useState("");
  const [era, setEra]             = useState("");
  const [mood, setMood]           = useState("");
  const [movie, setMovie]         = useState(null);
  const [poster, setPoster]       = useState(null);
  const [error, setError]         = useState("");
  const [allMovies, setAllMovies] = useState([]);

  const reset = () => {
    setScreen("start"); setCurrentP(0); setResponses([]);
    setAllMovies([]); setMovie(null); setPoster(null); setError("");
  };

  const startApp = () => {
    if (!numPeople || numPeople < 1) { setError("Enter at least 1 person."); return; }
    setError(""); setResponses([]); setAllMovies([]); setCurrentP(0);
    clearQ(); setScreen("questions");
  };

  const clearQ = () => { setFav(""); setIsland(""); setEra(""); setMood(""); };

  const nextPerson = () => {
    if (!fav.trim()) { setError("Please share your favourite movie!"); return; }
    setError("");
    const newResp = [...responses, { person: currentP + 1, fav, era, mood, island }];
    setResponses(newResp);
    if (currentP + 1 < numPeople) {
      setCurrentP(currentP + 1); clearQ();
    } else {
      getMovie(newResp);
    }
  };

  const getMovie = async (resp) => {
    setScreen("loading"); setError(""); setPoster(null);
    const excl = allMovies.map(m => m.title).join(", ");
    const summary = resp.map(r =>
      `Person ${r.person}: Fav: "${r.fav}". Era: ${r.era||"Any"}. Mood: ${r.mood||"Any"}. Island: "${r.island}".`
    ).join("\n");

    const prompt = `Recommend ONE movie for this group. People: ${resp.length}, time available: ${timeAvail}.
${summary}
${excl ? "Do not suggest: " + excl : ""}
Reply ONLY with JSON, no markdown, no extra text:
{"title":"TITLE (YEAR)","description":"plot summary in 2 sentences","why":"why this specific group will love it in 2 sentences"}`;

    try {
      const res = await fetch("/api/sambanova/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${SAMBA_KEY}`,
        },
        body: JSON.stringify({
          model: "Meta-Llama-3.3-70B-Instruct",
          max_tokens: 400,
          temperature: 0.3,
          messages: [
            { role: "system", content: "You are a movie recommendation API. Output only raw JSON. No markdown, no backticks." },
            { role: "user", content: prompt }
          ],
        }),
      });

      if (!res.ok) { const e = await res.json(); throw new Error(e.error?.message || "API error"); }
      const data = await res.json();
      const raw  = data.choices[0].message.content.trim();
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("No JSON in response");
      const m = JSON.parse(match[0]);
      setAllMovies(prev => [...prev, m]);
      setMovie(m);
      fetchPoster(m);
      setScreen("movie");
    } catch (e) {
      setError(e.message);
      setMovie({ title: "Oops!", description: "Something went wrong.", why: e.message });
      setScreen("movie");
    }
  };

  const fetchPoster = async (m) => {
    try {
      if (!OMDB_KEY) {
        console.warn("Missing OMDB API key; skipping poster fetch.");
        return;
      }

      const titleText = m.title.replace(/\s*\(\d{4}\)/, "").trim();
      const year = (m.title.match(/\((\d{4})\)/) || [])[1] || "";
      const baseUrl = "https://www.omdbapi.com/";

      const detailRes = await fetch(`${baseUrl}?apikey=${OMDB_KEY}&t=${encodeURIComponent(titleText)}${year ? "&y=" + year : ""}&type=movie`);
      const detailData = await detailRes.json();
      if (detailData.Response === "False") {
        console.warn("OMDB detail fetch failed:", detailData.Error);
      }
      if (detailData.Poster && detailData.Poster !== "N/A") {
        setPoster(detailData.Poster);
        return;
      }

      const searchRes = await fetch(`${baseUrl}?apikey=${OMDB_KEY}&s=${encodeURIComponent(titleText)}&type=movie`);
      const searchData = await searchRes.json();
      if (searchData.Response === "False") {
        console.warn("OMDB search fetch failed:", searchData.Error);
      }
      if (searchData.Search && searchData.Search.length) {
        const bestMatch = searchData.Search.find(item => item.Poster && item.Poster !== "N/A") || searchData.Search[0];
        if (bestMatch && bestMatch.Poster && bestMatch.Poster !== "N/A") {
          setPoster(bestMatch.Poster);
          return;
        }
        if (bestMatch && bestMatch.imdbID) {
          const byIdRes = await fetch(`${baseUrl}?apikey=${OMDB_KEY}&i=${bestMatch.imdbID}&plot=short`);
          const byIdData = await byIdRes.json();
          if (byIdData.Response === "False") {
            console.warn("OMDB id fetch failed:", byIdData.Error);
          }
          if (byIdData.Poster && byIdData.Poster !== "N/A") {
            setPoster(byIdData.Poster);
            return;
          }
        }
      }
    } catch (e) {
      console.warn("Poster fetch failed", e);
    }
  };

  const nextMovie = () => { setError(""); setPoster(null); getMovie(responses); };

  // ── Styles ──
  const s = {
    app:    { fontFamily:"'Nunito',sans-serif", background:"#0d1b3e", color:"#e8eeff", minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", padding:20 },
    wrap:   { width:"100%", maxWidth:360, display:"flex", flexDirection:"column", alignItems:"center", gap:14 },
    logo:   { fontFamily:"'Fredoka One',cursive", fontSize:"2.1rem", background:"linear-gradient(135deg,#ffd700,#ff8c00)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", backgroundClip:"text" },
    pnum:   { fontFamily:"'Fredoka One',cursive", fontSize:"2.8rem", color:"#4ade80" },
    qblock: { width:"100%", display:"flex", flexDirection:"column", gap:6 },
    lbl:    { fontWeight:700, fontSize:".88rem" },
    inp:    { width:"100%", background:"#243a6e", border:"2px solid transparent", borderRadius:11, padding:"11px 13px", color:"#e8eeff", fontFamily:"'Nunito',sans-serif", fontSize:".88rem", outline:"none" },
    ta:     { width:"100%", background:"#243a6e", border:"2px solid transparent", borderRadius:11, padding:"11px 13px", color:"#e8eeff", fontFamily:"'Nunito',sans-serif", fontSize:".88rem", outline:"none", resize:"none", minHeight:62 },
    btn:    { width:"100%", padding:13, background:"#4ade80", color:"#0d1b3e", fontFamily:"'Fredoka One',cursive", fontSize:"1.15rem", border:"none", borderRadius:13, cursor:"pointer", marginTop:2 },
    rbtn:   { background:"none", border:"1px solid #4ade80", color:"#4ade80", fontFamily:"'Nunito',sans-serif", fontSize:".82rem", padding:"7px 18px", borderRadius:20, cursor:"pointer", marginTop:2 },
    chips:  { display:"flex", flexWrap:"wrap", gap:6, width:"100%" },
    chip:   (a) => ({ padding:"6px 13px", borderRadius:20, background:a?"#4ade80":"#2e4482", color:a?"#0d1b3e":"#e8eeff", fontWeight:700, fontSize:".8rem", cursor:"pointer", userSelect:"none" }),
    dot:    (a) => ({ width:7, height:7, borderRadius:"50%", background:a?"#4ade80":"#2e4482" }),
    card:   { width:"100%", background:"#0d1b3e", borderRadius:16, overflow:"hidden", boxShadow:"0 14px 36px rgba(0,0,0,.4)" },
    posterWrapper: { position:"relative", width:"100%", height:310, overflow:"hidden", background:"#081426" },
    posterImg: { width:"100%", height:"100%", objectFit:"cover", display:"block" },
    posterOverlay: { position:"absolute", inset:0, background:"linear-gradient(180deg, rgba(13,27,62,0) 40%, rgba(13,27,62,0.9) 100%)" },
    posterTitle: { position:"absolute", left:18, right:18, bottom:18, color:"#fff", fontFamily:"'Fredoka One',cursive", fontSize:"1.5rem", lineHeight:1.1, textShadow:"0 10px 30px rgba(0,0,0,.7)" },
    posterFallback: { width:"100%", height:"100%", display:"flex", alignItems:"center", justifyContent:"center", color:"#cbd5e1", fontSize:"2.6rem", background:"linear-gradient(180deg,#0b1a36,#081426)" },
    mph:    { width:"100%", height:210, background:"linear-gradient(135deg,#1a2d5a,#243a6e)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"3.5rem" },
    minfo:  { padding:16 },
    mtitle: { fontFamily:"'Fredoka One',cursive", fontSize:"1.35rem", color:"#fff", marginBottom:7 },
    mdesc:  { fontSize:".88rem", color:"#e8eeff", lineHeight:1.6, marginBottom:12 },
    mwhy:   { background:"rgba(36,58,110,.94)", borderRadius:12, padding:12, fontSize:".83rem", color:"#e8eeff", lineHeight:1.6 },
    wlbl:   { fontWeight:800, color:"#4ade80", display:"block", marginBottom:3, fontSize:".72rem", textTransform:"uppercase", letterSpacing:".5px" },
    err:    { color:"#f87171", fontSize:".83rem", textAlign:"center" },
    spin:   { width:42, height:42, border:"4px solid #2e4482", borderTop:"4px solid #4ade80", borderRadius:"50%", animation:"spin 0.8s linear infinite" },
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka+One&family=Nunito:wght@400;700;800&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
      `}</style>
      <div style={s.app}>
        <div style={s.wrap}>

          {/* ── START ── */}
          {screen === "start" && <>
            <div style={{fontSize:52}}>🍿</div>
            <div style={s.logo}>PopChoice</div>
            <div style={s.qblock}>
              <label style={s.lbl}>How many people?</label>
              <input style={s.inp} type="number" min="1" max="20" value={numPeople||""} placeholder="e.g. 5"
                onChange={e => setNumPeople(parseInt(e.target.value) || null)} />
            </div>
            <div style={s.qblock}>
              <label style={s.lbl}>How much time do you have?</label>
              <input style={s.inp} type="text" value={timeAvail}
                onChange={e => setTimeAvail(e.target.value)} placeholder="e.g. 2 hours 30 minutes" />
            </div>
            <button style={s.btn} onClick={startApp}>Start</button>
            {error && <div style={s.err}>{error}</div>}
          </>}

          {/* ── QUESTIONS ── */}
          {screen === "questions" && <>
            <div style={{fontSize:52}}>🍿</div>
            <div style={s.pnum}>{currentP + 1} <span style={{fontSize:"1rem",color:"#8899cc"}}>of {numPeople}</span></div>
            <div style={{display:"flex", gap:6, justifyContent:"center"}}>
              {Array.from({length:numPeople}).map((_,i) => (
                <div key={i} style={s.dot(i === currentP)} />
              ))}
            </div>
            <div style={s.qblock}>
              <label style={s.lbl}>What's your favourite movie and why?</label>
              <textarea style={s.ta}
                placeholder="e.g. The Shawshank Redemption because it taught me to never give up..."
                value={fav} onChange={e => setFav(e.target.value)} />
            </div>
            <div style={s.qblock}>
              <label style={s.lbl}>New or a classic?</label>
              <div style={s.chips}>
                {ERAS.map(v => (
                  <div key={v} style={s.chip(era === v)} onClick={() => setEra(era === v ? "" : v)}>{v}</div>
                ))}
              </div>
            </div>
            <div style={s.qblock}>
              <label style={s.lbl}>What are you in the mood for?</label>
              <div style={s.chips}>
                {MOODS.map(v => (
                  <div key={v} style={s.chip(mood === v)} onClick={() => setMood(mood === v ? "" : v)}>{v}</div>
                ))}
              </div>
            </div>
            <div style={s.qblock}>
              <label style={s.lbl}>Famous island companion and why?</label>
              <textarea style={s.ta}
                placeholder="e.g. Tom Hanks because he is really funny..."
                value={island} onChange={e => setIsland(e.target.value)} />
            </div>
            <button style={s.btn} onClick={nextPerson}>
              {currentP === numPeople - 1 ? "Get Movie 🎬" : "Next Person →"}
            </button>
            {error && <div style={s.err}>{error}</div>}
          </>}

          {/* ── LOADING ── */}
          {screen === "loading" && <>
            <div style={{fontSize:52}}>🍿</div>
            <div style={s.spin} />
            <div style={{color:"#8899cc", fontWeight:600, textAlign:"center"}}>
              Finding the perfect movie for your group...
            </div>
          </>}

          {/* ── MOVIE ── */}
          {screen === "movie" && movie && <>
            <div style={s.card}>
              <div style={{
                ...s.posterWrapper,
                backgroundImage: poster ? `url(${poster})` : undefined,
                backgroundSize: poster ? "cover" : undefined,
                backgroundPosition: poster ? "center" : undefined,
              }}>
                {!poster && <div style={s.posterFallback}>🎬</div>}
                <div style={s.posterOverlay} />
                <div style={s.posterTitle}>{movie.title}</div>
              </div>
              <div style={s.minfo}>
                <div style={s.mdesc}>{movie.description}</div>
                <div style={s.mwhy}>
                  <span style={s.wlbl}>✨ Why this movie?</span>
                  {movie.why}
                </div>
              </div>
            </div>
            <button style={s.btn} onClick={nextMovie}>Next Movie</button>
            <button style={s.rbtn} onClick={reset}>↩ Start Over</button>
            {error && <div style={s.err}>{error}</div>}
          </>}

        </div>
      </div>
    </>
  );
}
