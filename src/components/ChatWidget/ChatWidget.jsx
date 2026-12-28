import { useEffect, useRef, useState } from 'react';
import {
  createInitialMessages,
  INITIAL_QUICK_REPLIES,
} from '../../data/mockData';
import {
  checkAiStatus,
  DEFAULT_AI_MODEL,
  streamAiResponse,
} from '../../services/openRouterService';
import { getAiResponse } from '../../services/mockAiService';
import ChatHeader from './ChatHeader';
import ChatInput from './ChatInput';
import MessageList from './MessageList';
import SnowCanvas from './SnowCanvas';
import WidgetLauncher from './WidgetLauncher';
import './ChatWidget.css';

const STORAGE_KEY = 'ai_jivo_messages_v1';

function getCurrentTime() {
  return new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function loadSavedMessages() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialMessages();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : createInitialMessages();
  } catch {
    return createInitialMessages();
  }
}

export default function ChatWidget({
  isOpen,
  onOpen,
  onClose,
  theme,
  onToggleTheme,
  externalPrompt,
  onConsumeExternalPrompt,
}) {
  const [messages, setMessages] = useState(loadSavedMessages);
  const [quickReplies, setQuickReplies] = useState(INITIAL_QUICK_REPLIES);
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(1);
  const [showProactive, setShowProactive] = useState(true);
  const [showRating, setShowRating] = useState(false);
  const [ratingValue, setRatingValue] = useState(null);
  const [aiConnected, setAiConnected] = useState(false);
  const [activeModel, setActiveModel] = useState(DEFAULT_AI_MODEL);

  const inputRef = useRef(null);
  const isOpenRef = useRef(isOpen);
  const streamAbortRef = useRef(null);

  useEffect(() => {
    let active = true;
    checkAiStatus().then((status) => {
      if (active) {
        setAiConnected(status.configured);
        if (status.model) setActiveModel(status.model);
      }
    });
    return () => {
      active = false;
      streamAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setUnreadCount(0);
      setShowProactive(false);
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  useEffect(() => {
    try {
      const serializable = messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({ name: a.name, size: a.size })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  const sendMessage = async (text, attachments = []) => {
    if ((!text && attachments.length === 0) || isTyping) return;

    const historySnapshot = messages;
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      attachments,
      time: getCurrentTime(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuickReplies([]);
    setIsTyping(true);
    setShowRating(false);

    const streamMsgId = `ai-${Date.now()}`;
    let streamBubbleCreated = false;
    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      const result = await streamAiResponse({
        messages: historySnapshot,
        userText: text,
        attachments,
        signal: controller.signal,
        onModel: (modelName) => {
          if (modelName) setActiveModel(modelName);
        },
        onChunk: (_delta, accumulated) => {
          if (!streamBubbleCreated) {
            streamBubbleCreated = true;
            setAiConnected(true);
            setMessages((prev) => [
              ...prev,
              {
                id: streamMsgId,
                sender: 'ai',
                text: accumulated,
                time: getCurrentTime(),
                isStreaming: true,
              },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId ? { ...m, text: accumulated } : m
              )
            );
          }
        },
      });

      if (result.reason === 'ABORTED') return;

      if (result.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamMsgId ? { ...m, text: result.text, isStreaming: false } : m
          )
        );
        setQuickReplies(['Расскажи подробнее', 'Приведи пример']);
        setShowRating(true);
        setRatingValue(null);
      } else {
        // Fallback to mockAiService when API key is missing or OpenRouter request fails
        const fallback = await getAiResponse(text, attachments);
        const hint =
          result.reason === 'MISSING_API_KEY'
            ? `\n\nℹ️ Сейчас активен демо-режим. Для живых ответов **${DEFAULT_AI_MODEL}** добавьте \`OPENROUTER_API_KEY\` в файл \`.env\` и перезапустите сервер.`
            : `\n\n⚠️ Модель **${activeModel}** временно недоступна (${result.message}). Показан резервный ответ.`;

        if (result.reason === 'MISSING_API_KEY') {
          setAiConnected(false);
        }

        const aiMsg = {
          id: streamMsgId,
          sender: 'ai',
          text: `${fallback.text}${hint}`,
          time: getCurrentTime(),
          isStreaming: false,
        };

        if (streamBubbleCreated) {
          setMessages((prev) => prev.map((m) => (m.id === streamMsgId ? aiMsg : m)));
        } else {
          setMessages((prev) => [...prev, aiMsg]);
        }

        setQuickReplies(fallback.quickReplies || []);
        if (fallback.askRating) {
          setShowRating(true);
          setRatingValue(null);
        }
      }

      if (!isOpenRef.current) {
        setUnreadCount((count) => count + 1);
      }
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (externalPrompt && isOpen && !isTyping) {
      sendMessage(externalPrompt);
      onConsumeExternalPrompt();
    }
  }, [externalPrompt, isOpen]);

  const handleResetChat = () => {
    streamAbortRef.current?.abort();
    const initial = createInitialMessages();
    setMessages(initial);
    setQuickReplies(INITIAL_QUICK_REPLIES);
    setIsTyping(false);
    setShowRating(false);
    setRatingValue(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <aside className="jivo-widget" aria-label="Чат с ИИ-ассистентом">
      {isOpen ? (
        <section className="jivo-window" aria-label="Окно чата AI-Jivo">
          <ChatHeader
            isTyping={isTyping}
            aiConnected={aiConnected}
            activeModel={activeModel}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onResetChat={handleResetChat}
            onClose={onClose}
          />

          <div className="jivo-messages-wrap">
            <SnowCanvas theme={theme} />
            <MessageList
              messages={messages}
              isTyping={isTyping}
              showRating={showRating}
              ratingValue={ratingValue}
              onRate={setRatingValue}
            />
          </div>

          <ChatInput
            quickReplies={quickReplies}
            disabled={isTyping}
            onSend={sendMessage}
            onQuickReply={(reply) => sendMessage(reply)}
            inputRef={inputRef}
          />
        </section>
      ) : (
        <WidgetLauncher
          unreadCount={unreadCount}
          showProactive={showProactive}
          onDismissProactive={() => setShowProactive(false)}
          onOpen={onOpen}
        />
      )}
    </aside>
  );
}
