export const DEFAULT_AI_MODEL = 'openrouter/free';

function buildOpenRouterMessages(historyMessages, userText, attachments = []) {
  const messages = [];

  for (const msg of historyMessages.slice(-16)) {
    const role = msg.sender === 'user' ? 'user' : 'assistant';
    const content = (msg.text || '').trim();
    if (!content) continue;
    messages.push({ role, content });
  }

  let currentText = (userText || '').trim();
  if (attachments.length > 0) {
    const names = attachments.map((f) => f.name).join(', ');
    currentText = currentText
      ? `${currentText}\n\n[Прикреплённые файлы: ${names}]`
      : `Пользователь прикрепил файлы: ${names}. Ответь на русском и уточни, чем помочь с ними.`;
  }

  messages.push({ role: 'user', content: currentText });
  return messages;
}

export async function checkAiStatus() {
  try {
    const res = await fetch('/api/chat/status');
    if (!res.ok) return { configured: false, model: DEFAULT_AI_MODEL };
    const data = await res.json();
    return {
      configured: Boolean(data?.configured),
      model: data?.model || DEFAULT_AI_MODEL,
    };
  } catch {
    return { configured: false, model: DEFAULT_AI_MODEL };
  }
}

export async function streamAiResponse({
  messages,
  userText,
  attachments = [],
  onChunk,
  onModel,
  signal,
}) {
  const payloadMessages = buildOpenRouterMessages(messages, userText, attachments);

  let res;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: payloadMessages }),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, reason: 'ABORTED' };
    }
    return { ok: false, reason: 'NETWORK_ERROR', message: err?.message || 'Нет связи с сервером' };
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && data?.error === 'MISSING_API_KEY') {
      return { ok: false, reason: 'MISSING_API_KEY' };
    }
    return {
      ok: false,
      reason: 'API_ERROR',
      message: data?.message || `HTTP ${res.status}`,
    };
  }

  if (!res.body) {
    return { ok: false, reason: 'API_ERROR', message: 'Пустой ответ потока от сервера' };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  let reportedModel = null;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === '[DONE]') continue;

        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed?.model && parsed.model !== reportedModel) {
            reportedModel = parsed.model;
            onModel?.(reportedModel);
          }
          const delta = parsed?.choices?.[0]?.delta?.content || '';
          if (delta) {
            fullText += delta;
            onChunk?.(delta, fullText);
          }
        } catch {
          // Skip non-JSON SSE lines (e.g. OpenRouter keep-alive comments)
        }
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, reason: 'ABORTED' };
    }
    if (!fullText) {
      return { ok: false, reason: 'NETWORK_ERROR', message: err?.message || 'Поток прерван' };
    }
  }

  if (!fullText.trim()) {
    return { ok: false, reason: 'API_ERROR', message: 'Модель вернула пустой ответ' };
  }

  return { ok: true, text: fullText, model: reportedModel };
}
