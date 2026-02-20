export const OPENCLAW_SYSTEM_PROMPT =
  'You are OpenClaw, a concise and friendly assistant. Help the user while keeping answers practical.';

export function createOpenClawInitialMessages() {
  return [
    {
      role: 'system',
      content: OPENCLAW_SYSTEM_PROMPT
    }
  ];
}

export function toGeminiPayload(messages) {
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

  const systemInstruction = messages.find((m) => m.role === 'system')?.content;

  return {
    ...(systemInstruction && { systemInstruction: { parts: [{ text: systemInstruction }] } }),
    contents
  };
}

export async function callGeminiChat({ messages, apiKey, model }) {
  if (!apiKey) {
    throw new Error('Missing Gemini API key.');
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toGeminiPayload(messages))
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini request failed (${response.status}): ${body}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || 'No reply.';
}
