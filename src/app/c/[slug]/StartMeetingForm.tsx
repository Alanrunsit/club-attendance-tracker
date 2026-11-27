'use client';

import { useFormStatus } from 'react-dom';
import { btn, field, label } from '@/components/ui';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`${btn.primary} ${btn.lg} w-full`}>
      {pending ? 'Opening kiosk…' : 'Start meeting'}
    </button>
  );
}

// Title + meeting/event, then straight into the kiosk.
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
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="title" className={label}>
          Title <span className="font-normal text-ink-3">(optional)</span>
        </label>
        <input id="title" name="title" placeholder={placeholder} className={`${field} mt-1.5`} />
      </div>
      <fieldset>
        <legend className={label}>Type</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-sunken p-1">
          {[
            { value: 'meeting', text: 'Meeting', note: 'Counts toward attendance %' },
            { value: 'event', text: 'Event', note: "Doesn't count toward %" },
          ].map((o) => (
            <label
              key={o.value}
              title={o.note}
              className="cursor-pointer rounded-md px-3 py-1.5 text-center text-sm font-medium text-ink-2 transition-colors has-checked:bg-surface has-checked:text-ink has-checked:shadow-raised has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input type="radio" name="kind" value={o.value} defaultChecked={o.value === 'meeting'} className="sr-only" />
              {o.text}
            </label>
          ))}
        </div>
      </fieldset>
      <Submit />
      <p className="text-sm text-ink-3">
        {needsPin
          ? 'First you’ll set a kiosk PIN, so only officers can leave the kiosk.'
          : openTitle
            ? `This ends “${openTitle}” first.`
            : 'Opens the check-in screen on this laptop. Students scan in until you end it.'}
      </p>
    </form>
  );
}
