import { ChevronDown, ExternalLink, SearchX, Search, Star, StickyNote } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { NoteModal } from '../components/NoteModal';
import { DifficultyPill, EmptyState, ErrorState, ProgressBar, Skeleton } from '../components/ui';
import { useProgress } from '../context/ProgressContext';
import { SECTIONS } from '../lib/problems';
import {
  DIFFICULTIES,
  EMPTY_ENTRY,
  type Difficulty,
  type Problem,
  type ProgressEntry,
} from '../lib/stats';

type StatusFilter = 'all' | 'solved' | 'unsolved' | 'starred';
const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'solved', label: 'Solved' },
  { value: 'unsolved', label: 'Unsolved' },
  { value: 'starred', label: 'Starred' },
];

const STORAGE_KEY = 'sheet:expanded';

function loadExpanded(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveExpanded(set: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore */
  }
}

function matchesStatus(e: ProgressEntry, f: StatusFilter) {
  if (f === 'solved') return e.solved;
  if (f === 'unsolved') return !e.solved;
  if (f === 'starred') return e.starred;
  return true;
}

// ------------------------------------------------------------------ row

interface RowProps {
  problem: Problem;
  entry: ProgressEntry;
  onToggle: (id: string) => void;
  onStar: (id: string) => void;
  onNote: (p: Problem) => void;
}

const ProblemRow = memo(function ProblemRow({
  problem,
  entry,
  onToggle,
  onStar,
  onNote,
}: RowProps) {
  const checkboxId = `solved-${problem.id}`;
  const hasNote = entry.note.length > 0;
  return (
    <tr
      className={`border-t border-gray-100 transition-colors duration-150 dark:border-gray-800 ${
        entry.solved ? 'bg-emerald-50/60 dark:bg-emerald-500/[0.06]' : ''
      }`}
    >
      <td className="w-12 py-2.5 pl-4 pr-2 align-middle">
        <input
          id={checkboxId}
          type="checkbox"
          checked={entry.solved}
          onChange={() => onToggle(problem.id)}
          className="h-[18px] w-[18px] cursor-pointer rounded accent-indigo-600 dark:accent-indigo-400"
          aria-label={`Mark "${problem.name}" as solved`}
        />
      </td>
      <td className="py-2.5 pr-2 align-middle">
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded font-medium hover:text-indigo-600 hover:underline dark:hover:text-indigo-400 ${
            entry.solved ? 'text-gray-600 dark:text-gray-300' : ''
          }`}
        >
          {problem.name}
          <ExternalLink className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
          <span className="sr-only">(opens CSES in a new tab)</span>
        </a>
      </td>
      <td className="w-24 py-2.5 pr-2 align-middle">
        <DifficultyPill difficulty={problem.difficulty} />
      </td>
      <td className="w-12 py-2.5 pr-1 text-center align-middle">
        <button
          type="button"
          onClick={() => onStar(problem.id)}
          className="icon-btn h-8 w-8"
          aria-pressed={entry.starred}
          aria-label={
            entry.starred ? `Unstar "${problem.name}"` : `Star "${problem.name}" for revision`
          }
          title={entry.starred ? 'Starred for revision' : 'Star for revision'}
        >
          <Star
            className={`h-4 w-4 ${entry.starred ? 'fill-amber-400 text-amber-500 dark:text-amber-400' : ''}`}
          />
        </button>
      </td>
      <td className="w-12 py-2.5 pr-3 text-center align-middle">
        <button
          type="button"
          onClick={() => onNote(problem)}
          className={`icon-btn h-8 w-8 ${hasNote ? 'text-indigo-600 dark:text-indigo-400' : ''}`}
          aria-label={
            hasNote ? `Edit note for "${problem.name}"` : `Add a note to "${problem.name}"`
          }
          title={hasNote ? entry.note : 'Add a note'}
        >
          <StickyNote
            className={`h-4 w-4 ${hasNote ? 'fill-indigo-100 dark:fill-indigo-500/20' : ''}`}
          />
        </button>
      </td>
    </tr>
  );
});

// ------------------------------------------------------------------ page

export function SheetPage() {
  const { status, error, progress, toggleSolved, toggleStar } = useProgress();
  const { hash } = useLocation();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [expanded, setExpanded] = useState<Set<string>>(loadExpanded);
  const [noteFor, setNoteFor] = useState<Problem | null>(null);

  const updateExpanded = useCallback((fn: (prev: Set<string>) => Set<string>) => {
    setExpanded((prev) => {
      const next = fn(prev);
      saveExpanded(next);
      return next;
    });
  }, []);

  const q = query.trim().toLowerCase();
  const filtering = q !== '' || statusFilter !== 'all' || difficulty !== 'all';

  const visible = useMemo(
    () =>
      SECTIONS.map((s) => {
        const rows = s.problems.filter((p) => {
          const e = progress[p.id] ?? EMPTY_ENTRY;
          return (
            (!q || p.name.toLowerCase().includes(q)) &&
            (difficulty === 'all' || p.difficulty === difficulty) &&
            matchesStatus(e, statusFilter)
          );
        });
        const solved = s.problems.filter((p) => progress[p.id]?.solved).length;
        return { ...s, rows, solved };
      }).filter((s) => !filtering || s.rows.length > 0),
    [progress, q, difficulty, statusFilter, filtering],
  );

  // When filters change, open every section that has matches.
  const visibleKey = filtering ? visible.map((s) => s.slug).join(',') : '';
  useEffect(() => {
    if (visibleKey) setExpanded(new Set(visibleKey.split(',')));
  }, [visibleKey]);

  // Deep links: /sheet#<section-slug>
  useEffect(() => {
    const slug = decodeURIComponent(hash.replace(/^#/, ''));
    if (!slug || !SECTIONS.some((s) => s.slug === slug)) return;
    updateExpanded((prev) => new Set(prev).add(slug));
    const raf = requestAnimationFrame(() =>
      document.getElementById(slug)?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(raf);
  }, [hash, updateExpanded, status]);

  const onToggle = useCallback((id: string) => void toggleSolved(id), [toggleSolved]);
  const onStar = useCallback((id: string) => void toggleStar(id), [toggleStar]);

  const totalSolved = SECTIONS.reduce(
    (n, s) => n + s.problems.filter((p) => progress[p.id]?.solved).length,
    0,
  );
  const totalProblems = SECTIONS.reduce((n, s) => n + s.problems.length, 0);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">CSES Sheet</h1>
          <p className="muted mt-1 text-sm">
            {status === 'ready'
              ? `${totalSolved} of ${totalProblems} solved. Tick problems as you solve them on CSES.`
              : 'All 400 CSES problems, grouped by topic.'}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="card mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <label htmlFor="search" className="sr-only">
            Search problems
          </label>
          <input
            id="search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search problems…"
            className="input pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-800 dark:bg-gray-950"
          >
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={statusFilter === f.value}
                onClick={() => setStatusFilter(f.value)}
                className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
                  statusFilter === f.value
                    ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-800 dark:text-gray-100'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <label htmlFor="difficulty" className="sr-only">
            Filter by difficulty
          </label>
          <select
            id="difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty | 'all')}
            className="input w-auto py-1.5"
          >
            <option value="all">All difficulties</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="flex gap-1">
            <button
              type="button"
              className="btn-ghost px-2.5 py-1.5"
              onClick={() => updateExpanded(() => new Set(visible.map((s) => s.slug)))}
            >
              Expand all
            </button>
            <button
              type="button"
              className="btn-ghost px-2.5 py-1.5"
              onClick={() => updateExpanded(() => new Set())}
            >
              Collapse all
            </button>
          </div>
        </div>
      </div>

      {status === 'error' && (
        <ErrorState title="Couldn't load your progress" message={error ?? 'Unknown error'} />
      )}

      {status === 'loading' && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading sheet">
          {SECTIONS.slice(0, 8).map((s) => (
            <div key={s.slug} className="card flex items-center gap-4 p-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="ml-auto h-2 w-24" />
            </div>
          ))}
        </div>
      )}

      {status === 'ready' && visible.length === 0 && (
        <div className="card">
          <EmptyState
            icon={<SearchX className="h-10 w-10" />}
            title="No problems match"
            message={
              statusFilter === 'starred'
                ? 'Star problems you want to revisit and they’ll show up here.'
                : 'Try a different search or clear the filters.'
            }
            action={
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                  setDifficulty('all');
                }}
              >
                Clear filters
              </button>
            }
          />
        </div>
      )}

      {status === 'ready' && (
        <div className="space-y-3">
          {visible.map((s) => {
            const open = expanded.has(s.slug);
            const panelId = `panel-${s.slug}`;
            return (
              <section key={s.slug} id={s.slug} className="card scroll-mt-20 overflow-hidden">
                <h2>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() =>
                      updateExpanded((prev) => {
                        const next = new Set(prev);
                        if (open) next.delete(s.slug);
                        else next.add(s.slug);
                        return next;
                      })
                    }
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/50"
                  >
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-150 ${
                        open ? '' : '-rotate-90'
                      }`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 font-semibold">
                      {s.section}
                      {filtering && (
                        <span className="muted ml-2 text-xs font-normal">
                          {s.rows.length} match{s.rows.length === 1 ? '' : 'es'}
                        </span>
                      )}
                    </span>
                    <span className="hidden w-32 sm:block">
                      <ProgressBar value={s.solved} max={s.problems.length} className="h-1.5" />
                    </span>
                    <span className="muted w-14 shrink-0 text-right text-sm tabular-nums">
                      {s.solved}/{s.problems.length}
                    </span>
                  </button>
                </h2>

                {open && (
                  <div id={panelId} className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <caption className="sr-only">{s.section} problems</caption>
                      <thead>
                        <tr className="border-t border-gray-100 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                          <th scope="col" className="py-2 pl-4 pr-2 font-medium">
                            <span className="sr-only">Status</span>
                            <span aria-hidden>✓</span>
                          </th>
                          <th scope="col" className="py-2 pr-2 font-medium">
                            Problem
                          </th>
                          <th scope="col" className="py-2 pr-2 font-medium">
                            Difficulty
                          </th>
                          <th scope="col" className="py-2 pr-1 text-center font-medium">
                            Star
                          </th>
                          <th scope="col" className="py-2 pr-3 text-center font-medium">
                            Note
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.rows.map((p) => (
                          <ProblemRow
                            key={p.id}
                            problem={p}
                            entry={progress[p.id] ?? EMPTY_ENTRY}
                            onToggle={onToggle}
                            onStar={onStar}
                            onNote={setNoteFor}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {noteFor && <NoteModal problem={noteFor} onClose={() => setNoteFor(null)} />}
    </>
  );
}
