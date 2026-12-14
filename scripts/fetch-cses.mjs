#!/usr/bin/env node
/**
 * Fetches the CSES Problem Set list once and writes src/data/problems.json.
 *
 * Only problem names, IDs and links are stored — never problem statements.
 * The app reads the committed JSON; it never contacts CSES at runtime.
 *
 * Usage: npm run fetch:cses
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';

const LIST_URL = 'https://cses.fi/problemset/list';
const BASE = 'https://cses.fi';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/problems.json');

/** "Introductory Problems" -> "introductory-problems" */
function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * DIFFICULTY HEURISTIC (not official CSES data!)
 * CSES lists problems within a section roughly from easier to harder, so we
 * split each section by position into thirds:
 *   first third  -> "Easy"
 *   middle third -> "Medium"
 *   last third   -> "Hard"
 */
function difficultyFor(index, total) {
  const third = total / 3;
  if (index < third) return 'Easy';
  if (index < 2 * third) return 'Medium';
  return 'Hard';
}

async function main() {
  console.log(`Fetching ${LIST_URL} ...`);
  const res = await fetch(LIST_URL, { headers: { 'User-Agent': 'cses-tracker-data-script' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${LIST_URL}`);
  const html = await res.text();
  const root = parse(html);
  // Independent count straight from the raw HTML, used as a cross-check below.
  const rawTaskIds = new Set(
    [...html.matchAll(/href="\/problemset\/task\/(\d+)"/g)].map((m) => m[1]),
  );

  const sections = [];
  for (const h2 of root.querySelectorAll('h2')) {
    const name = h2.text.trim();
    const list = h2.nextElementSibling;
    if (!list || !list.classList.contains('task-list')) continue;

    const anchors = list
      .querySelectorAll('li.task a')
      .filter((a) => /^\/problemset\/task\/\d+/.test(a.getAttribute('href') ?? ''));
    if (anchors.length === 0) continue; // e.g. "General" (info pages, no tasks)

    const problems = anchors.map((a, i) => {
      const id = a.getAttribute('href').match(/task\/(\d+)/)[1];
      return {
        id,
        name: a.text.trim(),
        url: `${BASE}/problemset/task/${id}`,
        difficulty: difficultyFor(i, anchors.length),
      };
    });
    sections.push({ section: name, slug: slugify(name), problems });
  }

  if (sections.length === 0) throw new Error('No sections parsed — has the CSES HTML changed?');

  const parsedIds = new Set(sections.flatMap((s) => s.problems.map((p) => p.id)));
  const missing = [...rawTaskIds].filter((id) => !parsedIds.has(id));
  if (missing.length > 0 || parsedIds.size !== rawTaskIds.size) {
    throw new Error(
      `Parser mismatch: page links ${rawTaskIds.size} tasks, parsed ${parsedIds.size}. ` +
        `Missing IDs: ${missing.join(', ') || '(none)'}`,
    );
  }

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(sections, null, 2) + '\n', 'utf8');

  let total = 0;
  console.log('\nSection counts:');
  for (const s of sections) {
    total += s.problems.length;
    console.log(`  ${String(s.problems.length).padStart(4)}  ${s.section}`);
  }
  console.log(`\n${sections.length} sections, ${total} problems -> ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
