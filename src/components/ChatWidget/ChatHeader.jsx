import { Minus, Moon, RotateCcw, Sun } from 'lucide-react';
import { ASSISTANT_PROFILE } from '../../data/mockData';
import { DEFAULT_AI_MODEL } from '../../services/openRouterService';

export default function ChatHeader({
  isTyping,
  aiConnected,
  activeModel,
  theme,
  onToggleTheme,
  onResetChat,
  onClose,
}) {
  const modelLabel = activeModel || DEFAULT_AI_MODEL;
  const statusLabel = isTyping
    ? aiConnected
      ? `${modelLabel} печатает...`
      : 'Печатает ответ...'
    : aiConnected
      ? `Онлайн • ${modelLabel}`
      : 'Демо-режим • Онлайн';

  return (
    <header className="jivo-header">
      <div className="jivo-header__profile">
        <div className="jivo-avatar" aria-hidden="true">
          <span>{ASSISTANT_PROFILE.initials}</span>
          <span className="jivo-avatar__dot" />
        </div>
        <div className="jivo-header__info">
          <div className="jivo-header__name">{ASSISTANT_PROFILE.name}</div>
          <div className="jivo-header__status">{statusLabel}</div>
        </div>
      </div>

      <div className="jivo-header__actions">
        <button
          type="button"
          className="jivo-icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          aria-label="Переключить тему"
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <button
          type="button"
          className="jivo-icon-btn"
          onClick={onResetChat}
          title="Начать диалог заново"
          aria-label="Сбросить чат"
        >
          <RotateCcw size={16} />
        </button>

        <button
          type="button"
          className="jivo-icon-btn"
          onClick={onClose}
          title="Свернуть чат"
          aria-label="Свернуть чат"
        >
          <Minus size={19} />
        </button>
      </div>
    </header>
  );
}
