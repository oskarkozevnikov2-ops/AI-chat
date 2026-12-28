import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { gatherWebContext } from './server/webSearch.js';

const DEFAULT_MODEL = 'openrouter/free';
const BASE_SYSTEM_INSTRUCTION =
  'Ты — Алиса AI, умный и дружелюбный ИИ-ассистент в чат-виджете AI-Jivo. ' +
  'Отвечай на любые вопросы пользователя понятно, точно и по делу на языке собеседника (по умолчанию на русском). ' +
  'При вопросах о платформе AI-Jivo можешь упоминать тарифы: Старт (0 ₽/мес), Бизнес AI (2 490 ₽/мес), Корпоративный (7 900 ₽/мес).';

function getApiKey(env) {
  return (
    env.OPENROUTER_API_KEY ||
    env.VITE_OPENROUTER_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    ''
  ).trim();
}

function getModel(env) {
  return (env.OPENROUTER_MODEL || process.env.OPENROUTER_MODEL || DEFAULT_MODEL).trim();
}

function openRouterStreamProxy(env) {
  return {
    name: 'openrouter-stream-proxy',
    configureServer(server) {
      server.middlewares.use('/api/chat/status', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
          return;
        }
        const configured = Boolean(getApiKey(env));
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ configured, model: getModel(env), webSearch: true }));
      });

      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
          return;
        }

        const apiKey = getApiKey(env);
        const model = getModel(env);
        if (!apiKey) {
          res.statusCode = 401;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'MISSING_API_KEY', model }));
          return;
        }

        const abortController = new AbortController();
        res.on('close', () => {
          if (!res.writableEnded) {
            abortController.abort();
          }
        });

        try {
          let rawBody = '';
          for await (const chunk of req) {
            rawBody += chunk;
          }
          const payload = JSON.parse(rawBody || '{}');
          const userMessages = Array.isArray(payload.messages) ? payload.messages : [];
          const lastUserMsg = [...userMessages].reverse().find((m) => m.role === 'user');
          const todayStr = new Date().toLocaleDateString('ru-RU', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });

          let systemContent = `${BASE_SYSTEM_INSTRUCTION}\nСегодняшняя дата: ${todayStr}.`;
          if (lastUserMsg?.content) {
            const webContext = await gatherWebContext(lastUserMsg.content, env);
            if (webContext) {
              systemContent +=
                '\n\nНиже приведены АКТУАЛЬНЫЕ данные, только что найденные в интернете. ' +
                'Используй их, чтобы дать точный и свежий ответ на вопрос пользователя. ' +
                'Не пиши, что у тебя нет доступа в интернет, если нужная информация есть ниже:\n\n' +
                webContext;
            }
          }

          const requestBody = JSON.stringify({
            model,
            stream: true,
            messages: [
              { role: 'system', content: systemContent },
              ...userMessages,
            ],
          });

          const endpoint = 'https://openrouter.ai/api/v1/chat/completions';
          let apiRes;
          for (let attempt = 0; attempt < 2; attempt += 1) {
            apiRes = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
                'HTTP-Referer': 'http://localhost:5174',
                'X-Title': 'AI-Jivo',
              },
              body: requestBody,
              signal: abortController.signal,
            });
            if (apiRes.status !== 503 && apiRes.status !== 429) break;
            if (attempt === 0) {
              await new Promise((resolve) => setTimeout(resolve, 900));
            }
          }

          if (!apiRes.ok) {
            const errBody = await apiRes.json().catch(() => ({}));
            res.statusCode = apiRes.status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: 'OPENROUTER_API_ERROR',
                message: errBody?.error?.message || `HTTP ${apiRes.status}`,
              })
            );
            return;
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-transform');
          res.setHeader('Connection', 'keep-alive');
          res.flushHeaders?.();

          const reader = apiRes.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              res.write(Buffer.from(value));
            }
          }
          res.end();
        } catch (err) {
          if (err?.name === 'AbortError') {
            if (!res.writableEnded) res.end();
            return;
          }
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: 'PROXY_ERROR',
                message: err?.message || 'Internal proxy error',
              })
            );
          } else if (!res.writableEnded) {
            res.end();
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), openRouterStreamProxy(env)],
  };
});
