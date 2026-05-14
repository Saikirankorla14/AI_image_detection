# AI Image Detector

Detect whether an image is **AI-generated** or a **real photograph** using the Groq vision API (LLaMA 4 Scout).

## Features
- Upload any JPG, PNG, or WEBP image
- ML signal analysis across 6 visual dimensions
- Confidence scores and detailed per-signal breakdowns
- Detected feature chips
- Full model reasoning explanation
- Clean, responsive UI

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure your Groq API key
Edit the `.env` file and replace the placeholder:
```
GROQ_API_KEY=your_groq_api_key_here
```

Get a free API key at: https://console.groq.com

### 3. Run the app
```bash
# Production
npm start

# Development (auto-restart on changes)
npm run dev
```

### 4. Open in browser
```
http://localhost:3000
```

## ML Signals Analyzed
| Signal | What it checks |
|---|---|
| Texture coherence | Synthetic smoothness vs natural randomness |
| Edge sharpness | Unnaturally perfect or inconsistent blur |
| Facial/object anatomy | Ears, hands, teeth, eyes for AI artifacts |
| Lighting consistency | Shadow direction, reflections, light source |
| Noise & grain pattern | Sensor noise presence/absence |
| Background plausibility | Incoherent or impossible scene elements |

## Tech Stack
- **Backend**: Node.js + Express
- **AI Model**: Groq — LLaMA 4 Scout 17B (Vision)
- **File handling**: Multer (in-memory, no disk writes)
- **Frontend**: Vanilla HTML/CSS/JS (no framework needed)

## File Structure
```
ai-image-detector/
├── server.js          # Express server + Groq API integration
├── package.json
├── .env               # Your API key goes here (never commit this)
├── .env.example       # Template for the .env file
├── .gitignore
└── public/
    ├── index.html     # Main UI
    ├── style.css      # Styles
    └── app.js         # Frontend logic
```
