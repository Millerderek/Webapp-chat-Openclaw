import { callGeminiChat, createOpenClawInitialMessages } from './openclaw.js';

const state = {
  messages: createOpenClawInitialMessages(),
  mediaRecorder: null,
  chunks: [],
  isRecording: false
};

const els = {
  messages: document.getElementById('messages'),
  composer: document.getElementById('composer'),
  messageInput: document.getElementById('messageInput'),
  sendButton: document.getElementById('sendButton'),
  micButton: document.getElementById('micButton'),
  clearChat: document.getElementById('clearChat'),
  template: document.getElementById('messageTemplate'),
  autoSpeak: document.getElementById('autoSpeak'),
  geminiApiKey: document.getElementById('geminiApiKey'),
  geminiModel: document.getElementById('geminiModel'),
  elevenApiKey: document.getElementById('elevenApiKey'),
  elevenVoiceId: document.getElementById('elevenVoiceId'),
  elevenSttModel: document.getElementById('elevenSttModel')
};

function addMessage(role, content) {
  state.messages.push({ role, content });
  renderMessage({ role, content });
}

function renderMessage(message) {
  const node = els.template.content.firstElementChild.cloneNode(true);
  node.classList.add(message.role);
  node.querySelector('.role').textContent = message.role.toUpperCase();
  node.querySelector('.content').textContent = message.content;

  const speakBtn = node.querySelector('.speak');
  if (message.role !== 'assistant') {
    speakBtn.hidden = true;
  } else {
    speakBtn.addEventListener('click', () => speak(message.content));
  }

  els.messages.appendChild(node);
  els.messages.scrollTop = els.messages.scrollHeight;
}

function rerender() {
  els.messages.innerHTML = '';
  state.messages.forEach(renderMessage);
}

async function sendMessage(text) {
  addMessage('user', text);
  els.sendButton.disabled = true;

  try {
    const reply = await callGeminiChat({
      messages: state.messages,
      apiKey: els.geminiApiKey.value.trim(),
      model: els.geminiModel.value.trim() || 'gemini-1.5-flash'
    });

    addMessage('assistant', reply);
    if (els.autoSpeak.checked) {
      await speak(reply);
    }
  } catch (error) {
    addMessage('system', error.message || String(error));
  } finally {
    els.sendButton.disabled = false;
  }
}

async function speak(text) {
  const elevenApiKey = els.elevenApiKey.value.trim();
  const voiceId = els.elevenVoiceId.value.trim();

  if (!elevenApiKey || !voiceId) {
    const utterance = new SpeechSynthesisUtterance(text);
    speechSynthesis.speak(utterance);
    return;
  }

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': elevenApiKey,
      Accept: 'audio/mpeg'
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2'
    })
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs TTS failed (${response.status})`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  await audio.play();
}

async function transcribeWithElevenLabs(audioBlob) {
  const elevenApiKey = els.elevenApiKey.value.trim();
  const modelId = els.elevenSttModel.value.trim() || 'scribe_v1';
  if (!elevenApiKey) {
    throw new Error('Missing ElevenLabs API key for STT.');
  }

  const form = new FormData();
  form.append('file', audioBlob, 'voice.webm');
  form.append('model_id', modelId);

  const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: {
      'xi-api-key': elevenApiKey
    },
    body: form
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`ElevenLabs STT failed (${response.status}): ${body}`);
  }

  const data = await response.json();
  return data.text?.trim() || '';
}

function transcribeWithBrowserSpeech() {
  return new Promise((resolve, reject) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      reject(new Error('SpeechRecognition API not available; provide ElevenLabs API key for STT.'));
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      resolve(event.results[0][0].transcript.trim());
    };
    recognition.onerror = (event) => reject(new Error(`Browser speech recognition error: ${event.error}`));
    recognition.start();
  });
}

async function startRecording() {
  if (state.isRecording) {
    state.mediaRecorder.stop();
    return;
  }

  state.chunks = [];
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  state.mediaRecorder = recorder;
  state.isRecording = true;
  els.micButton.textContent = '⏹ Stop recording';

  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) state.chunks.push(event.data);
  };

  recorder.onstop = async () => {
    state.isRecording = false;
    els.micButton.textContent = '🎤 Voice input';
    stream.getTracks().forEach((track) => track.stop());

    try {
      const audioBlob = new Blob(state.chunks, { type: 'audio/webm' });
      const transcript = els.elevenApiKey.value.trim()
        ? await transcribeWithElevenLabs(audioBlob)
        : await transcribeWithBrowserSpeech();

      if (!transcript) {
        addMessage('system', 'No speech detected.');
        return;
      }

      els.messageInput.value = transcript;
      await sendMessage(transcript);
    } catch (error) {
      addMessage('system', error.message || String(error));
    }
  };

  recorder.start();
}

els.composer.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = els.messageInput.value.trim();
  if (!text) return;
  els.messageInput.value = '';
  await sendMessage(text);
});

els.clearChat.addEventListener('click', () => {
  state.messages = [state.messages[0]];
  rerender();
});

els.micButton.addEventListener('click', async () => {
  try {
    await startRecording();
  } catch (error) {
    addMessage('system', error.message || String(error));
  }
});

rerender();
