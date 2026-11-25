'use client';

import { useState, useTransition } from 'react';
import { parseRoster, type RosterError, type RosterRow } from '@/lib/roster';
import { importRoster } from './actions';

type Preview = { fileName: string; rows: RosterRow[]; errors: RosterError[] };

// Pick a CSV → preview with problem rows flagged → import only the good rows.
export function RosterUpload({ slug }: { slug: string }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setMessage(null);
    if (!file) return setPreview(null);
    const { rows, errors } = parseRoster(await file.text());
    setPreview({ fileName: file.name, rows, errors });
  }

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

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-medium">Upload a roster</h2>
      <p className="mt-1 text-sm text-zinc-600">
        A CSV with columns First Name, Last Name, ID Number (or Student ID), and optional Grade. Students on it are
        recognized on their first scan. Existing students with the same ID get updated, not duplicated.
      </p>
      <label className="mt-4 block text-sm font-medium">
        Upload roster CSV
        <input type="file" accept=".csv,text/csv" onChange={pick} className="mt-1 block text-sm" />
      </label>

      {message && (
        <p role="status" className={`mt-4 rounded-lg p-3 text-sm ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      )}

      {preview && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-zinc-600">
            {preview.fileName}: {preview.rows.length} ready
            {preview.errors.length > 0 && `, ${preview.errors.length} with problems (skipped)`}
          </p>
          <div className="max-h-80 overflow-auto rounded-lg border border-zinc-200">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-zinc-50 text-zinc-500">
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
                    <tr key={`r${l.line}`} className="border-t border-zinc-100">
                      <td className="px-3 py-1.5 text-zinc-400">{l.line}</td>
                      <td className="px-3 py-1.5">{l.row.first_name}</td>
                      <td className="px-3 py-1.5">{l.row.last_name}</td>
                      <td className="px-3 py-1.5 font-mono">{l.row.id_code}</td>
                      <td className="px-3 py-1.5">{l.row.grade ?? '–'}</td>
                    </tr>
                  ) : (
                    <tr key={`e${l.line}`} className="border-t border-red-100 bg-red-50 text-red-800">
                      <td className="px-3 py-1.5">{l.line}</td>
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
              className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              Import {preview.rows.length} {preview.rows.length === 1 ? 'student' : 'students'}
            </button>
            <button type="button" onClick={() => setPreview(null)} className="rounded-lg border border-zinc-300 px-4 py-2">
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
