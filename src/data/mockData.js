export const ASSISTANT_PROFILE = {
  name: 'Алиса AI',
  role: 'ИИ-ассистент поддержки',
  statusText: 'Онлайн • Отвечает за 1 сек',
  initials: 'AI',
  proactiveMessage: 'Здравствуйте! 👋 Я ИИ-ассистент. Подсказать тариф, статус заказа или помочь с подключением?',
};

export function createInitialMessages() {
  const now = new Date();
  const formatTime = (date) =>
    date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  const twoMinAgo = new Date(now.getTime() - 2 * 60 * 1000);
  const oneMinAgo = new Date(now.getTime() - 1 * 60 * 1000);

  return [
    {
      id: 'msg-welcome-1',
      sender: 'ai',
      text: 'Здравствуйте! Я Алиса — ваш ИИ-ассистент в стиле Jivo. Помогу с тарифами, интеграцией виджета на сайт, проверкой заказов или переведу диалог на живого оператора.',
      time: formatTime(twoMinAgo),
    },
    {
      id: 'msg-welcome-2',
      sender: 'ai',
      text: 'Выберите быстрый вопрос ниже или напишите свой запрос — я отвечаю мгновенно ⚡',
      time: formatTime(oneMinAgo),
    },
  ];
}

export const INITIAL_QUICK_REPLIES = [
  'Какие есть тарифы?',
  'Как подключить виджет?',
  'Статус заказа #4821',
  'Перевести на оператора',
];

export const EMOJI_LIST = [
  '👋', '😊', '👍', '🔥', '🚀', '💡',
  '✅', '📦', '💳', '🛠️', '🙏', '🎉',
  '❤️', '🤔', '📄', '⚡', '💬', '⭐',
];

export const DEMO_METRICS = [
  { value: '0.8 сек', label: 'Среднее время первого ответа ИИ' },
  { value: '94%', label: 'Обращений решается без оператора' },
  { value: '24/7', label: 'Поддержка на сайте без выходных' },
  { value: '+38%', label: 'Рост конверсии в заявку из чата' },
];

export const DEMO_PLANS = [
  {
    id: 'start',
    name: 'Старт',
    price: '0 ₽',
    period: '/ навсегда',
    description: 'Идеально для запуска онлайн-чата и тестирования ИИ-ответов.',
    features: [
      'До 500 ИИ-ответов в месяц',
      'Светлая и тёмная тема виджета',
      'Базовая история переписки',
    ],
    badge: null,
    prompt: 'Расскажи подробнее про тариф Старт',
  },
  {
    id: 'business',
    name: 'Бизнес AI',
    price: '2 490 ₽',
    period: '/ мес',
    description: 'Полная автоматизация поддержки, CRM-интеграции и умный роутинг.',
    features: [
      'До 15 000 ИИ-ответов в месяц',
      'Обучение на вашей базе знаний',
      'Перевод на живого оператора в 1 клик',
      'Аналитика и оценки клиентов',
    ],
    badge: 'Популярный',
    prompt: 'Какие есть тарифы? Интересует Бизнес AI',
  },
  {
    id: 'enterprise',
    name: 'Корпоративный',
    price: '7 900 ₽',
    period: '/ мес',
    description: 'Для крупных команд с высоким трафиком и SLA 99.9%.',
    features: [
      'Безлимитные диалоги и ИИ-агенты',
      'Собственные вебхуки и API',
      'Выделенный менеджер внедрения',
    ],
    badge: null,
    prompt: 'Нужны условия корпоративного тарифа',
  },
];
