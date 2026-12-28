import { X } from 'lucide-react';
import { ASSISTANT_PROFILE } from '../../data/mockData';

function SupportAgentIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Headphones arc */}
      <path d="M5.5 11V9.5a6.5 6.5 0 0 1 13 0V11" />
      {/* Ear cups */}
      <rect x="3.5" y="9.5" width="2.8" height="4.5" rx="1.4" />
      <rect x="17.7" y="9.5" width="2.8" height="4.5" rx="1.4" />
      {/* Microphone boom */}
      <path d="M19 14v.5a2 2 0 0 1-2 2h-2.2" />
      {/* Person head */}
      <circle cx="12" cy="10.5" r="3.4" />
      {/* Person shoulders */}
      <path d="M6.2 21c.6-2.9 2.9-4.5 5.8-4.5s5.2 1.6 5.8 4.5" />
    </svg>
  );
}

export default function WidgetLauncher({
  unreadCount,
  showProactive,
  onDismissProactive,
  onOpen,
}) {
  return (
    <>
      {showProactive && (
        <div
          className="jivo-proactive"
          role="button"
          tabIndex={0}
          onClick={onOpen}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpen();
            }
          }}
        >
          <button
            type="button"
            className="jivo-proactive__close"
            aria-label="Скрыть приветствие"
            onClick={(e) => {
              e.stopPropagation();
              onDismissProactive();
            }}
          >
            <X size={14} />
          </button>
          <div>{ASSISTANT_PROFILE.proactiveMessage}</div>
        </div>
      )}

      <button
        type="button"
        className="jivo-launcher"
        onClick={onOpen}
        aria-label="Открыть чат с ИИ-ассистентом"
      >
        <SupportAgentIcon />
        <span>Напишите нам</span>
        {unreadCount > 0 && (
          <span className="jivo-launcher__badge" aria-label={`Непрочитанных: ${unreadCount}`}>
            {unreadCount}
          </span>
        )}
      </button>
    </>
  );
}
