'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { parseRoster, type RosterError, type RosterRow } from '@/lib/roster';
import { importRoster } from './actions';
import { btn, panel } from '@/components/ui';

type Preview = { fileName: string; rows: RosterRow[]; errors: RosterError[] };

// Pick a CSV → preview with problem rows flagged → import only the good rows.
export function RosterUpload({ slug }: { slug: string }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const input = useRef<HTMLInputElement>(null);

  async function read(file: File | undefined) {
    setMessage(null);
    if (!file) return setPreview(null);
    const { rows, errors } = parseRoster(await file.text());
    setPreview({ fileName: file.name, rows, errors });
  }

  // The page streams in, so a file can be picked before this component
  // hydrates, and that change event never reaches React. Pick it up here.
  useEffect(() => {
    const file = input.current?.files?.[0];
    if (file) void read(file);
  }, []);

  function doImport() {
    if (!preview) return;
    const rows = preview.rows.map(({ first_name, last_name, id_code, grade }) => ({ first_name, last_name, id_code, grade }));
    start(async () => {
      const res = await importRoster(slug, rows);
      if ('error' in res) setMessage({ ok: false, text: res.error });
      else {
        setMessage({ ok: true, text: `Added ${res.created}, updated ${res.updated}` });
        setPreview(null);
      }
    });
  }

  const lines = preview
    ? [
        ...preview.rows.map((r) => ({ line: r.line, row: r, error: null as string | null })),
        ...preview.errors.map((e) => ({ line: e.line, row: null, error: e.message })),
      ].sort((a, b) => a.line - b.line)
    : [];

  const template =
    'data:text/csv;charset=utf-8,' +
    encodeURIComponent('First Name,Last Name,ID Number,Grade\r\nMaya,Chen,900123,10\r\nJordan,Rivera,900456,11\r\n');

  return (
    <section id="roster" aria-labelledby="roster-title" className={`${panel} scroll-mt-24 p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="roster-title" className="font-semibold">
            Upload a roster <span className="font-normal text-ink-3">(optional)</span>
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            Students on the roster are recognized on their first scan, so nobody has to type their name. Existing
            students with the same ID get updated, not duplicated.
          </p>
        </div>
        <a href={template} download="roster-template.csv" className="text-sm font-medium text-accent-ink underline-offset-4 hover:underline">
          Download a template
        </a>
      </div>

      {!preview && (
        <label className="group mt-5 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line-strong bg-paper px-6 py-8 text-center transition-colors hover:border-accent hover:bg-accent-soft/40 has-focus-visible:border-accent">
          <svg viewBox="0 0 24 24" aria-hidden className="mb-1 size-7 text-ink-3 transition-colors group-hover:text-accent">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 005.5 20h13a1.5 1.5 0 001.5-1.5V15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-medium">Upload roster CSV</span>
          <span className="text-sm text-ink-3">
            Columns: First Name, Last Name, ID Number (or Student ID), and Grade if you have it. You&apos;ll see a preview first.
          </span>
          <input ref={input} type="file" accept=".csv,text/csv" onChange={(e) => read(e.target.files?.[0])} className="sr-only" />
        </label>
      )}

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-lg p-3 text-sm ${message.ok ? 'bg-go-soft text-go-ink' : 'bg-stop-soft text-stop-ink'}`}
        >
          {message.text}
        </p>
      )}

      {preview && (
        <div className="animate-fade-up mt-5 space-y-4">
          <p className="text-sm text-ink-2">
            <span className="font-medium text-ink">{preview.fileName}</span>: {preview.rows.length} ready
            {preview.errors.length > 0 && (
              <span className="text-stop-ink">, {preview.errors.length} with problems (they&apos;ll be skipped)</span>
            )}
          </p>
          <div className="max-h-80 overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-sunken text-xs tracking-wide text-ink-3 uppercase">
                <tr>
                  <th className="px-3 py-2 font-medium">Line</th>
                  <th className="px-3 py-2 font-medium">First</th>
                  <th className="px-3 py-2 font-medium">Last</th>
                  <th className="px-3 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Grade</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) =>
                  l.row ? (
                    <tr key={`r${l.line}`} className="border-t border-line">
                      <td className="px-3 py-1.5 text-ink-3 tabular-nums">{l.line}</td>
                      <td className="px-3 py-1.5">{l.row.first_name}</td>
                      <td className="px-3 py-1.5">{l.row.last_name}</td>
                      <td className="px-3 py-1.5 font-mono">{l.row.id_code}</td>
                      <td className="px-3 py-1.5">{l.row.grade ?? '–'}</td>
                    </tr>
                  ) : (
                    <tr key={`e${l.line}`} className="border-t border-stop/20 bg-stop-soft text-stop-ink">
                      <td className="px-3 py-1.5 tabular-nums">{l.line}</td>
                      <td className="px-3 py-1.5" colSpan={4}>
                        {l.error}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending || preview.rows.length === 0}
              onClick={doImport}
              className={btn.primary}
            >
              {pending ? 'Importing…' : `Import ${preview.rows.length} ${preview.rows.length === 1 ? 'student' : 'students'}`}
            </button>
            <button type="button" onClick={() => setPreview(null)} className={btn.secondary}>
              Choose a different file
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
