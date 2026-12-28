import { useEffect, useState } from 'react';
import DemoPage from './components/DemoPage';
import ChatWidget from './components/ChatWidget/ChatWidget';

const THEME_STORAGE_KEY = 'ai_jivo_theme_v1';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleAskQuestion = (question) => {
    setIsChatOpen(true);
    setExternalPrompt(question);
  };

  return (
    <>
      <DemoPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenChat={() => setIsChatOpen(true)}
        onAskQuestion={handleAskQuestion}
      />

      <ChatWidget
        isOpen={isChatOpen}
        onOpen={() => setIsChatOpen(true)}
        onClose={() => setIsChatOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        externalPrompt={externalPrompt}
        onConsumeExternalPrompt={() => setExternalPrompt(null)}
      />
    </>
  );
}
