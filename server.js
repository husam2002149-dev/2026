const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const ADMIN_PIN = process.env.ADMIN_PIN || '2026';
const FOOTBALL_API_KEY = process.env.FOOTBALL_API_KEY || '';
// WC 2026 competition ID on football-data.org is 2000 (FIFA World Cup)
const WC_COMPETITION = 2000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../dist')));

// ── DATABASE SETUP ──
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'votes.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant TEXT NOT NULL,
    match_id INTEGER NOT NULL,
    choice TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(participant, match_id)
  );
  CREATE TABLE IF NOT EXISTS results (
    match_id INTEGER PRIMARY KEY,
    result TEXT NOT NULL,
    home_score INTEGER,
    away_score INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS auto_sync (
    id INTEGER PRIMARY KEY,
    last_synced DATETIME
  );
`);

// ── HELPERS ──
const getVotes = () => {
  const rows = db.prepare('SELECT participant, match_id, choice FROM votes').all();
  const out = {};
  rows.forEach(r => {
    if (!out[r.participant]) out[r.participant] = {};
    out[r.participant][r.match_id] = r.choice;
  });
  return out;
};

const getResults = () => {
  const rows = db.prepare('SELECT match_id, result, home_score, away_score FROM results').all();
  const out = {};
  rows.forEach(r => { out[r.match_id] = { result: r.result, home: r.home_score, away: r.away_score }; });
  return out;
};

// ── ROUTES ──

// GET all votes + results
app.get('/api/data', (req, res) => {
  res.json({ votes: getVotes(), results: getResults() });
});

// POST vote
app.post('/api/vote', (req, res) => {
  const { participant, matchId, choice } = req.body;
  if (!participant || !matchId || !choice) return res.status(400).json({ error: 'Missing fields' });
  try {
    db.prepare(`
      INSERT INTO votes (participant, match_id, choice, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(participant, match_id) DO UPDATE SET choice=excluded.choice, updated_at=CURRENT_TIMESTAMP
    `).run(participant, matchId, choice);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST result (admin only)
app.post('/api/result', (req, res) => {
  const { pin, matchId, result, homeScore, awayScore } = req.body;
  if (pin !== ADMIN_PIN) return res.status(403).json({ error: 'Invalid PIN' });
  try {
    db.prepare(`
      INSERT INTO results (match_id, result, home_score, away_score, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(match_id) DO UPDATE SET result=excluded.result, home_score=excluded.home_score, away_score=excluded.away_score, updated_at=CURRENT_TIMESTAMP
    `).run(matchId, result, homeScore ?? null, awayScore ?? null);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE result (admin)
app.delete('/api/result/:matchId', (req, res) => {
  const { pin } = req.body;
  if (pin !== ADMIN_PIN) return res.status(403).json({ error: 'Invalid PIN' });
  db.prepare('DELETE FROM results WHERE match_id = ?').run(req.params.matchId);
  res.json({ ok: true });
});

// GET leaderboard
app.get('/api/leaderboard', (req, res) => {
  const votes = getVotes();
  const results = getResults();
  const PARTICIPANTS = [
    "أحمد العزة","أحمد العمرة","إسلام","بتول","بلال",
    "ثائر","حسام الدين","حنان","دالين","زيد",
    "طارق","عبد الرحمن","عبدالله","علي","ماهر",
    "محمد أبو سويد","محمد مزهر","محمود الطاهر","محمود النشرتي","يوسف"
  ];
  const board = PARTICIPANTS.map(name => {
    const pv = votes[name] || {};
    let pts = 0;
    Object.entries(results).forEach(([mid, r]) => {
      if (pv[parseInt(mid)]?.choice === r.result || pv[mid] === r.result) pts++;
    });
    return { name, points: pts, voted: Object.keys(pv).length };
  }).sort((a, b) => b.points - a.points || b.voted - a.voted);
  res.json(board);
});

// ── AUTO SYNC from football-data.org ──
const MATCH_MAP = {
  // football-data.org match ID → our local match ID
  // This gets populated after first sync
};

async function fetchLiveResults() {
  if (!FOOTBALL_API_KEY) return;
  try {
    const { default: fetch } = await import('node-fetch');
    const res = await fetch(
      `https://api.football-data.org/v4/competitions/${WC_COMPETITION}/matches?status=FINISHED`,
      { headers: { 'X-Auth-Token': FOOTBALL_API_KEY } }
    );
    if (!res.ok) return;
    const data = await res.json();
    const matches = data.matches || [];

    // We match by home/away team name against our local list
    const LOCAL_MATCHES = require('./matches.json');
    const TEAM_MAP = require('./teammap.json');

    matches.forEach(apiMatch => {
      const homeEn = apiMatch.homeTeam?.name;
      const awayEn = apiMatch.awayTeam?.name;
      const homeAr = TEAM_MAP[homeEn];
      const awayAr = TEAM_MAP[awayEn];
      if (!homeAr || !awayAr) return;

      const local = LOCAL_MATCHES.find(m => m.home === homeAr && m.away === awayAr);
      if (!local) return;

      const hs = apiMatch.score?.fullTime?.home;
      const as_ = apiMatch.score?.fullTime?.away;
      if (hs == null || as_ == null) return;

      const result = hs > as_ ? 'home' : as_ > hs ? 'away' : 'draw';
      db.prepare(`
        INSERT INTO results (match_id, result, home_score, away_score, updated_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(match_id) DO UPDATE SET result=excluded.result, home_score=excluded.home_score, away_score=excluded.away_score, updated_at=CURRENT_TIMESTAMP
      `).run(local.id, result, hs, as_);
    });

    db.prepare("INSERT OR REPLACE INTO auto_sync (id, last_synced) VALUES (1, CURRENT_TIMESTAMP)").run();
    console.log(`[AutoSync] Updated results at ${new Date().toISOString()}`);
  } catch (e) {
    console.error('[AutoSync] Error:', e.message);
  }
}

// Sync every 5 minutes
if (FOOTBALL_API_KEY) {
  fetchLiveResults();
  setInterval(fetchLiveResults, 5 * 60 * 1000);
}

// GET last sync time
app.get('/api/sync-status', (req, res) => {
  const row = db.prepare('SELECT last_synced FROM auto_sync WHERE id=1').get();
  res.json({ lastSynced: row?.last_synced || null, autoEnabled: !!FOOTBALL_API_KEY });
});

// Catch-all → serve React app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
