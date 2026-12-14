import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import sections from './data/problems.json';

const total = sections.reduce((n, s) => n + s.problems.length, 0);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main className="p-8">
      CSES Tracker — {sections.length} sections, {total} problems
    </main>
  </StrictMode>,
);
