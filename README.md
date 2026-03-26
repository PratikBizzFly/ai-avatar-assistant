# AI Avatar Assistant

A complete, production-ready web-based AI assistant with a 2D animated avatar. 

## Features
- **Avatar Engine**: Live2D rendering using `pixi-live2d-display`
- **Voice Interactivity**: Hear the AI speak and talk back using the Web Speech API (with interrupt capability).
- **Emotion & Gesture Logic**: LLM structures output to dictate avatar facial expressions and movements.
- **Personality Modes**: Switch between Assistant, Friendly, or Tutor.

## Setup Instructions

### Prerequisites
- Python 3.9+
- A modern browser (Google Chrome or Microsoft Edge recommended for Speech Web APIs).
- OpenAI API Key

### Step-by-step Execution

1. **Configure API Key:**
   Open `backend/.env` and replace `your_openai_api_key_here` with your actual OpenAI key.

2. **Start Backend:**
   Run the `run_backend.bat` script. This will automatically install dependencies and start the FastAPI server on `http://localhost:8000`.

3. **Start Frontend:**
   Run the `run_frontend.bat` script. This will start a quick python HTTP server for your frontend elements on `http://localhost:3000`.

4. **Interact:**
   Open `http://localhost:3000` in your browser. Note: In Chrome, microphone access requires either HTTPS or `localhost`. Since we serve on `localhost`, the microphone will work.

## Customizing Avatar Models
The project currently defaults to an open-source Live2D Cubism model "Hiyori" served via CDN. 
You can switch the model by changing the `.model` or `.model3.json` URL in `frontend/avatar.js`.

Enjoy talking with your new AI!
