import { useMemo, useState } from 'react';
import type { Program } from '../lib/types';
import { Icon } from './ui/Icon';

export const normText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function matchCourses(program: Program, q: string, exclude: Set<string> = new Set(), limit = 8) {
  const qn = normText(q);
  if (!qn) return [];
  return Object.entries(program.courses)
    .filter(([code, c]) => !c.slot && !exclude.has(code) && (normText(code).includes(qn) || normText(c.title).includes(qn)))
    .sort(([a], [b]) => (normText(a).startsWith(qn) ? 0 : 1) - (normText(b).startsWith(qn) ? 0 : 1) || a.localeCompare(b))
    .slice(0, limit);
}

/** "+ Add another course" search over the program. */
export function CourseSearch({
  program,
  exclude,
  onPick,
  placeholder = 'Search by code or name, e.g. “ITCS 214” or “calculus”',
  label = 'Add another course',
}: {
  program: Program;
  exclude?: Set<string>;
  onPick: (code: string) => void;
  placeholder?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const results = useMemo(() => matchCourses(program, q, exclude), [program, q, exclude]);
  if (!open)
    return (
      <button type="button" className="btn sm add-course" onClick={() => setOpen(true)}>
        <Icon name="plus" /> {label}
      </button>
    );
  return (
    <div className="course-search">
      <label className="search-box">
        <Icon name="search" size={15} />
        <input
          className="input"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label="Search courses"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'Enter' && results[0]) {
              e.preventDefault();
              onPick(results[0][0]);
              setQ('');
            }
          }}
        />
        <button type="button" className="btn sm ghost" onClick={() => setOpen(false)}>
          Done
        </button>
      </label>
      {q && (
        <div className="search-results">
          {results.length ? (
            results.map(([code, c]) => (
              <button
                type="button"
                key={code}
                className="search-result"
                onClick={() => {
                  onPick(code);
                  setQ('');
                }}
              >
                <Icon name="plus" size={14} />
                <span className="mono">{code}</span>
                <span className="t">{c.title}</span>
                <span className="faint">{c.credits} cr</span>
              </button>
            ))
          ) : (
            <p className="faint" style={{ padding: '8px 10px', fontSize: 13 }}>
              No courses match “{q}”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
