"use client";

const STARTERS = [
  "Explain a topic I'm studying in simple terms",
  "Quiz me with 5 questions on photosynthesis",
  "Help me outline an essay",
  "Turn my notes into a study plan",
];

/** First screen of a new chat: a greeting and a few prompts to tap. */
export function EmptyState({ name, onPick }: { name?: string; onPick: (prompt: string) => void }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-section py-8">
      <div className="flex flex-col gap-gutter-sm">
        <svg width="32" height="32" viewBox="0 0 26 26" aria-hidden="true">
          <path d="M13 2C13.7 7.4 16.6 10.3 22 11C16.6 11.7 13.7 14.6 13 20C12.3 14.6 9.4 11.7 4 11C9.4 10.3 12.3 7.4 13 2Z" fill="#B8963E" />
        </svg>
        <h1 className="font-headline text-headline-lg text-ink">
          {name ? `Hi ${name.split(" ")[0]}, what are we learning today?` : "What are we learning today?"}
        </h1>
      </div>
      <ul className="flex flex-col gap-gutter-sm" aria-label="Suggestions">
        {STARTERS.map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => onPick(s)}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5 text-left font-body text-body-md text-ink hover:bg-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="material-symbols-outlined text-[18px] text-gold-text" aria-hidden="true">north_east</span>
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
