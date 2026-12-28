import {
  Bot,
  Check,
  MessageCircle,
  Moon,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { DEMO_METRICS, DEMO_PLANS } from '../data/mockData';
import './DemoPage.css';

export default function DemoPage({ theme, onToggleTheme, onOpenChat, onAskQuestion }) {
  return (
    <div className="demo-page">
      <header className="demo-nav">
        <div className="demo-nav__inner">
          <div className="demo-brand">
            <div className="demo-brand__icon">
              <MessageCircle size={20} strokeWidth={2.4} />
            </div>
            <span className="demo-brand__name">
              AI-<strong>Jivo</strong>
            </span>
          </div>

          <div className="demo-nav__actions">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label="Переключить тему"
              title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              <span>{theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="demo-main">
        <section className="demo-hero">
          <div className="demo-hero__badge">
            <Sparkles size={15} />
            <span>Интерактивное демо чат-виджета в стиле Jivo</span>
          </div>

          <h1 className="demo-hero__title">
            ИИ-ассистент на сайте, который отвечает <span>за 1 секунду</span>
          </h1>

          <p className="demo-hero__subtitle">
            Протестируйте всплывающий виджет в правом нижнем углу: задайте вопрос о тарифах,
            проверьте статус заказа #4821, прикрепите файл или переключите светлую и тёмную тему.
          </p>

          <div className="demo-hero__cta">
            <button
              type="button"
              className="demo-btn demo-btn--primary demo-btn--lg"
              onClick={onOpenChat}
            >
              <Bot size={19} />
              <span>Протестировать ИИ-чат</span>
            </button>

            <button
              type="button"
              className="demo-btn demo-btn--secondary demo-btn--lg"
              onClick={() => onAskQuestion('Какие есть тарифы?')}
            >
              <Zap size={18} />
              <span>Спросить про тарифы</span>
            </button>
          </div>
        </section>

        <section className="demo-metrics" aria-label="Ключевые показатели">
          {DEMO_METRICS.map((metric) => (
            <div key={metric.label} className="metric-card">
              <div className="metric-card__value">{metric.value}</div>
              <div className="metric-card__label">{metric.label}</div>
            </div>
          ))}
        </section>

        <section className="demo-pricing" aria-label="Тарифные планы">
          <div className="demo-section-head">
            <h2>Тарифы платформы</h2>
            <p>Нажмите на любой тариф, чтобы сразу обсудить его с ИИ-ассистентом в чате.</p>
          </div>

          <div className="pricing-grid">
            {DEMO_PLANS.map((plan) => (
              <article
                key={plan.id}
                className={`pricing-card ${plan.badge ? 'pricing-card--featured' : ''}`}
              >
                {plan.badge && <span className="pricing-card__badge">{plan.badge}</span>}
                <h3 className="pricing-card__name">{plan.name}</h3>
                <div className="pricing-card__price">
                  <strong>{plan.price}</strong>
                  <span>{plan.period}</span>
                </div>
                <p className="pricing-card__desc">{plan.description}</p>
                <ul className="pricing-card__features">
                  {plan.features.map((feat) => (
                    <li key={feat}>
                      <Check size={16} className="pricing-card__check" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={`demo-btn ${
                    plan.badge ? 'demo-btn--primary' : 'demo-btn--secondary'
                  } pricing-card__btn`}
                  onClick={() => onAskQuestion(plan.prompt)}
                >
                  Обсудить в чате
                </button>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
