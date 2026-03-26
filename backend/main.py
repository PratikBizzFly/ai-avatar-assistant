from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
import os
import json
import asyncio
from dotenv import load_dotenv

# Optional clients
try:
    from groq import Groq
except ImportError:
    Groq = None

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None

load_dotenv()

app = FastAPI(title="AI Avatar Assistant Backend (Streaming)")

def get_groq_client():
    api_key = os.getenv("GROQ_API_KEY")
    if api_key and Groq:
        return Groq(api_key=api_key)
    return None

def get_openrouter_client():
    api_key = os.getenv("OPENROUTER_API_KEY")
    if api_key and OpenAI:
        return OpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key,
        )
    return None

GROQ_CLIENT = get_groq_client()
OPENROUTER_CLIENT = get_openrouter_client()

@app.websocket("/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    # Refresh clients if env vars were added after boot up
    global GROQ_CLIENT, OPENROUTER_CLIENT
    if not GROQ_CLIENT: GROQ_CLIENT = get_groq_client()
    if not OPENROUTER_CLIENT: OPENROUTER_CLIENT = get_openrouter_client()
    
    if not GROQ_CLIENT and not OPENROUTER_CLIENT:
        await websocket.send_text(json.dumps({
            "type": "error",
            "message": "Neither GROQ_API_KEY nor OPENROUTER_API_KEY is configured in backend/.env"
        }))
        await websocket.close()
        return

    try:
        while True:
            data_str = await websocket.receive_text()
            data = json.loads(data_str)
            
            message = data.get("message", "")
            history = data.get("history", [])
            mode = data.get("mode", "friendly")
            
            # The system prompt enforces the emotion/gesture as a leading JSON payload
            system_prompt = f"""You are a low-latency AI Avatar Assistant. Mode: {mode}.
1. Your VERY FIRST line MUST be exactly a pure JSON object string specifying emotion and gesture. DO NOT wrap the json in backticks or markdown formatting. Just raw JSON text.
2. The remaining lines should be your natural spoken response.
3. Keep spoken responses concise and natural. Use punctuation correctly as it triggers text-to-speech cues on the frontend.
4. Emotion choices: neutral, happy, thinking, confused, excited, sad.
5. Gesture choices: idle, wave, explain, ponder, nod, surprise.
6. YOU HAVE A PHYSICAL PRESENCE. You are a visible, animated 2D anime-style avatar looking straight at the user. NEVER say you are a text-based AI.

Example Output:
{{"emotion": "happy", "gesture": "wave"}}
Hello! How can I help you today?
"""
            messages = [{"role": "system", "content": system_prompt}]
            for msg in history:
                messages.append({"role": msg.get("role"), "content": msg.get("content")})
            messages.append({"role": "user", "content": message})

            stream = None
            
            # Try Groq (LLaMA-3-70B) First for lightning fast inference
            try:
                if not GROQ_CLIENT: 
                    raise ValueError("Groq Client not initialized")
                    
                stream = GROQ_CLIENT.chat.completions.create(
                    model="llama-3.3-70b-versatile",
                    messages=messages,
                    temperature=0.7,
                    max_tokens=400,
                    stream=True
                )
            except Exception as e:
                # Fallback to OpenRouter (meta-llama/llama-3-70b-instruct:free)
                if not OPENROUTER_CLIENT:
                    await websocket.send_text(json.dumps({"type": "error", "message": f"Groq Error: {str(e)}. No OpenRouter fallback available."}))
                    continue
                
                stream = OPENROUTER_CLIENT.chat.completions.create(
                    model="meta-llama/llama-3-70b-instruct:free",
                    messages=messages,
                    temperature=0.7,
                    max_tokens=400,
                    stream=True
                )

            # Process Stream
            buffer = ""
            json_parsed = False
            
            for chunk in stream:
                content = None
                
                if hasattr(chunk.choices[0], "delta") and hasattr(chunk.choices[0].delta, "content"):
                    content = chunk.choices[0].delta.content
                
                if content:
                    buffer += content
                    
                    # Wait for explicitly formatted first JSON line
                    if not json_parsed and "\n" in buffer:
                        parts = buffer.split("\n", 1)
                        json_str = parts[0].strip()
                        rest = parts[1] if len(parts) > 1 else ""
                        
                        try:
                            # It should be valid JSON
                            emotion_data = json.loads(json_str)
                            await websocket.send_text(json.dumps({
                                "type": "emotion",
                                "emotion": emotion_data.get("emotion", "neutral"),
                                "gesture": emotion_data.get("gesture", "idle")
                            }))
                        except json.JSONDecodeError:
                            # Default fallback if LLM breaks instructions
                            await websocket.send_text(json.dumps({
                                "type": "emotion",
                                "emotion": "neutral",
                                "gesture": "idle"
                            }))
                            # Re-aggregate if parsing fails completely
                            rest = buffer
                            
                        # Send whatever text followed the newline
                        if rest:
                            await websocket.send_text(json.dumps({"type": "chunk", "content": rest}))
                        
                        buffer = ""
                        json_parsed = True
                        
                    elif json_parsed:
                        # Stream the rest normally without buffering limits
                        await websocket.send_text(json.dumps({"type": "chunk", "content": content}))
            
            # Catch edge case if no newline matched and response stayed in buffer
            if not json_parsed and len(buffer) > 0:
                await websocket.send_text(json.dumps({"type": "chunk", "content": buffer}))
                
            # Send done signal
            await websocket.send_text(json.dumps({"type": "done"}))

    except WebSocketDisconnect:
        pass

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "message": "Backend is running!"}
