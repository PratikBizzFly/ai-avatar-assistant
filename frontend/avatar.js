// Local URL for Live2D Model
const modelUrl = "https://cdn.jsdelivr.net/gh/Eikanya/Live2d-model/Live2D/Senko_Normals/senko.model3.json";

let currentModel = null;
let app = null;

async function initAvatar() {
    const canvas = document.getElementById('canvas');
    // Ensure Live2D is accessible globally for the wrapper
    window.PIXI = PIXI;
    
    app = new PIXI.Application({
        view: canvas,
        autoStart: true,
        backgroundAlpha: 0,
        resolution: window.devicePixelRatio || 1,
        resizeTo: canvas.parentElement
    });

    try {
        document.getElementById('status-indicator').innerText = "Loading Local Avatar...";
        document.getElementById('status-indicator').style.color = "#fbbf24";
        
        currentModel = await PIXI.live2d.Live2DModel.from(modelUrl);
        app.stage.addChild(currentModel);

        document.getElementById('status-indicator').innerText = "Idle";
        document.getElementById('status-indicator').style.color = "#4ade80";

        // Adjust scale and positioning
        const scaleX = canvas.parentElement.clientWidth * 0.9 / currentModel.width;
        const scaleY = canvas.parentElement.clientHeight * 0.9 / currentModel.height;
        currentModel.scale.set(Math.min(scaleX, scaleY));
        
        // Center completely in the viewport to guarantee visibility
        currentModel.anchor.set(0.5, 0.5);
        currentModel.x = canvas.parentElement.clientWidth / 2;
        currentModel.y = canvas.parentElement.clientHeight / 2 + 50; 
        
    } catch(err) {
        console.error("Failed to load Live2D avatar:", err);
        document.getElementById('status-indicator').innerText = "Avatar Error";
        document.getElementById('status-indicator').style.color = "#ef4444";
    }
}

// Trigger expressions and motions
function triggerAvatarEmotion(emotion, gesture) {
    if(!currentModel) return;
    
    // Hiyori Expressions: 0: neutral, 1: smile, 2: surprised, 3: angry, 4: sad, 5: close
    let expIdx = 0;
    switch(emotion) {
        case "happy": case "excited": expIdx = 1; break;
        case "surprise": expIdx = 2; break;
        case "sad": expIdx = 4; break;
        case "confused": expIdx = 3; break;
        case "thinking": expIdx = 5; break;
        default: expIdx = 0; break;
    }
    
    try {
        currentModel.expression(expIdx);
    } catch(e) {}

    // Play a motion if defined
    try {
        if(gesture === "wave" || gesture === "explain" || gesture === "surprise") {
            currentModel.motion("Tap"); // Senko model has 'Tap' motion mapped
        }
    } catch (e) {}
}

let lipSyncFrameId = null;
let timeOffset = 0;

// Smooth Fake Lip Sync hooking into PIXI ticker
function startLipSync() {
    if(!currentModel) return;
    
    const lipSyncLoop = () => {
        if(currentModel && currentModel.internalModel) {
            timeOffset += 0.35; // Speaking speed
            
            // Sine wave combined with slight randomness creates a smooth, syllable-like lip movement
            let val = (Math.sin(timeOffset) * 0.5 + 0.5) * (Math.random() * 0.4 + 0.6);
            
            // Occasionally close the mouth to simulate word pauses
            if (Math.random() > 0.95) {
                val = 0;
            }
            
            currentModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', val);
        }
        lipSyncFrameId = requestAnimationFrame(lipSyncLoop);
    };
    
    lipSyncFrameId = requestAnimationFrame(lipSyncLoop);
}

function stopLipSync() {
    if(lipSyncFrameId) {
        cancelAnimationFrame(lipSyncFrameId);
        lipSyncFrameId = null;
        if(currentModel && currentModel.internalModel) {
            currentModel.internalModel.coreModel.setParameterValueById('ParamMouthOpenY', 0);
        }
    }
}

// Update Canvas resizing logic
window.addEventListener('resize', () => {
    if(currentModel && app && app.view) {
        const parent = app.view.parentElement;
        currentModel.x = parent.clientWidth / 2;
        currentModel.y = parent.clientHeight / 2 + 50;
    }
});

// Init on page load
window.addEventListener('load', initAvatar);
