import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Filter,
  Maximize2,
  Minimize2,
  Search,
  SearchX,
  Shuffle,
  Star,
  StickyNote,
} from 'lucide-react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useZen } from '../components/Layouts';
import { NoteModal } from '../components/NoteModal';
import {
  DifficultyPill,
  EmptyState,
  ErrorState,
  IconButton,
  ProgressBar,
  SegmentedBar,
  Skeleton,
  Tooltip,
} from '../components/ui';
import { useProgress, useStats } from '../context/ProgressContext';
import { useToast } from '../context/ToastContext';
import { usePalette, useTopicTint } from '../lib/palette';
import { SECTIONS } from '../lib/problems';
import { sectionIcon } from '../lib/sectionIcons';
import {
  DIFFICULTIES,
  EMPTY_ENTRY,
  nextUnsolved,
  randomUnsolved,
  type Difficulty,
  type Problem,
  type ProgressEntry,
} from '../lib/stats';
import { useDocumentTitle } from '../lib/useDocumentTitle';

type StatusFilter = 'all' | 'solved' | 'unsolved' | 'starred';
const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'solved', label: 'Solved' },
  { value: 'unsolved', label: 'Unsolved' },
  { value: 'starred', label: 'Starred' },
];

const STORAGE_KEY = 'sheet:expanded';
const ROW_GRID =
  'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[2rem_minmax(0,1fr)_6rem_2.5rem_2.5rem] sm:gap-x-2';

const solvedDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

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

function isTypingTarget(el: EventTarget | null) {
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
  );
}

// ------------------------------------------------------------------ row

interface RowProps {
  problem: Problem;
  entry: ProgressEntry;
  highlighted: boolean;
  firstRow: boolean;
  scrollMargin: number;
  onToggle: (id: string) => void;
  onStar: (id: string) => void;
  onNote: (p: Problem) => void;
}

const ProblemRow = memo(function ProblemRow({
  problem,
  entry,
  highlighted,
  firstRow,
  scrollMargin,
  onToggle,
  onStar,
  onNote,
}: RowProps) {
  const p = usePalette();
  const hasNote = entry.note.length > 0;
  const checkLabel =
    entry.solved && entry.solvedAt
      ? `Solved ${solvedDate.format(entry.solvedAt)}`
      : 'Mark as solved';
  return (
    <li
      id={`problem-${problem.id}`}
      style={{ scrollMarginTop: scrollMargin }}
      className={`group ${ROW_GRID} border-t border-line-soft px-3 py-2.5 transition-colors duration-150 sm:px-4 ${
        entry.solved ? 'bg-success-soft/70' : ''
      } ${highlighted ? 'outline outline-2 -outline-offset-2 outline-accent' : ''}`}
    >
      {/* Solved check: a native checkbox styled as a round green check. */}
      <Tooltip label={checkLabel} side={firstRow ? 'bottom' : 'top'} align="start">
        <span className="relative inline-flex h-6 w-6 items-center justify-center">
          <input
            type="checkbox"
            checked={entry.solved}
            onChange={() => onToggle(problem.id)}
            aria-label={`Mark "${problem.name}" as solved`}
            className="peer absolute inset-0 h-6 w-6 cursor-pointer appearance-none rounded-full border-2 border-line-strong bg-surface transition-colors duration-150 hover:border-success-solid"
            style={
              entry.solved ? { backgroundColor: p.success, borderColor: p.success } : undefined
            }
          />
          <Check
            aria-hidden
            strokeWidth={3}
            className="pointer-events-none relative h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100 motion-safe:peer-checked:animate-pop"
          />
        </span>
      </Tooltip>

      <div className="min-w-0">
        <a
          href={problem.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex max-w-full items-center gap-1.5 rounded font-medium hover:text-accent hover:underline ${
            entry.solved ? 'text-fg-soft' : ''
          }`}
        >
          <span className="truncate">{problem.name}</span>
          <ExternalLink
            className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-60 group-focus-within:opacity-60"
            aria-hidden
          />
          <span className="sr-only">(opens CSES in a new tab)</span>
        </a>
        <div className="mt-1 sm:hidden">
          <DifficultyPill difficulty={problem.difficulty} />
        </div>
      </div>

      <div className="hidden sm:block">
        <DifficultyPill difficulty={problem.difficulty} />
      </div>

      <div className="flex items-center sm:contents">
        <div className="text-center">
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
              className="h-4 w-4"
              style={
                entry.starred
                  ? {
                      fill: p.difficulty.Medium.graphic,
                      color: p.difficulty.Medium.graphic,
                    }
                  : undefined
              }
            />
          </button>
        </div>
        <div className="text-center">
          <button
            type="button"
            onClick={() => onNote(problem)}
            className={`icon-btn h-8 w-8 ${hasNote ? 'text-accent' : ''}`}
            aria-label={
              hasNote ? `Edit note for "${problem.name}"` : `Add a note to "${problem.name}"`
            }
            title={hasNote ? entry.note : 'Add a note'}
          >
            <StickyNote className={`h-4 w-4 ${hasNote ? 'fill-accent/20' : ''}`} />
          </button>
        </div>
      </div>
    </li>
  );
});

// ------------------------------------------------------------------ filter popover

function FilterMenu({
  status,
  difficulty,
  onStatus,
  onDifficulty,
  onReset,
}: {
  status: StatusFilter;
  difficulty: Difficulty | 'all';
  onStatus: (s: StatusFilter) => void;
  onDifficulty: (d: Difficulty | 'all') => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = (status !== 'all' ? 1 : 0) + (difficulty !== 'all' ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const seg = (on: boolean) =>
    `rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
      on ? 'bg-surface text-fg shadow-sm ring-1 ring-line' : 'text-fg-soft hover:text-fg'
    }`;

  return (
    <div ref={ref} className="relative">
      <Tooltip label="Filter" side="bottom">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="true"
          aria-label={active ? `Filters (${active} active)` : 'Filters'}
          className={`icon-btn relative ${open || active ? 'bg-surface-2 text-fg' : ''}`}
        >
          <Filter className="h-[18px] w-[18px]" aria-hidden />
          {active > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-solid px-1 text-[10px] font-semibold text-white">
              {active}
            </span>
          )}
        </button>
      </Tooltip>
      {open && (
        <div className="card absolute right-0 top-full z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] p-3 shadow-lg">
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Status</p>
          <div
            role="group"
            aria-label="Filter by status"
            className="grid grid-cols-4 gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
          >
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={status === f.value}
                onClick={() => onStatus(f.value)}
                className={seg(status === f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <p className="mb-1.5 mt-3 text-xs font-medium uppercase tracking-wide text-muted">
            Difficulty
          </p>
          <div
            role="group"
            aria-label="Filter by difficulty"
            className="grid grid-cols-4 gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
          >
            {(['all', ...DIFFICULTIES] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={difficulty === d}
                onClick={() => onDifficulty(d)}
                className={seg(difficulty === d)}
              >
                {d === 'all' ? 'All' : d}
              </button>
            ))}
          </div>
          {active > 0 && (
            <button type="button" onClick={onReset} className="link mt-3 text-sm">
              Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ page

export function SheetPage() {
  useDocumentTitle('Sheet');
  const { status, error, progress, toggleSolved, toggleStar } = useProgress();
  const stats = useStats();
  const palette = usePalette();
  const tint = useTopicTint();
  const toast = useToast();
  const { hash } = useLocation();
  const { zen, setZen } = useZen();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [expanded, setExpanded] = useState<Set<string>>(loadExpanded);
  const [noteFor, setNoteFor] = useState<Problem | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [stickyHeight, setStickyHeight] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);

  const updateExpanded = useCallback((fn: (prev: Set<string>) => Set<string>) => {
    setExpanded((prev) => {
      const next = fn(prev);
      saveExpanded(next);
      return next;
    });
  }, []);

  // Anchored sections/rows must land below the sticky toolbar, so track its height.
  useLayoutEffect(() => {
    const el = stickyRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStickyHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scrollMargin = stickyHeight + 8;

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

  const clearFilters = useCallback(() => {
    setQuery('');
    setStatusFilter('all');
    setDifficulty('all');
  }, []);

  /** Expands a problem's section, scrolls to the row and highlights it briefly. */
  const focusProblem = useCallback(
    (id: string) => {
      const section = SECTIONS.find((s) => s.problems.some((p) => p.id === id));
      if (!section) return;
      clearFilters();
      updateExpanded((prev) => new Set(prev).add(section.slug));
      setHighlight(id);
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document
            .getElementById(`problem-${id}`)
            ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
        ),
      );
    },
    [clearFilters, updateExpanded],
  );

  useEffect(() => {
    if (!highlight) return;
    const t = window.setTimeout(() => setHighlight(null), 2200);
    return () => window.clearTimeout(t);
  }, [highlight]);

  // Deep links: /sheet#<section-slug> and /sheet#problem-<id>
  useEffect(() => {
    if (status !== 'ready') return;
    const target = decodeURIComponent(hash.replace(/^#/, ''));
    if (!target) return;
    if (target.startsWith('problem-')) {
      focusProblem(target.slice('problem-'.length));
      return;
    }
    if (!SECTIONS.some((s) => s.slug === target)) return;
    updateExpanded((prev) => new Set(prev).add(target));
    const raf = requestAnimationFrame(() =>
      document.getElementById(target)?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(raf);
  }, [hash, status, focusProblem, updateExpanded]);

  // "/" focuses the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target) || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onToggle = useCallback((id: string) => void toggleSolved(id), [toggleSolved]);
  const onStar = useCallback((id: string) => void toggleStar(id), [toggleStar]);

  function goUpNext() {
    const next = nextUnsolved(SECTIONS, progress);
    if (next) focusProblem(next.problem.id);
    else toast.show('You have solved every problem. Amazing!', 'success');
  }
  function goRandom() {
    const pick = randomUnsolved(SECTIONS, progress);
    if (pick) focusProblem(pick.problem.id);
    else toast.show('Nothing left to solve!', 'success');
  }

  return (
    <>
      {!zen && (
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">CSES Sheet</h1>
          <p className="mt-1 text-sm text-muted">
            Tick problems as you solve them on CSES. Press <kbd className="kbd">/</kbd> to search.
          </p>
        </div>
      )}

      {/* Sticky progress + toolbar */}
      <div
        ref={stickyRef}
        className={`sticky z-20 -mx-4 bg-canvas/95 px-4 py-2 backdrop-blur ${zen ? 'top-0' : 'top-14'}`}
      >
        <div className="card p-3">
          {!zen && (
            <div className="mb-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span>
                  <span className="font-semibold tabular-nums">{stats.solved}</span>
                  <span className="text-muted"> / {stats.total} solved</span>
                </span>
                <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  {DIFFICULTIES.map((d) => (
                    <span key={d} className="flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: palette.difficulty[d].graphic }}
                        aria-hidden
                      />
                      <span className="text-muted">{d}</span>
                      <span className="font-medium tabular-nums">
                        {stats.difficulty[d].solved}/{stats.difficulty[d].total}
                      </span>
                    </span>
                  ))}
                </span>
              </div>
              <SegmentedBar
                className="mt-2 h-2"
                max={stats.total}
                label={`${stats.solved} of ${stats.total} solved`}
                segments={DIFFICULTIES.map((d) => ({
                  label: d,
                  value: stats.difficulty[d].solved,
                  color: palette.difficulty[d].graphic,
                }))}
              />
            </div>
          )}

          <div className="flex items-center gap-1 sm:gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <label htmlFor="search" className="sr-only">
                Search problems
              </label>
              <input
                ref={searchRef}
                id="search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setQuery('');
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Search problems…"
                className="input py-1.5 pl-9 sm:pr-9"
              />
              <kbd
                className="kbd absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:block"
                aria-hidden
              >
                /
              </kbd>
            </div>
            <FilterMenu
              status={statusFilter}
              difficulty={difficulty}
              onStatus={setStatusFilter}
              onDifficulty={setDifficulty}
              onReset={() => {
                setStatusFilter('all');
                setDifficulty('all');
              }}
            />
            <IconButton label="Up next" icon={ArrowRight} onClick={goUpNext} side="bottom" />
            <IconButton label="Random unsolved" icon={Shuffle} onClick={goRandom} side="bottom" />
            <span className="hidden sm:contents">
              <IconButton
                label="Expand all"
                icon={ChevronsUpDown}
                side="bottom"
                onClick={() => updateExpanded(() => new Set(visible.map((s) => s.slug)))}
              />
              <IconButton
                label="Collapse all"
                icon={ChevronsDownUp}
                side="bottom"
                onClick={() => updateExpanded(() => new Set())}
              />
            </span>
            <IconButton
              label={zen ? 'Exit zen mode (Esc)' : 'Zen mode'}
              icon={zen ? Minimize2 : Maximize2}
              pressed={zen}
              side="bottom"
              align="end"
              onClick={() => setZen((z) => !z)}
            />
          </div>
        </div>
      </div>

      <div className="mt-2">
        {status === 'error' && (
          <ErrorState title="Couldn't load your progress" message={error ?? 'Unknown error'} />
        )}

        {status === 'loading' && (
          <div className="space-y-3" aria-busy="true" aria-label="Loading sheet">
            {SECTIONS.slice(0, 8).map((s) => (
              <div key={s.slug} className="card flex items-center gap-3 p-4">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="h-5 w-48" />
                <Skeleton className="ml-auto hidden h-1.5 w-32 sm:block" />
                <Skeleton className="h-4 w-10" />
              </div>
            ))}
          </div>
        )}

        {status === 'ready' && visible.length === 0 && (
          <div className="card">
            <EmptyState
              icon={
                statusFilter === 'starred' ? (
                  <Star className="h-10 w-10" />
                ) : (
                  <SearchX className="h-10 w-10" />
                )
              }
              title={statusFilter === 'starred' ? 'No starred problems yet' : 'No problems match'}
              message={
                statusFilter === 'starred'
                  ? 'Star problems you want to revisit and they’ll show up here.'
                  : 'Try a different search or clear the filters.'
              }
              action={
                <button type="button" className="btn-secondary" onClick={clearFilters}>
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
              const Icon = sectionIcon(s.slug);
              const done = s.solved === s.problems.length;
              return (
                <section
                  key={s.slug}
                  id={s.slug}
                  style={{ scrollMarginTop: scrollMargin }}
                  className="card overflow-hidden"
                >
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
                      className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors duration-150 hover:bg-surface-2 sm:px-4"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={
                          done
                            ? {
                                backgroundColor: `${palette.success}1f`,
                                color: palette.successText,
                              }
                            : tint(SECTIONS.findIndex((x) => x.slug === s.slug))
                        }
                      >
                        {done ? (
                          <Check className="h-4 w-4" aria-hidden />
                        ) : (
                          <Icon className="h-4 w-4" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{s.section}</span>
                        {filtering && (
                          <span className="block text-xs font-normal text-muted">
                            {s.rows.length} match{s.rows.length === 1 ? '' : 'es'}
                          </span>
                        )}
                      </span>
                      <span className="hidden w-32 md:block">
                        <ProgressBar value={s.solved} max={s.problems.length} className="h-1.5" />
                      </span>
                      <span className="w-12 shrink-0 text-right text-sm tabular-nums text-muted">
                        {s.solved}/{s.problems.length}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
                          open ? 'rotate-180' : ''
                        }`}
                        aria-hidden
                      />
                    </button>
                  </h2>

                  {/* Smooth expand/collapse via grid-template-rows 0fr <-> 1fr. */}
                  <div
                    id={panelId}
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                      open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                    {...(open ? {} : { inert: '' })}
                  >
                    <div className="overflow-hidden">
                      <div
                        aria-hidden
                        className={`${ROW_GRID} hidden border-t border-line-soft px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted sm:grid`}
                      >
                        <span />
                        <span>Problem</span>
                        <span>Difficulty</span>
                        <span className="text-center">Star</span>
                        <span className="text-center">Note</span>
                      </div>
                      <ul aria-label={`${s.section} problems`}>
                        {s.rows.map((p, i) => (
                          <ProblemRow
                            key={p.id}
                            problem={p}
                            entry={progress[p.id] ?? EMPTY_ENTRY}
                            highlighted={highlight === p.id}
                            firstRow={i === 0}
                            scrollMargin={scrollMargin}
                            onToggle={onToggle}
                            onStar={onStar}
                            onNote={setNoteFor}
                          />
                        ))}
                      </ul>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {noteFor && <NoteModal problem={noteFor} onClose={() => setNoteFor(null)} />}
    </>
  );
}
