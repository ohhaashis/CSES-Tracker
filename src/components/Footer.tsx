export function Footer() {
  return (
    <footer className="border-t border-gray-200 dark:border-gray-800">
      <div className="muted mx-auto max-w-6xl px-4 py-6 text-center text-xs leading-relaxed">
        Problems from the{' '}
        <a
          href="https://cses.fi/problemset"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          CSES Problem Set
        </a>{' '}
        by Antti Laaksonen, licensed{' '}
        <a
          href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          CC BY-NC-SA 4.0
        </a>
        . This site is non-commercial and not affiliated with CSES.
      </div>
    </footer>
  );
}
