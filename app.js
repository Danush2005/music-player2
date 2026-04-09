/* ═══════════════════════════════════════════
   MoodSync — Frontend App Logic
   ═══════════════════════════════════════════ */

let selectedMood = null;
let selectedLang = 'english';
let currentAnalysis = null;
let spotifyConnected = false;

// ─── INIT ───
document.addEventListener('DOMContentLoaded', () => {
  checkUrlParams();
  checkSpotifyStatus();
  bindMoodCards();
  bindLangPills();
  bindNavTabs();

  // Enter key in search
  document.getElementById('spotify-search-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') searchSpotify();
  });
});

function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('spotify_connected')) {
    showToast('✅ Spotify connected successfully!');
    spotifyConnected = true;
    updateSpotifyUI(true);
    window.history.replaceState({}, '', '/');
  }
  if (params.get('spotify_error')) {
    showToast('❌ Spotify connection failed. Check your credentials.');
    window.history.replaceState({}, '', '/');
  }
}

async function checkSpotifyStatus() {
  try {
    const res = await fetch('/api/spotify/token');
    const data = await res.json();
    spotifyConnected = data.connected;
    updateSpotifyUI(data.connected);
  } catch {}
}

function updateSpotifyUI(connected) {
  const btn = document.getElementById('spotify-status');
  if (connected) {
    btn.className = 'spotify-btn connected';
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg> Spotify ✓`;
    btn.onclick = null;
  } else {
    btn.className = 'spotify-btn disconnected';
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg> Connect Spotify`;
    btn.onclick = connectSpotify;
  }
}

function connectSpotify() {
  window.location.href = '/spotify/login';
}

// ─── TABS ───
function bindNavTabs() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'tasks') loadTasks();
      if (btn.dataset.tab === 'stats') loadStats();
    });
  });
}

// ─── MOOD CARDS ───
function bindMoodCards() {
  document.querySelectorAll('.mood-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.mood-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedMood = card.dataset.mood;
    });
  });
}

// ─── LANG PILLS ───
function bindLangPills() {
  document.querySelectorAll('.lang-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.lang-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedLang = pill.dataset.lang;
    });
  });
}

// ─── ANALYZE MOOD ───
async function analyzeMood() {
  if (!selectedMood) {
    showToast('⚠️ Please select a mood first!');
    return;
  }

  const btn = document.getElementById('analyzeBtn');
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = '⚙️ Analyzing...';

  const note = document.getElementById('mood-note').value;

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood: selectedMood, language: selectedLang, note })
    });
    const data = await res.json();
    currentAnalysis = data;
    renderResults(data);
  } catch (e) {
    showToast('❌ Error analyzing mood. Is the server running?');
  } finally {
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = '✨ Analyze My Mood';
  }
}

function renderResults(data) {
  const panel = document.getElementById('results-panel');
  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Tip
  document.getElementById('result-tip').textContent = data.tip;

  // Tasks
  const taskList = document.getElementById('task-results');
  taskList.innerHTML = data.tasks.map((task, i) => `
    <div class="task-item" id="result-task-${i}">
      <div class="task-check" onclick="toggleResultTask(${i})">✓</div>
      <div class="task-text">${task}</div>
    </div>
  `).join('');

  // Music — show search queries as chips + search button
  const musicList = document.getElementById('music-results');
  musicList.innerHTML = `
    <p style="font-size:0.78rem; color:var(--text2); font-family:var(--font-mono); margin-bottom:0.8rem;">
      Suggested searches for <strong style="color:var(--g)">${data.language}</strong> ${data.mood} mood:
    </p>
    ${data.music_queries.map(q => `
      <span class="query-chip" onclick="searchAndShowMusic('${q.replace(/'/g, "\\'")}')">
        🎵 ${q}
      </span>
    `).join('')}
    ${!spotifyConnected ? `
      <div style="margin-top:0.8rem; font-size:0.75rem; font-family:var(--font-mono); color:var(--text3);">
        <a onclick="connectSpotify()" style="color:#1db954; cursor:pointer; text-decoration:underline">Connect Spotify</a> to play songs directly
      </div>
    ` : ''}
  `;
}

function toggleResultTask(i) {
  const el = document.getElementById(`result-task-${i}`);
  el.classList.toggle('completed');
  const check = el.querySelector('.task-check');
  check.style.background = el.classList.contains('completed') ? 'var(--g)' : '';
  check.style.borderColor = el.classList.contains('completed') ? 'var(--g)' : '';
  check.style.color = el.classList.contains('completed') ? '#000' : '';
}

async function searchAndShowMusic(query) {
  // Switch to music tab
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelector('[data-tab="music"]').classList.add('active');
  document.getElementById('tab-music').classList.add('active');

  document.getElementById('spotify-search-input').value = query;
  await searchSpotify();
}

// ─── TASKS TAB ───
async function loadTasks() {
  const board = document.getElementById('tasks-board');
  board.innerHTML = '<div class="loading-pulse">Loading tasks...</div>';
  try {
    const res = await fetch('/api/tasks');
    const tasks = await res.json();
    if (!tasks.length) {
      board.innerHTML = '<div class="loading-pulse">No tasks yet. Analyze a mood first!</div>';
      return;
    }
    const completed = tasks.filter(t => t.completed).length;
    const pct = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
    board.innerHTML = `
      <div class="tasks-board-header">
        <span style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text2)">${tasks.length} tasks • ${completed} done</span>
        <span style="font-family:var(--font-mono); font-size:0.75rem; color:var(--g)">${pct}% complete</span>
      </div>
      <div class="tasks-progress-bar">
        <div class="tasks-progress-fill" style="width:${pct}%"></div>
      </div>
      ${tasks.map(t => `
        <div class="task-item ${t.completed ? 'completed' : ''}" id="task-${t.id}">
          <div class="task-check" onclick="completeTask(${t.id})">${t.completed ? '✓' : ''}</div>
          <div class="task-text">${t.task}</div>
          <span class="task-mood-badge">${t.mood}</span>
        </div>
      `).join('')}
    `;
  } catch {
    board.innerHTML = '<div class="loading-pulse">Failed to load tasks.</div>';
  }
}

async function completeTask(id) {
  try {
    await fetch(`/api/tasks/${id}/complete`, { method: 'PUT' });
    const el = document.getElementById(`task-${id}`);
    el.classList.add('completed');
    const check = el.querySelector('.task-check');
    check.innerHTML = '✓';
    check.style.background = 'var(--g)';
    check.style.borderColor = 'var(--g)';
    check.style.color = '#000';
    showToast('✅ Task marked complete!');
  } catch {}
}

// ─── SPOTIFY SEARCH ───
async function searchSpotify() {
  const query = document.getElementById('spotify-search-input').value.trim();
  if (!query) return;

  const container = document.getElementById('spotify-results');
  container.innerHTML = '<div class="loading-pulse" style="grid-column:1/-1">Searching Spotify...</div>';

  try {
    const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();

    if (data.error === 'Not authenticated') {
      container.innerHTML = `
        <div class="spotify-not-connected">
          <div style="font-size:2rem; margin-bottom:0.5rem">🎵</div>
          Connect Spotify to search and play songs<br>
          <span class="connect-link" onclick="connectSpotify()">→ Connect Spotify Now</span>
        </div>`;
      return;
    }

    if (!data.tracks || !data.tracks.length) {
      container.innerHTML = '<div class="loading-pulse" style="grid-column:1/-1">No results found. Try a different search.</div>';
      return;
    }

    container.innerHTML = data.tracks.map(track => `
      <div class="track-card" onclick="playTrack('${track.uri}', '${escapeQuotes(track.name)}', '${escapeQuotes(track.artist)}', '${track.preview_url || ''}', '${track.image || ''}', '${track.external_url}')">
        ${track.image
          ? `<img class="track-img" src="${track.image}" alt="album">`
          : `<div class="track-img-placeholder">🎵</div>`}
        <div class="track-info">
          <div class="track-name">${track.name}</div>
          <div class="track-artist">${track.artist} • ${track.album}</div>
        </div>
        <button class="track-play-btn">▶</button>
      </div>
    `).join('');
  } catch (e) {
    container.innerHTML = '<div class="loading-pulse" style="grid-column:1/-1">Search failed. Make sure the server is running.</div>';
  }
}

function quickSearch(query) {
  document.getElementById('spotify-search-input').value = query;
  searchSpotify();
}

function escapeQuotes(str) {
  return (str || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
}

function playTrack(uri, name, artist, previewUrl, imgUrl, externalUrl) {
  const np = document.getElementById('now-playing');
  np.classList.remove('hidden');

  document.getElementById('np-song').textContent = name;
  document.getElementById('np-artist').textContent = artist;
  document.getElementById('np-img').src = imgUrl || '';
  document.getElementById('np-spotify-link').href = externalUrl;

  const audio = document.getElementById('preview-audio');
  if (previewUrl) {
    audio.src = previewUrl;
    audio.play().catch(() => {});
  } else {
    audio.src = '';
    showToast('ℹ️ No preview available — open in Spotify to play full song');
  }

  // Log song
  if (currentAnalysis) {
    fetch('/api/song_history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mood: currentAnalysis.mood || '',
        language: currentAnalysis.language || selectedLang,
        song_name: name,
        artist: artist,
        spotify_uri: uri
      })
    }).catch(() => {});
  }
}

// ─── STATS TAB ───
async function loadStats() {
  const grid = document.getElementById('stats-grid');
  const history = document.getElementById('mood-history');
  grid.innerHTML = '<div class="loading-pulse">Loading stats...</div>';

  try {
    const [statsRes, histRes] = await Promise.all([
      fetch('/api/stats'),
      fetch('/api/history')
    ]);
    const stats = await statsRes.json();
    const hist = await histRes.json();

    const maxCount = Math.max(...(stats.mood_counts.map(m => m.count) || [1]), 1);

    grid.innerHTML = `
      <div class="stat-card">
        <div class="stat-num">${hist.length}</div>
        <div class="stat-label">Mood Sessions</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${stats.completed_tasks}</div>
        <div class="stat-label">Tasks Done</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${stats.total_songs}</div>
        <div class="stat-label">Songs Explored</div>
      </div>
    `;

    // Mood bars
    if (stats.mood_counts.length) {
      history.innerHTML = `
        <div class="mood-bar-wrap">
          <div class="mood-bar-title">Mood Frequency</div>
          ${stats.mood_counts.map(m => `
            <div class="mood-bar-item">
              <span class="mood-bar-label">${MOOD_EMOJI[m.mood] || '•'} ${m.mood}</span>
              <div class="mood-bar-track">
                <div class="mood-bar-fill" style="width:${Math.round((m.count/maxCount)*100)}%"></div>
              </div>
              <span class="mood-bar-count">${m.count}</span>
            </div>
          `).join('')}
        </div>
        <div style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text2); margin-bottom:0.8rem; text-transform:uppercase; letter-spacing:0.1em;">Recent Sessions</div>
        ${hist.map(h => `
          <div class="history-item">
            <span class="history-mood">${MOOD_EMOJI[h.mood] || ''} ${h.mood}</span>
            <span class="history-note">${h.note || '—'}</span>
            <span class="history-time">${formatTime(h.timestamp)}</span>
          </div>
        `).join('')}
      `;
    } else {
      history.innerHTML = '<div class="loading-pulse">No mood history yet. Start analyzing!</div>';
    }
  } catch {
    grid.innerHTML = '<div class="loading-pulse">Failed to load stats.</div>';
  }
}

const MOOD_EMOJI = {
  happy: '😊', sad: '😢', angry: '😤', anxious: '😰',
  calm: '😌', energetic: '⚡', tired: '😴', focused: '🎯'
};

function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

// ─── TOAST ───
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}
