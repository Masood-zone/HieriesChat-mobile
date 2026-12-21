"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CHAT_MODELS, modelLabel } from "@/lib/models";

/**
 * The model chip in the composer and the bottom sheet it opens. Choosing a
 * model applies from the next message; earlier replies keep their own label.
 */
export function ModelPicker({ value, onChange, disabled }: { value: string; onChange: (id: string) => void; disabled?: boolean }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Model: ${modelLabel(value)}. Change model`}
          className="inline-flex min-h-[44px] max-w-[150px] items-center gap-0.5 rounded-full px-2.5 font-label text-label-md text-muted hover:bg-sheet hover:text-ink disabled:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="truncate">{modelLabel(value)}</span>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">expand_more</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="chat-motion fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Content className="chat-motion fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85dvh] w-full max-w-[390px] overflow-y-auto rounded-t-xl border border-border bg-surface px-page-margin pt-2 pb-[max(16px,env(safe-area-inset-bottom))] shadow-lg focus:outline-none">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
          <Dialog.Title className="font-headline text-title-md text-ink">Choose a model</Dialog.Title>
          <Dialog.Description className="mt-0.5 font-body text-body-md text-muted">Used from your next message in this chat. Every model can answer about images you attach.</Dialog.Description>
          <ul className="mt-3 flex flex-col gap-1" role="listbox" aria-label="Models">
            {CHAT_MODELS.map((m) => {
              const active = m.id === value;
              return (
                <li key={m.id} role="option" aria-selected={active}>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      onClick={() => onChange(m.id)}
                      className={`flex min-h-[56px] w-full items-center gap-3 rounded-md px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${active ? "bg-gold-tint" : "hover:bg-sheet"}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-label text-label-lg text-ink">
                          {m.label}
                          {m.vision && <span className="rounded-full bg-gold-tint px-2 py-0.5 font-label text-label-sm text-gold-text">Sees images</span>}
                        </span>
                        <span className="block font-body text-body-md text-muted">{m.blurb}</span>
                      </span>
                      {active && <span className="material-symbols-outlined text-[20px] text-gold-text" aria-hidden="true">check</span>}
                    </button>
                  </Dialog.Close>
                </li>
              );
            })}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
