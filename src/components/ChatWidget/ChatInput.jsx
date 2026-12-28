import { useEffect, useRef, useState } from 'react';
import { FileText, Mic, Paperclip, Send, Smile, Square, X } from 'lucide-react';
import { EMOJI_LIST } from '../../data/mockData';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function ChatInput({
  quickReplies,
  disabled,
  onSend,
  onQuickReply,
  inputRef,
}) {
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [micAvailable, setMicAvailable] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [micUnavailableReason, setMicUnavailableReason] = useState(() =>
    getSpeechRecognitionCtor() ? '' : 'Голосовой ввод не поддерживается этим браузером'
  );

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const isMicDisabled = disabled || !micAvailable;
  const canSend = !disabled && (text.trim().length > 0 || attachments.length > 0);

  useEffect(() => {
    if (!speechSupported) {
      setMicAvailable(false);
      setMicUnavailableReason('Голосовой ввод не поддерживается этим браузером');
      return undefined;
    }

    let cancelled = false;
    let permStatus = null;

    const checkMicAvailability = async () => {
      try {
        if (navigator.permissions?.query) {
          try {
            const status = await navigator.permissions.query({ name: 'microphone' });
            permStatus = status;
            if (status.state === 'denied') {
              if (!cancelled) {
                setMicAvailable(false);
                setMicUnavailableReason('Доступ к микрофону запрещён в браузере');
              }
              return;
            }
            status.onchange = () => {
              checkMicAvailability();
            };
          } catch {
            // Some browsers do not support querying 'microphone' permission
          }
        }

        if (navigator.mediaDevices?.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const hasAudioInput = devices.some((d) => d.kind === 'audioinput');
          if (!cancelled) {
            setMicAvailable(hasAudioInput);
            setMicUnavailableReason(hasAudioInput ? '' : 'Микрофон не обнаружен');
          }
          return;
        }

        if (!cancelled) {
          setMicAvailable(true);
          setMicUnavailableReason('');
        }
      } catch {
        if (!cancelled) {
          setMicAvailable(false);
          setMicUnavailableReason('Микрофон недоступен');
        }
      }
    };

    checkMicAvailability();
    navigator.mediaDevices?.addEventListener?.('devicechange', checkMicAvailability);

    return () => {
      cancelled = true;
      if (permStatus) permStatus.onchange = null;
      navigator.mediaDevices?.removeEventListener?.('devicechange', checkMicAvailability);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, [speechSupported]);

  useEffect(() => {
    if (!voiceError) return undefined;
    const timer = setTimeout(() => setVoiceError(''), 4000);
    return () => clearTimeout(timer);
  }, [voiceError]);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsListening(false);
    setInterimText('');
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      stopListening();
      return;
    }

    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      setVoiceError('Голосовой ввод поддерживается в Chrome, Edge и Safari.');
      return;
    }

    setVoiceError('');
    setShowEmoji(false);
    baseTextRef.current = text.trim();

    const recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setInterimText('');
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk) {
        const combined = [baseTextRef.current, finalChunk.trim()]
          .filter(Boolean)
          .join(' ');
        baseTextRef.current = combined;
        setText(combined);
      }

      setInterimText(interimChunk.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicAvailable(false);
        setMicUnavailableReason('Доступ к микрофону запрещён в браузере');
        setVoiceError('Нет доступа к микрофону. Разрешите микрофон в настройках браузера.');
      } else if (event.error === 'audio-capture') {
        setMicAvailable(false);
        setMicUnavailableReason('Микрофон не обнаружен');
        setVoiceError('Микрофон не найден или занят другим приложением.');
      } else if (event.error === 'no-speech') {
        setVoiceError('Речь не распознана. Попробуйте сказать чуть громче.');
      } else if (event.error !== 'aborted') {
        setVoiceError('Не удалось распознать речь. Попробуйте ещё раз.');
      }
      setIsListening(false);
      setInterimText('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      recognitionRef.current = null;
      inputRef?.current?.focus();
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setVoiceError('Не удалось запустить микрофон.');
      setIsListening(false);
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (isListening) stopListening();
    if (!canSend) return;
    onSend(text.trim(), attachments);
    setText('');
    setAttachments([]);
    setShowEmoji(false);
    setInterimText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const prepared = files.slice(0, 3).map((file) => ({
      name: file.name,
      size: file.size,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));

    setAttachments((prev) => [...prev, ...prepared].slice(0, 3));
    e.target.value = '';
  };

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEmojiClick = (emoji) => {
    setText((prev) => prev + emoji);
    inputRef?.current?.focus();
  };

  return (
    <>
      {quickReplies.length > 0 && (
        <div className="jivo-quick-replies" aria-label="Быстрые ответы">
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              className="jivo-quick-chip"
              disabled={disabled}
              onClick={() => onQuickReply(reply)}
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      <form className="jivo-composer" onSubmit={handleSubmit}>
        {showEmoji && (
          <div className="jivo-emoji-popover" role="dialog" aria-label="Выбор эмодзи">
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="jivo-emoji-btn"
                onClick={() => handleEmojiClick(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="jivo-pending-files">
            {attachments.map((file, idx) => (
              <span key={`${file.name}-${idx}`} className="jivo-pending-file">
                <FileText size={13} />
                <span className="jivo-pending-file__name">{file.name}</span>
                <button
                  type="button"
                  className="jivo-pending-file__remove"
                  aria-label={`Удалить ${file.name}`}
                  onClick={() => removeAttachment(idx)}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}

        {isListening && (
          <div className="jivo-voice-banner" role="status" aria-live="polite">
            <span className="jivo-voice-banner__dot" />
            <span className="jivo-voice-banner__text">
              {interimText ? `«${interimText}»` : 'Слушаю... Говорите в микрофон'}
            </span>
          </div>
        )}

        {voiceError && (
          <div className="jivo-voice-error" role="alert">
            {voiceError}
          </div>
        )}

        <div className="jivo-input-row">
          <button
            type="button"
            className="jivo-tool-btn"
            aria-label="Добавить эмодзи"
            title="Эмодзи"
            onClick={() => setShowEmoji((v) => !v)}
          >
            <Smile size={19} />
          </button>

          <button
            type="button"
            className="jivo-tool-btn"
            aria-label="Прикрепить файл"
            title="Прикрепить файл"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={18} />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={handleFileChange}
          />

          <textarea
            ref={inputRef}
            className="jivo-textarea"
            rows={1}
            placeholder={isListening ? 'Говорите...' : 'Введите сообщение...'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          <button
            type="button"
            className={`jivo-tool-btn ${isListening ? 'jivo-tool-btn--recording' : ''}`}
            disabled={isMicDisabled}
            aria-label={isListening ? 'Остановить голосовой ввод' : 'Голосовой ввод'}
            title={
              !micAvailable
                ? micUnavailableReason || 'Микрофон недоступен'
                : isListening
                  ? 'Остановить запись'
                  : 'Голосовой ввод (RU)'
            }
            onClick={toggleVoiceInput}
          >
            {isListening ? <Square size={15} fill="currentColor" /> : <Mic size={18} />}
          </button>

          <button
            type="submit"
            className="jivo-send-btn"
            disabled={!canSend}
            aria-label="Отправить сообщение"
            title="Отправить (Enter)"
          >
            <Send size={16} />
          </button>
        </div>

        <div className="jivo-footer-brand">
          Работает на <strong>AI-Jivo</strong>
        </div>
      </form>
    </>
  );
}
