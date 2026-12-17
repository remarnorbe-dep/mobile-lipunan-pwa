import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, ExternalLink, Send, Sparkles } from 'lucide-react';
import { localDb, queuePlayerAction, supabase } from '../db/offlineSync';
import type { JournalEntryType } from '../engine/types';
import type { JournalEntryRow } from '../data/defaultCurriculum';

interface JournalProps {
  studentId: string;
  onNotify: (msg: string) => void;
}

const ENTRY_TYPES: Array<{ value: JournalEntryType; label: string; hint: string }> = [
  { value: 'civic_action', label: 'Civic Action', hint: 'Real-world help in home, school, or barangay' },
  { value: 'knowledge_learned', label: 'Knowledge Learned', hint: 'Key takeaway from class or reading' },
  { value: 'verified_news', label: 'Verified News', hint: 'Fact-checked PH news (include link!)' },
  { value: 'ph_reflection', label: 'PH Reflection', hint: 'Analysis of a current Philippine civic issue' }
];

export default function Journal({ studentId, onNotify }: JournalProps) {
  const [entryType, setEntryType] = useState<JournalEntryType>('civic_action');
  const [title, setTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [featured, setFeatured] = useState<JournalEntryRow[]>([]);

  const pendingJournals = useLiveQuery(
    () => localDb.outbox.where('status').anyOf('pending', 'syncing', 'failed').toArray(),
    []
  )?.filter((t) => t.action_type === 'journal');

  useEffect(() => {
    if (!navigator.onLine) return;
    void supabase
      .from('journal_entries')
      .select('*')
      .eq('is_featured', true)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data, error }) => {
        if (!error && data) setFeatured(data as JournalEntryRow[]);
      });
  }, [studentId]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim() || content.trim().length < 20) {
      onNotify('Add a title and at least 20 characters of reflection.');
      return;
    }

    setSubmitting(true);
    try {
      await queuePlayerAction({
        action_type: 'journal',
        reference_id: entryType,
        prompt_context: `Civic Journal (${entryType}): ${title.trim()}${
          sourceUrl.trim() ? ` | Source: ${sourceUrl.trim()}` : ''
        }`,
        student_response: content.trim(),
        journal_entry: {
          entry_type: entryType,
          title: title.trim(),
          source_url: sourceUrl.trim() || undefined
        }
      });

      setTitle('');
      setSourceUrl('');
      setContent('');
      onNotify(
        navigator.onLine
          ? 'Journal saved and queued for AI evaluation.'
          : 'Journal saved offline — will sync once online.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-slate-900" />
          <h2 className="text-base font-bold text-slate-900">Civic Journal</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {ENTRY_TYPES.map((t) => {
              const active = entryType === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setEntryType(t.value)}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400'
                  }`}
                >
                  <p className="text-xs font-bold">{t.label}</p>
                  <p className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {t.hint}
                  </p>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Entry title"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />

          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder={
              entryType === 'verified_news'
                ? 'Source URL (recommended for fact-checking)'
                : 'Optional source URL'
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />

          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Describe what happened, what evidence you verified, and why it matters to your community…"
            className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-slate-900"
          />

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Saving…' : 'Save Journal Entry'}
          </button>
        </form>
      </section>

      {pendingJournals && pendingJournals.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-800">
            Queued for Sync ({pendingJournals.length})
          </h3>
          <div className="space-y-2">
            {pendingJournals.map((item) => (
              <div key={item.turn_uuid} className="rounded-xl bg-white p-3 text-xs">
                <p className="font-bold text-slate-900">
                  {item.journal_entry?.title || 'Journal Entry'}
                </p>
                <p className="mt-1 line-clamp-2 text-slate-600">{item.student_response}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <h3 className="text-sm font-bold text-slate-900">Featured Class Journals</h3>
        </div>
        {featured.length === 0 ? (
          <p className="text-xs text-slate-500">
            No featured journals yet. Outstanding reflections highlighted by your teacher will appear
            here when online.
          </p>
        ) : (
          <div className="space-y-3">
            {featured.map((entry) => (
              <article key={entry.id} className="rounded-xl bg-slate-50 p-3.5 text-xs">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  {entry.entry_type.replace('_', ' ')} · +{entry.xp_awarded} XP
                </p>
                <h4 className="mt-0.5 text-sm font-bold text-slate-900">{entry.title}</h4>
                <p className="mt-1 leading-relaxed text-slate-700">{entry.content}</p>
                {entry.source_url && (
                  <a
                    href={entry.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-sky-700 underline"
                  >
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {entry.ai_feedback && (
                  <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
                    <strong>Gabay Feedback:</strong> {entry.ai_feedback}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}