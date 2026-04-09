from flask import Flask, request, jsonify, send_from_directory, redirect, session
import sqlite3
import os
import json
import requests
from datetime import datetime
import urllib.parse
import secrets

app = Flask(__name__, static_folder='static')
app.secret_key = os.environ.get('SECRET_KEY', secrets.token_hex(16))

# Spotify OAuth Config (user must fill these in)
SPOTIFY_CLIENT_ID = os.environ.get('SPOTIFY_CLIENT_ID', 'YOUR_SPOTIFY_CLIENT_ID')
SPOTIFY_CLIENT_SECRET = os.environ.get('SPOTIFY_CLIENT_SECRET', 'YOUR_SPOTIFY_CLIENT_SECRET')
SPOTIFY_REDIRECT_URI = os.environ.get('SPOTIFY_REDIRECT_URI', 'http://localhost:5000/callback')
SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize'
SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'
SPOTIFY_API_BASE = 'https://api.spotify.com/v1'

DB_PATH = 'mood_music.db'

# ─────────────────── DATABASE ───────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()
    c.executescript('''
        CREATE TABLE IF NOT EXISTS mood_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mood TEXT NOT NULL,
            energy INTEGER,
            note TEXT,
            timestamp TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS task_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mood TEXT NOT NULL,
            task TEXT NOT NULL,
            priority TEXT DEFAULT 'medium',
            completed INTEGER DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS song_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mood TEXT NOT NULL,
            language TEXT NOT NULL,
            song_name TEXT,
            artist TEXT,
            spotify_uri TEXT,
            played_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS spotify_tokens (
            id INTEGER PRIMARY KEY,
            access_token TEXT,
            refresh_token TEXT,
            expires_at TEXT
        );
    ''')
    conn.commit()
    conn.close()

init_db()

# ─────────────────── MOOD → TASKS ───────────────────
MOOD_TASKS = {
    "happy": {
        "tasks": ["Tackle your most creative project", "Reach out to a friend or colleague", "Work on long-term goals", "Brainstorm new ideas", "Plan your next big adventure"],
        "energy": "high",
        "tip": "You're in a great headspace — use it for complex, creative work!"
    },
    "sad": {
        "tasks": ["Do gentle journaling", "Take a short walk", "Watch an inspiring documentary", "Tidy up your workspace", "Read something comforting"],
        "energy": "low",
        "tip": "Be kind to yourself. Small wins matter most right now."
    },
    "angry": {
        "tasks": ["Go for a run or workout", "Write down your frustrations", "Deep breathing exercises", "Tackle a backlog task (channel the energy!)", "Clean or organize something"],
        "energy": "high",
        "tip": "Channel that intensity into physical activity or focused work."
    },
    "anxious": {
        "tasks": ["Make a priority list", "Break tasks into tiny steps", "5-minute meditation", "Reply to pending messages", "Do something with clear completion"],
        "energy": "medium",
        "tip": "Structure helps anxiety. Focus on small, completable tasks."
    },
    "calm": {
        "tasks": ["Deep work / focused coding", "Study or research", "Write thoughtfully", "Plan your week", "Learn something new"],
        "energy": "medium",
        "tip": "Calm focus is prime time for deep, meaningful work."
    },
    "energetic": {
        "tasks": ["Start the project you've been avoiding", "Attend/host a meeting", "Create content", "Network or collaborate", "Tackle the hardest item on your list"],
        "energy": "very high",
        "tip": "Ride this wave — do the hardest things first!"
    },
    "tired": {
        "tasks": ["Review emails (low effort)", "Listen to a podcast", "Light reading", "Simple data entry tasks", "Organize files"],
        "energy": "very low",
        "tip": "Save big decisions for later. Focus on maintenance tasks."
    },
    "focused": {
        "tasks": ["Write or code in sprints", "Complex problem-solving", "Detailed analysis", "Document your work", "Review and edit existing work"],
        "energy": "high",
        "tip": "Golden focus mode — protect this time at all costs!"
    }
}

# ─────────────────── MOOD → SPOTIFY SEARCHES ───────────────────
MOOD_MUSIC = {
    "happy": {
        "tamil": ["oru naal koothu Tamil happy", "Kolaveri Di Tamil pop", "Tamil kuthu songs happy"],
        "telugu": ["Saami Telugu dance", "Telugu happy folk songs", "Pushpa Telugu songs"],
        "malayalam": ["Oru Adaar Love Malayalam", "Malayalam happy songs 2023"],
        "hindi": ["Badtameez Dil Bollywood", "Senorita Hindi happy", "Balam Pichkari"],
        "english": ["Happy Pharrell Williams", "Can't Stop the Feeling Justin Timberlake", "Uptown Funk"]
    },
    "sad": {
        "tamil": ["Kannaana Kanney Tamil sad", "Nenjukulle Tamil melody", "Tamil sad love songs"],
        "telugu": ["Oo Antava Telugu sad", "Telugu sad melody songs", "Arjun Reddy sad songs"],
        "malayalam": ["Entammede Jimikki Kammal", "Malayalam sad melody songs", "Premam Malayalam"],
        "hindi": ["Tum Hi Ho Aashiqui 2", "Kabhi Kabhi Aditi Hindi sad", "Ae Dil Hai Mushkil"],
        "english": ["Someone Like You Adele", "The Night We Met Lord Huron", "Skinny Love Bon Iver"]
    },
    "angry": {
        "tamil": ["Vettaikaran Tamil mass", "Jallikattu Tamil mass songs", "Karthi mass songs Tamil"],
        "telugu": ["Allu Arjun mass Telugu", "Mahesh Babu power songs", "RRR Telugu mass songs"],
        "malayalam": ["Oru Yamandan Premakadha", "Malayalam mass songs", "Lucifer Malayalam songs"],
        "hindi": ["Zinda Hoon Yaar Hindi rock", "Bharat Hindi power songs", "Dangal motivational"],
        "english": ["Killing in the Name RATM", "Break Stuff Limp Bizkit", "Numb Linkin Park"]
    },
    "anxious": {
        "tamil": ["AR Rahman calm Tamil", "Ilayaraja soft Tamil", "Tamil calm instrumental"],
        "telugu": ["MM Keeravani soft Telugu", "Telugu melody calm songs"],
        "malayalam": ["M Jayachandran calm", "Malayalam soft songs"],
        "hindi": ["Iktara Wake Up Sid", "Tum Se Hi Jab We Met calm", "Hindi chill songs"],
        "english": ["Weightless Marconi Union", "Holocene Bon Iver", "Breathe Pink Floyd"]
    },
    "calm": {
        "tamil": ["Vaseegara Tamil melody", "Munbe Vaa AR Rahman", "Tamil soft instrumental"],
        "telugu": ["Yevadu Telugu calm", "Telugu instrumental music calm"],
        "malayalam": ["Uyiril Thodum Malayalam", "Malayalam calm melody"],
        "hindi": ["Lag Ja Gale Lata Mangeshkar", "Tere Bina Hindi calm", "Channa Mereya calm"],
        "english": ["Clair de Lune Debussy", "Experience Ludovico Einaudi", "Feather Nujabes"]
    },
    "energetic": {
        "tamil": ["Vaathi Coming Tamil", "Jolly O Gymkhana Tamil party", "Tamil EDM dance 2024"],
        "telugu": ["Srivalli Telugu energetic", "Saami Saami Telugu dance"],
        "malayalam": ["Appangal Embadum Malayalam", "Malayalam party songs"],
        "hindi": ["Bhaag DK Bose Delhi Belly", "Singh Is Kinng party", "Ghungroo War party"],
        "english": ["Blinding Lights The Weeknd", "Levitating Dua Lipa", "Save Your Tears energetic"]
    },
    "tired": {
        "tamil": ["Ennodu Nee Irundhaal Tamil slow", "Unna Vittu Tamil acoustic"],
        "telugu": ["Nee Kallalona Telugu slow", "Telugu lullaby soft"],
        "malayalam": ["Pournami Pularumbol Malayalam", "Malayalam soft lullaby"],
        "hindi": ["Luka Chuppi Hindi acoustic", "Teri Mitti soft Hindi", "Tu Hi Hai Aashiqui"],
        "english": ["Slow Dancing in a Burning Room John Mayer", "The Night Will Always Win Manchester Orchestra", "Lua Bright Eyes"]
    },
    "focused": {
        "tamil": ["AR Rahman instrumental Tamil focus", "Tamil classical carnatic focus"],
        "telugu": ["Telugu instrumental study music", "MM Keeravani instrumental"],
        "malayalam": ["Kerala classical instrumental focus", "Malayalam instrumental study"],
        "hindi": ["Hindi classical sitar focus", "Raag Bhairav morning focus"],
        "english": ["Lo-fi hip hop study beats", "Hans Zimmer instrumental focus", "Time Hans Zimmer Inception"]
    }
}

# ─────────────────── ROUTES ───────────────────

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/api/moods', methods=['GET'])
def get_moods():
    return jsonify(list(MOOD_TASKS.keys()))

@app.route('/api/analyze', methods=['POST'])
def analyze_mood():
    data = request.json
    mood = data.get('mood', 'calm').lower()
    language = data.get('language', 'english').lower()
    note = data.get('note', '')

    mood_data = MOOD_TASKS.get(mood, MOOD_TASKS['calm'])
    music_queries = MOOD_MUSIC.get(mood, MOOD_MUSIC['calm'])
    lang_queries = music_queries.get(language, music_queries['english'])

    # Log to DB
    conn = get_db()
    conn.execute(
        'INSERT INTO mood_logs (mood, energy, note, timestamp) VALUES (?, ?, ?, ?)',
        (mood, mood_data['energy'], note, datetime.now().isoformat())
    )
    # Insert tasks
    for task in mood_data['tasks']:
        conn.execute(
            'INSERT INTO task_logs (mood, task, created_at) VALUES (?, ?, ?)',
            (mood, task, datetime.now().isoformat())
        )
    conn.commit()
    conn.close()

    return jsonify({
        "mood": mood,
        "tasks": mood_data['tasks'],
        "tip": mood_data['tip'],
        "energy": mood_data['energy'],
        "music_queries": lang_queries,
        "language": language
    })

@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    conn = get_db()
    rows = conn.execute('SELECT * FROM task_logs ORDER BY created_at DESC LIMIT 20').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/tasks/<int:task_id>/complete', methods=['PUT'])
def complete_task(task_id):
    conn = get_db()
    conn.execute('UPDATE task_logs SET completed = 1 WHERE id = ?', (task_id,))
    conn.commit()
    conn.close()
    return jsonify({"success": True})

@app.route('/api/history', methods=['GET'])
def get_history():
    conn = get_db()
    rows = conn.execute('SELECT * FROM mood_logs ORDER BY timestamp DESC LIMIT 10').fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/song_history', methods=['POST'])
def log_song():
    data = request.json
    conn = get_db()
    conn.execute(
        'INSERT INTO song_history (mood, language, song_name, artist, spotify_uri, played_at) VALUES (?,?,?,?,?,?)',
        (data.get('mood',''), data.get('language',''), data.get('song_name',''),
         data.get('artist',''), data.get('spotify_uri',''), datetime.now().isoformat())
    )
    conn.commit()
    conn.close()
    return jsonify({"success": True})

# ─── SPOTIFY OAUTH ───
@app.route('/spotify/login')
def spotify_login():
    scope = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state'
    params = {
        'client_id': SPOTIFY_CLIENT_ID,
        'response_type': 'code',
        'redirect_uri': SPOTIFY_REDIRECT_URI,
        'scope': scope,
        'show_dialog': True
    }
    auth_url = f"{SPOTIFY_AUTH_URL}?{urllib.parse.urlencode(params)}"
    return redirect(auth_url)

@app.route('/callback')
def spotify_callback():
    code = request.args.get('code')
    if not code:
        return redirect('/?spotify_error=1')
    
    response = requests.post(SPOTIFY_TOKEN_URL, data={
        'grant_type': 'authorization_code',
        'code': code,
        'redirect_uri': SPOTIFY_REDIRECT_URI,
        'client_id': SPOTIFY_CLIENT_ID,
        'client_secret': SPOTIFY_CLIENT_SECRET,
    })
    
    token_data = response.json()
    if 'access_token' in token_data:
        conn = get_db()
        conn.execute('DELETE FROM spotify_tokens')
        conn.execute(
            'INSERT INTO spotify_tokens (id, access_token, refresh_token, expires_at) VALUES (1,?,?,?)',
            (token_data['access_token'], token_data.get('refresh_token',''),
             datetime.now().isoformat())
        )
        conn.commit()
        conn.close()
        return redirect('/?spotify_connected=1')
    return redirect('/?spotify_error=1')

@app.route('/api/spotify/token')
def get_spotify_token():
    conn = get_db()
    row = conn.execute('SELECT * FROM spotify_tokens WHERE id=1').fetchone()
    conn.close()
    if row:
        return jsonify({"access_token": row['access_token'], "connected": True})
    return jsonify({"connected": False})

@app.route('/api/spotify/search')
def spotify_search():
    query = request.args.get('q', '')
    conn = get_db()
    row = conn.execute('SELECT access_token FROM spotify_tokens WHERE id=1').fetchone()
    conn.close()
    
    if not row:
        return jsonify({"error": "Not authenticated", "tracks": []})
    
    headers = {"Authorization": f"Bearer {row['access_token']}"}
    resp = requests.get(f"{SPOTIFY_API_BASE}/search", params={"q": query, "type": "track", "limit": 6}, headers=headers)
    
    if resp.status_code == 200:
        data = resp.json()
        tracks = []
        for item in data.get('tracks', {}).get('items', []):
            tracks.append({
                "id": item['id'],
                "name": item['name'],
                "artist": item['artists'][0]['name'] if item['artists'] else 'Unknown',
                "album": item['album']['name'],
                "uri": item['uri'],
                "preview_url": item.get('preview_url'),
                "image": item['album']['images'][0]['url'] if item['album']['images'] else None,
                "external_url": item['external_urls'].get('spotify', '')
            })
        return jsonify({"tracks": tracks})
    
    return jsonify({"error": "Search failed", "tracks": []})

@app.route('/api/stats', methods=['GET'])
def get_stats():
    conn = get_db()
    mood_counts = conn.execute(
        'SELECT mood, COUNT(*) as count FROM mood_logs GROUP BY mood ORDER BY count DESC'
    ).fetchall()
    total_songs = conn.execute('SELECT COUNT(*) as c FROM song_history').fetchone()
    total_tasks = conn.execute('SELECT COUNT(*) as c FROM task_logs').fetchone()
    completed_tasks = conn.execute('SELECT COUNT(*) as c FROM task_logs WHERE completed=1').fetchone()
    conn.close()
    return jsonify({
        "mood_counts": [dict(r) for r in mood_counts],
        "total_songs": total_songs['c'],
        "total_tasks": total_tasks['c'],
        "completed_tasks": completed_tasks['c']
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
