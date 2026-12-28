import { useEffect, useRef } from 'react';
import { CheckCheck, FileText, ThumbsDown, ThumbsUp } from 'lucide-react';
import { ASSISTANT_PROFILE } from '../../data/mockData';

function formatMessageText(text) {
  if (!text) return null;

  // Normalize markdown bullet markers and heading hashes per line
  const normalized = text
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*[-*]\s+/, '• ')
        .replace(/^\s*#{1,4}\s+(.*)$/, '**$1**')
    )
    .join('\n');

  const parts = normalized.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          style={{
            padding: '1px 5px',
            borderRadius: '5px',
            background: 'rgba(127, 127, 127, 0.16)',
            fontSize: '0.84em',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export default function MessageList({
  messages,
  isTyping,
  showRating,
  ratingValue,
  onRate,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, showRating]);

  return (
    <div className="jivo-messages" role="log" aria-live="polite">
      <div className="jivo-date-divider">Сегодня</div>

      {messages.map((msg) => {
        const isUser = msg.sender === 'user';
        return (
          <div
            key={msg.id}
            className={`jivo-msg-row ${isUser ? 'jivo-msg-row--user' : ''}`}
          >
            {!isUser && (
              <div className="jivo-msg-avatar" aria-hidden="true">
                {ASSISTANT_PROFILE.initials}
              </div>
            )}

            <div className={`jivo-bubble ${isUser ? 'jivo-bubble--user' : 'jivo-bubble--ai'}`}>
              {msg.attachments && msg.attachments.length > 0 && (
                <div className="jivo-bubble__attachments">
                  {msg.attachments.map((file, idx) =>
                    file.previewUrl ? (
                      <img
                        key={idx}
                        src={file.previewUrl}
                        alt={file.name}
                        className="jivo-attachment-preview"
                      />
                    ) : (
                      <div key={idx} className="jivo-attachment-chip">
                        <FileText size={14} />
                        <span>{file.name}</span>
                      </div>
                    )
                  )}
                </div>
              )}

              {msg.text && (
                <div>
                  {formatMessageText(msg.text)}
                  {msg.isStreaming && <span className="jivo-stream-cursor" aria-hidden="true" />}
                </div>
              )}

              <div className="jivo-bubble__meta">
                <span>{msg.time}</span>
                {isUser && <CheckCheck size={14} aria-label="Прочитано" />}
              </div>
            </div>
          </div>
        );
      })}

      {isTyping && (
        <div className="jivo-msg-row">
          <div className="jivo-msg-avatar" aria-hidden="true">
            {ASSISTANT_PROFILE.initials}
          </div>
          <div className="jivo-bubble jivo-bubble--ai jivo-typing" aria-label="Ассистент печатает">
            <span className="jivo-typing__dot" />
            <span className="jivo-typing__dot" />
            <span className="jivo-typing__dot" />
          </div>
        </div>
      )}

      {showRating && !isTyping && (
        <div className="jivo-rating">
          {ratingValue ? (
            <span>
              Спасибо за оценку! {ratingValue === 'up' ? 'Рады помочь 👍' : 'Мы станем лучше 🙏'}
            </span>
          ) : (
            <>
              <span>Оцените ответ ИИ-ассистента:</span>
              <div className="jivo-rating__btns">
                <button
                  type="button"
                  className="jivo-rating__btn"
                  onClick={() => onRate('up')}
                >
                  <ThumbsUp size={13} />
                  <span>Помогло</span>
                </button>
                <button
                  type="button"
                  className="jivo-rating__btn"
                  onClick={() => onRate('down')}
                >
                  <ThumbsDown size={13} />
                  <span>Нет</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
