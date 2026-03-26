const BACKEND_WS_URL = "ws://localhost:8000/ws/chat";

const chatMessages = document.getElementById("chat-messages");
const chatInput = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const modeSelect = document.getElementById("mode-select");
const statusIndicator = document.getElementById("status-indicator");
const voiceStatus = document.getElementById("voice-status");

let conversationHistory = [];
let socket = null;
let currentAIMessageDiv = null;

// Speech and TTS tracking
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isRecording = false;

// Sentence Chunking for TTS
let ttsQueue = [];
let isSpeaking = false;
let ttsBuffer = "";

function connectWebSocket() {
    socket = new WebSocket(BACKEND_WS_URL);
    
    socket.onopen = () => {
        statusIndicator.innerText = "Connected to Brain";
        statusIndicator.style.color = "#4ade80";
    };
    
    socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.type === "error") {
            appendMessage("ai", `Error: ${data.message}`);
            statusIndicator.innerText = "Error";
            statusIndicator.style.color = "#ef4444";
        }
        else if (data.type === "emotion") {
            if (window.triggerAvatarEmotion) {
                window.triggerAvatarEmotion(data.emotion, data.gesture);
            }
        }
        else if (data.type === "chunk") {
            if (!currentAIMessageDiv) {
                currentAIMessageDiv = createMessageDiv("ai");
            }
            // Append visually
            currentAIMessageDiv.innerText += data.content;
            chatMessages.scrollTop = chatMessages.scrollHeight;
            
            // Queue for TTS
            ttsBuffer += data.content;
            processTTSBuffer();
        }
        else if (data.type === "done") {
            // Flush remaining TTS buffer
            if (ttsBuffer.trim().length > 0) {
                queueTTS(ttsBuffer.trim());
                ttsBuffer = "";
            }
            
            // Save to history
            const fullText = currentAIMessageDiv ? currentAIMessageDiv.innerText : "";
            if (fullText) {
                conversationHistory.push({ role: "assistant", content: fullText });
            }
            currentAIMessageDiv = null;
        }
    };
    
    socket.onclose = () => {
        statusIndicator.innerText = "Disconnected. Retrying...";
        statusIndicator.style.color = "#ef4444";
        setTimeout(connectWebSocket, 3000); // Reconnect
    };
}

// Processing streaming text into manageable sentences for Web Speech API
function processTTSBuffer() {
    // Regex matches sentence ending characters
    const sentenceEndRegex = /([.?!]+[\s]+)/;
    const parts = ttsBuffer.split(sentenceEndRegex);
    
    if (parts.length > 1) {
        // Collect full sentences
        for (let i = 0; i < parts.length - 1; i += 2) {
            const sentence = (parts[i] + parts[i+1]).trim();
            if (sentence) queueTTS(sentence);
        }
        // Update buffer with remaining text
        ttsBuffer = parts[parts.length - 1];
    }
}

function queueTTS(text) {
    if (!text) return;
    ttsQueue.push(text);
    playNextTTS();
}

function playNextTTS() {
    if (isSpeaking || ttsQueue.length === 0) return;
    if (!window.speechSynthesis) return;

    const textToSpeak = ttsQueue.shift();
    isSpeaking = true;
    
    statusIndicator.innerText = "Speaking";
    statusIndicator.style.color = "#60a5fa";

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const voices = window.speechSynthesis.getVoices();
    
    // Prioritize high quality Indian English Neural online voices or local Indian voices
    const targetVoice = voices.find(v => v.name.includes('India') && v.name.includes('Online (Natural)'))
                     || voices.find(v => v.name.includes('Neerja'))
                     || voices.find(v => v.name.includes('en-IN') && v.name.toLowerCase().includes('female'))
                     || voices.find(v => v.name.includes('Online (Natural)'))
                     || voices.find(v => v.name.includes('Aria'))
                     || voices.find(v => v.name.toLowerCase().includes('female') || v.name.includes('Zira'));
                     
    if (targetVoice) {
        console.log("Selected Voice:", targetVoice.name);
        utterance.voice = targetVoice;
    }
    
    utterance.rate = 1.05;
    utterance.pitch = 1.25;

    utterance.onstart = () => {
        if (window.startLipSync) window.startLipSync();
    };
    
    utterance.onend = () => {
        isSpeaking = false;
        if (window.stopLipSync) window.stopLipSync();
        playNextTTS(); // Play next chunk
        
        // If queue empty, reset state
        if (ttsQueue.length === 0) {
            statusIndicator.innerText = "Listening/Ready";
            statusIndicator.style.color = "#4ade80";
            if(window.triggerAvatarEmotion) window.triggerAvatarEmotion("neutral", "idle");
        }
    };

    utterance.onerror = () => {
        isSpeaking = false;
        if (window.stopLipSync) window.stopLipSync();
        playNextTTS();
    };

    window.speechSynthesis.speak(utterance);
}

// Interrupt AI globally
function stopFullAI() {
    window.speechSynthesis.cancel();
    if(window.stopLipSync) window.stopLipSync();
    ttsQueue = []; // Clear queue
    ttsBuffer = ""; 
    isSpeaking = false;
    currentAIMessageDiv = null;
}

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add("recording");
        voiceStatus.innerText = "Listening...";
        
        // Interrupt AI if currently speaking
        stopFullAI();
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        chatInput.value = transcript;
        handleSend(); 
    };

    recognition.onerror = (event) => {
        voiceStatus.innerText = "Microphone error: " + event.error;
        stopRecording();
    };

    recognition.onend = () => {
        stopRecording();
    };
} else {
    voiceStatus.innerText = "Speech Recognition API not supported. Use Chrome or Edge.";
    micBtn.disabled = true;
}

function stopRecording() {
    isRecording = false;
    micBtn.classList.remove("recording");
    voiceStatus.innerText = "Microphone ready.";
}

micBtn.addEventListener("click", () => {
    if (isRecording) {
        recognition.stop();
    } else {
        recognition.start();
    }
});

sendBtn.addEventListener("click", handleSend);
chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleSend();
});

function createMessageDiv(sender) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message");
    msgDiv.classList.add(sender === "user" ? "user-message" : "ai-message");
    chatMessages.appendChild(msgDiv);
    return msgDiv;
}

function appendMessage(sender, text) {
    const msgDiv = createMessageDiv(sender);
    msgDiv.innerText = text;
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function handleSend() {
    const text = chatInput.value.trim();
    if (!text || !socket || socket.readyState !== WebSocket.OPEN) return;
    
    appendMessage("user", text);
    chatInput.value = "";
    
    // Interrupt AI if speaking
    stopFullAI();
    
    conversationHistory.push({ role: "user", content: text });
    if (conversationHistory.length > 20) {
        conversationHistory = conversationHistory.slice(conversationHistory.length - 20);
    }
    
    statusIndicator.innerText = "Thinking...";
    statusIndicator.style.color = "#fbbf24";

    // Send via WS
    socket.send(JSON.stringify({
        message: text,
        history: conversationHistory,
        mode: modeSelect.value
    }));
}

window.addEventListener("load", () => {
    connectWebSocket();
});

// For voice loading
window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
};
