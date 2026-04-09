# 🎵 MoodSync — AI Mood Music & Task Recommender

A full-stack app with **Flask + SQLite + Spotify** that recommends music and tasks based on your mood.

## Features
- 🎯 8 mood states: Happy, Sad, Angry, Anxious, Calm, Energetic, Tired, Focused
- 🌐 5 languages: English, Tamil, Telugu, Malayalam, Hindi
- 🎵 Spotify integration (OAuth + search + preview playback)
- ✅ AI-generated task recommendations per mood
- 📊 Mood analytics & history dashboard
- 🌈 Black + RGB cyberpunk UI

## Setup

### 1. Install dependencies
```bash
pip install -r requirements.txt
```

### 2. Get Spotify API credentials
1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Create a new app
3. Set redirect URI to: `http://localhost:5000/callback`
4. Copy your **Client ID** and **Client Secret**

### 3. Configure credentials (choose one method)

**Option A — Environment variables (recommended):**
```bash
export SPOTIFY_CLIENT_ID="your_client_id"
export SPOTIFY_CLIENT_SECRET="your_client_secret"
export SPOTIFY_REDIRECT_URI="http://localhost:5000/callback"
```

**Option B — Edit app.py directly:**
```python
SPOTIFY_CLIENT_ID = 'your_client_id'
SPOTIFY_CLIENT_SECRET = 'your_client_secret'
```

### 4. Run the app
```bash
python app.py
```

Open → http://localhost:5000

## How to Use
1. Select your current **mood** (emoji cards)
2. Pick your **language** (English/Tamil/Telugu/Malayalam/Hindi)
3. Optionally add a note, then click **Analyze My Mood**
4. View AI-recommended **tasks** and **music search queries**
5. Click any music query to jump to the **Music tab** and search Spotify
6. **Connect Spotify** for full search, preview playback & "Open in Spotify" links

## Database (SQLite)
- `mood_logs` — mood history with timestamps
- `task_logs` — generated tasks with completion status
- `song_history` — played/browsed songs per mood
- `spotify_tokens` — OAuth token storage

## Project Structure
```
mood-music-app/
├── app.py              # Flask backend
├── requirements.txt    # Python dependencies
├── mood_music.db       # SQLite DB (auto-created)
└── static/
    ├── index.html      # UI
    ├── style.css       # RGB cyberpunk styles
    └── app.js          # Frontend logic
```
