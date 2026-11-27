'use client';

import { useFormStatus } from 'react-dom';
import { Spinner } from '@/components/ui';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="group inline-flex h-13 shrink-0 items-center justify-center gap-2.5 rounded-xl bg-surface px-6 text-lg font-semibold text-accent-ink shadow-[0_1px_2px_oklch(0.2_0.1_268/0.25),0_8px_24px_-8px_oklch(0.2_0.1_268/0.5)] transition-[transform,box-shadow,background-color] duration-150 ease-out select-none hover:-translate-y-0.5 hover:shadow-[0_2px_4px_oklch(0.2_0.1_268/0.25),0_14px_32px_-10px_oklch(0.2_0.1_268/0.6)] active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-80"
    >
      {pending ? (
        <>
          <Spinner className="size-5" />
          Opening kiosk…
        </>
      ) : (
        <>
          Start meeting
          <svg viewBox="0 0 20 20" aria-hidden className="size-5 transition-transform duration-200 ease-out group-hover:translate-x-0.5">
            <path d="M4 10h11m0 0l-4.5-4.5M15 10l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </>
      )}
    </button>
  );
}

// Title + meeting/event, then straight into the kiosk. Sits on the blue host
// panel, so it's drawn in white-on-accent.
export function StartMeetingForm({
  action,
  placeholder,
  needsPin,
  openTitle,
}: {
  action: (formData: FormData) => Promise<void>;
  placeholder: string;
  needsPin: boolean;
  openTitle: string | null;
}) {
  return (
    <form action={action}>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="title" className="block text-sm font-medium text-surface/85">
            Title <span className="font-normal text-surface/60">(optional)</span>
          </label>
          <input
            id="title"
            name="title"
            placeholder={placeholder}
            autoComplete="off"
            className="mt-1.5 h-13 w-full rounded-xl border border-surface/25 bg-surface/12 px-4 text-lg text-surface placeholder:text-surface/55 transition-[background-color,border-color] hover:border-surface/40 focus:border-surface focus:bg-surface/18 focus:outline-none"
          />
        </div>
        <fieldset className="shrink-0">
          <legend className="text-sm font-medium text-surface/85">Type</legend>
          <div className="mt-1.5 grid h-13 grid-cols-2 gap-1 rounded-xl bg-surface/12 p-1">
            {[
              { value: 'meeting', text: 'Meeting', note: 'Counts toward attendance %' },
              { value: 'event', text: 'Event', note: "Doesn't count toward %" },
            ].map((o) => (
              <label
                key={o.value}
                title={o.note}
                className="flex cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-medium text-surface/80 transition-[background-color,color,box-shadow] duration-150 hover:text-surface has-checked:bg-surface has-checked:text-accent-ink has-checked:shadow-raised has-focus-visible:outline-2 has-focus-visible:outline-surface"
              >
                <input type="radio" name="kind" value={o.value} defaultChecked={o.value === 'meeting'} className="sr-only" />
                {o.text}
              </label>
            ))}
          </div>
        </fieldset>
        <Submit />
      </div>
      <p className="mt-3 text-sm text-surface/75">
        {needsPin
          ? 'First you’ll set a kiosk PIN, so only officers can leave the kiosk.'
          : openTitle
            ? `This ends “${openTitle}” first.`
            : 'Opens the check-in screen on this laptop. Students scan in until you end it.'}
      </p>
    </form>
  );
}
