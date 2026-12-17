import { useState } from 'react';
import { CheckCircle2, Compass, Send } from 'lucide-react';
import { queuePlayerAction } from '../db/offlineSync';
import type { QuestRecord } from '../data/defaultCurriculum';

interface QuestsProps {
  quests: QuestRecord[];
  studentId: string;
  onNotify: (msg: string) => void;
}

function loadCompletedIds(studentId: string): string[] {
  try {
    const raw = localStorage.getItem(`ml_done_quests_${studentId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export default function Quests({ quests, studentId, onNotify }: QuestsProps) {
  const [activeId, setActiveId] = useState<string | null>(quests[0]?.id ?? null);
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [reasoning, setReasoning] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedIds(studentId));

  const activeQuest = quests.find((q) => q.id === activeId) ?? quests[0] ?? null;

  const handleSubmit = async () => {
    if (!activeQuest) return;
    if (!selectedChoice && reasoning.trim().length < 15) {
      onNotify('Select an option or write at least 15 characters explaining your decision.');
      return;
    }

    const studentResponse = selectedChoice
      ? `Chosen Action: ${selectedChoice}\nReasoning: ${reasoning.trim() || 'No extra reasoning added.'}`
      : reasoning.trim();

    setSubmitting(true);
    try {
      await queuePlayerAction({
        action_type: 'quest',
        reference_id: activeQuest.id,
        prompt_context: `Quest (${activeQuest.category}, Zone: ${activeQuest.target_zone}, Metric: ${activeQuest.target_lipunan}): ${activeQuest.title}. ${activeQuest.scenario_text}`,
        student_response: studentResponse
      });

      const nextCompleted = Array.from(new Set([...completedIds, activeQuest.id]));
      setCompletedIds(nextCompleted);
      try {
        localStorage.setItem(`ml_done_quests_${studentId}`, JSON.stringify(nextCompleted));
      } catch {
        // ignore storage quota errors
      }

      setSelectedChoice('');
      setReasoning('');
      onNotify(
        navigator.onLine
          ? 'Quest decision submitted for AI evaluation (+15 provisional XP).'
          : 'Saved offline — will evaluate and sync once online.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Compass className="h-5 w-5 text-slate-900" />
          <h2 className="text-base font-bold text-slate-900">Situational Quests & Dilemmas</h2>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {quests.map((q) => {
            const selected = activeQuest?.id === q.id;
            const done = completedIds.includes(q.id);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setActiveId(q.id);
                  setSelectedChoice('');
                  setReasoning('');
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={selected ? 'text-slate-300' : 'text-slate-500'}>
                    Week {q.week_number} · {q.target_zone}
                  </span>
                  {done && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        selected ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Answered
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-bold">{q.title}</p>
                <p className={`mt-0.5 text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {q.category} · Target: {q.target_lipunan}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {activeQuest && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Week {activeQuest.week_number} · {activeQuest.category}
          </p>
          <h3 className="mt-1 text-lg font-bold text-slate-900">{activeQuest.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{activeQuest.scenario_text}</p>

          {Array.isArray(activeQuest.choices) && activeQuest.choices.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-700">Choose your decision:</p>
              {activeQuest.choices.map((choice) => {
                const picked = selectedChoice === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setSelectedChoice(choice)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                      picked
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4">
            <label htmlFor="questReasoning" className="mb-1 block text-xs font-semibold text-slate-700">
              Explain your reasoning (deeper evidence-based answers earn higher XP & stats):
            </label>
            <textarea
              id="questReasoning"
              rows={4}
              value={reasoning}
              onChange={(e) => setReasoning(e.target.value)}
              placeholder="Who benefits, who might be harmed, and how does this protect fairness and long-term progress?"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Saving…' : 'Submit Decision'}
          </button>
        </section>
      )}
    </div>
  );
}