import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calculator,
  Boxes,
  BookOpen,
  GitFork,
  Database,
  Sparkles,
  Grid2x2,
  ArrowRight,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';

const ICON_MAP = {
  calculator: Calculator,
  boxes: Boxes,
  'book-open': BookOpen,
  'git-fork': GitFork,
  database: Database,
  sparkles: Sparkles,
};

/**
 * Circular SVG progress ring showing solved Easy (#16a34a), Medium (#f59e0b),
 * and Hard (#ef4444) MCQs in separate colours (FR-168, SRS p. 7).
 */
function DifficultyRing({ total, solvedByDifficulty }) {
  const size = 46;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const easy = solvedByDifficulty?.Easy || 0;
  const medium = solvedByDifficulty?.Medium || 0;
  const hard = solvedByDifficulty?.Hard || 0;
  const denom = Math.max(total || 0, 1);

  const easyLen = (easy / denom) * circumference;
  const mediumLen = (medium / denom) * circumference;
  const hardLen = (hard / denom) * circumference;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Progress: ${easy} Easy, ${medium} Medium, ${hard} Hard solved out of ${total}`}
      style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#e5e7eb"
        strokeWidth={stroke}
      />
      {easy > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#16a34a"
          strokeWidth={stroke}
          strokeDasharray={`${easyLen} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="butt"
        />
      )}
      {medium > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={stroke}
          strokeDasharray={`${mediumLen} ${circumference}`}
          strokeDashoffset={-easyLen}
          strokeLinecap="butt"
        />
      )}
      {hard > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#ef4444"
          strokeWidth={stroke}
          strokeDasharray={`${hardLen} ${circumference}`}
          strokeDashoffset={-(easyLen + mediumLen)}
          strokeLinecap="butt"
        />
      )}
    </svg>
  );
}

export default function PracticeCategoryCard({ category }) {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();

  const Icon = ICON_MAP[category.icon] || Grid2x2;
  const topics = category.topics || [];
  const visibleTopics = expanded ? topics : topics.slice(0, 3);
  const remainingCount = Math.max(0, topics.length - 3);
  const companies = category.supportedCompanies || [];

  const handleStart = (topicId) => {
    const params = new URLSearchParams({ categoryId: category._id });
    if (topicId) params.set('topicId', topicId);
    navigate(`/practice/session?${params.toString()}`);
  };

  return (
    <article className="practice-cat-card">
      <div>
        <div className="cat-card-top">
          <div className="cat-ring-wrap">
            <DifficultyRing
              total={category.totalQuestions}
              solvedByDifficulty={category.solvedByDifficulty}
            />
            <div>
              <div className="cat-count">
                {category.solvedTotal} / {category.totalQuestions}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', display: 'flex', gap: 6 }}>
                <span style={{ color: '#16a34a', fontWeight: 600 }}>E:{category.solvedByDifficulty?.Easy || 0}</span>
                <span style={{ color: '#d97706', fontWeight: 600 }}>M:{category.solvedByDifficulty?.Medium || 0}</span>
                <span style={{ color: '#dc2626', fontWeight: 600 }}>H:{category.solvedByDifficulty?.Hard || 0}</span>
              </div>
            </div>
          </div>

          {category.section === 'Aptitude' && companies.length > 0 && (
            <div className="cat-companies" title={`Supported companies: ${companies.join(', ')}`}>
              <div>{companies.slice(0, 3).join('  ')}</div>
              <div>{companies[3] || ''}</div>
              <div>{companies[4] || ''}</div>
              <div>{companies.slice(5, 7).join('  ')}</div>
            </div>
          )}
        </div>

        <div className="cat-title-row">
          <Icon size={20} strokeWidth={2.1} color="#111827" />
          <span>{category.name}</span>
        </div>

        <ul className="cat-topics-list">
          {visibleTopics.map((topic) => (
            <li key={topic._id}>
              <button
                type="button"
                onClick={() => handleStart(topic._id)}
                className="cat-topic-item"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
              >
                <span className="cat-topic-diamond" />
                <span>{topic.name}</span>
              </button>
            </li>
          ))}
        </ul>

        {remainingCount > 0 && (
          <button
            type="button"
            className="cat-more-btn"
            onClick={() => setExpanded((e) => !e)}
          >
            <span>{expanded ? 'Show fewer topics' : `${remainingCount} more topics`}</span>
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        )}
      </div>

      <button type="button" className="cat-start-btn" onClick={() => handleStart(null)}>
        <span>Start Practice</span>
        <ArrowRight size={16} />
      </button>
    </article>
  );
}
