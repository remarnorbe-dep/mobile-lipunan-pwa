import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, KeyRound, PlusCircle, RefreshCw, Shield, Star } from 'lucide-react';
import { supabase, type LocalSession } from '../db/offlineSync';
import { LIPUNAN_LABELS, type JournalEntryRow } from '../data/defaultCurriculum';

interface TeacherHubProps {
  session: LocalSession;
  onCurriculumUpdated: () => Promise<void>;
  onNotify: (msg: string) => void;
}

interface RosterStudent {
  student_id: string;
  full_name: string;
  section: string;
  level: number;
  xp: number;
  integrity: number;
  malasakit: number;
  foresight: number;
  lipunan_avg: number;
  mamamayan_avg: number;
  village_score: number;
  last_turn_number: number;
  updated_at: string;
}

export default function TeacherHub({
  session,
  onCurriculumUpdated,
  onNotify
}: TeacherHubProps) {
  const [subTab, setSubTab] = useState<'roster' | 'content' | 'journals'>('roster');
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [journals, setJournals] = useState<JournalEntryRow[]>([]);
  const [loading, setLoading] = useState(false);

  // PIN reset state
  const [resetId, setResetId] = useState('');
  const [resetPin, setResetPin] = useState('');

  // Quick content forms
  const [lessonOrder, setLessonOrder] = useState('3');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonBody, setLessonBody] = useState('');
  const [lessonTerms, setLessonTerms] = useState('');

  const [questWeek, setQuestWeek] = useState('4');
  const [questTitle, setQuestTitle] = useState('');
  const [questCategory, setQuestCategory] = useState('Governance & Budget');
  const [questScenario, setQuestScenario] = useState('');
  const [questChoices, setQuestChoices] = useState('');
  const [questLipunan, setQuestLipunan] = useState<string>(LIPUNAN_LABELS[0].key);
  const [questZone, setQuestZone] = useState('All');

  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventZone, setEventZone] = useState('All');

  const [quizTitle, setQuizTitle] = useState('');
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizChoices, setQuizChoices] = useState('');
  const [quizAnswerIdx, setQuizAnswerIdx] = useState('0');
  const [quizExplanation, setQuizExplanation] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!navigator.onLine) {
      onNotify('Teacher Hub requires internet access.');
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('teacher_get_dashboard', {
        p_teacher_id: session.student_id,
        p_teacher_pin: session.pin
      });
      if (error || !data?.ok) {
        onNotify(data?.error || error?.message || 'Unable to load Teacher Hub.');
        return;
      }
      setStudents((data.students ?? []) as RosterStudent[]);
      setJournals((data.journals ?? []) as JournalEntryRow[]);
    } finally {
      setLoading(false);
    }
  }, [session.student_id, session.pin, onNotify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const exportCsv = () => {
    const header = [
      'student_id',
      'full_name',
      'section',
      'level',
      'xp',
      'integrity',
      'malasakit',
      'foresight',
      'lipunan_avg',
      'mamamayan_avg',
      'village_score',
      'last_turn_number'
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = students.map((s) =>
      [
        s.student_id,
        s.full_name,
        s.section,
        s.level,
        s.xp,
        s.integrity,
        s.malasakit,
        s.foresight,
        s.lipunan_avg,
        s.mamamayan_avg,
        s.village_score,
        s.last_turn_number
      ]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mobile-lipunan-roster-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetPin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { data, error } = await supabase.rpc('teacher_reset_student_pin', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_student_id: resetId.trim(),
      p_new_pin: resetPin
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'PIN reset failed.');
      return;
    }
    setResetId('');
    setResetPin('');
    onNotify('Student PIN updated successfully.');
  };

  const handleCreateLesson = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const keyTerms = lessonTerms
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const { data, error } = await supabase.rpc('teacher_create_lesson', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_module_order: Number(lessonOrder) || 1,
      p_title: lessonTitle,
      p_summary: lessonSummary,
      p_content_md: lessonBody,
      p_key_terms: keyTerms,
      p_xp_reward: 30
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'Could not publish lesson.');
      return;
    }
    setLessonTitle('');
    setLessonSummary('');
    setLessonBody('');
    setLessonTerms('');
    await onCurriculumUpdated();
    onNotify('Lesson published!');
  };

  const handleCreateQuest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const choices = questChoices
      .split('\n')
      .map((c) => c.trim())
      .filter(Boolean);
    const { data, error } = await supabase.rpc('teacher_create_quest', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_week_number: Number(questWeek) || 1,
      p_title: questTitle,
      p_category: questCategory,
      p_scenario_text: questScenario,
      p_choices: choices,
      p_target_lipunan: questLipunan,
      p_target_zone: questZone,
      p_base_xp: 40
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'Could not publish quest.');
      return;
    }
    setQuestTitle('');
    setQuestScenario('');
    setQuestChoices('');
    await onCurriculumUpdated();
    onNotify('Quest published!');
  };

  const handleCreateEvent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { data, error } = await supabase.rpc('teacher_create_event', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_title: eventTitle,
      p_description: eventDesc,
      p_affected_zone: eventZone,
      p_initial_lipunan_deltas: {}
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'Could not broadcast event.');
      return;
    }
    setEventTitle('');
    setEventDesc('');
    await onCurriculumUpdated();
    onNotify('Village event broadcast to class!');
  };

  const handleCreateQuiz = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const choices = quizChoices
      .split('\n')
      .map((c) => c.trim())
      .filter(Boolean);
    if (choices.length < 2) {
      onNotify('Enter at least 2 quiz choices (one per line).');
      return;
    }
    const questions = [
      {
        prompt: quizPrompt.trim(),
        choices,
        answerIndex: Math.max(0, Math.min(choices.length - 1, Number(quizAnswerIdx) || 0)),
        explanation: quizExplanation.trim() || 'Review the lesson principles for details.'
      }
    ];
    const { data, error } = await supabase.rpc('teacher_create_quiz', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_title: quizTitle,
      p_questions: questions,
      p_xp_per_correct: 10,
      p_mastery_bonus: 25
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'Could not publish quiz.');
      return;
    }
    setQuizTitle('');
    setQuizPrompt('');
    setQuizChoices('');
    setQuizExplanation('');
    await onCurriculumUpdated();
    onNotify('Quiz published!');
  };

  const toggleFeatured = async (entry: JournalEntryRow) => {
    const { data, error } = await supabase.rpc('teacher_toggle_featured_journal', {
      p_teacher_id: session.student_id,
      p_teacher_pin: session.pin,
      p_journal_id: entry.id,
      p_featured: !entry.is_featured
    });
    if (error || !data?.ok) {
      onNotify(data?.error || error?.message || 'Update failed.');
      return;
    }
    setJournals((prev) =>
      prev.map((j) => (j.id === entry.id ? { ...j, is_featured: !entry.is_featured } : j))
    );
    onNotify(!entry.is_featured ? 'Journal featured!' : 'Removed from featured.');
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-slate-900" />
            <h2 className="text-base font-bold text-slate-900">Teacher Hub</h2>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
          {([
            ['roster', 'Roster & CSV'],
            ['content', 'Publish'],
            ['journals', 'Journals']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                subTab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {subTab === 'roster' && (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">
                Students ({students.length})
              </p>
              <button
                type="button"
                onClick={exportCsv}
                disabled={students.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 pr-3">XP / Lv</th>
                    <th className="py-2 pr-3">Village</th>
                    <th className="py-2">Turns</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.student_id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-mono text-[11px]">{s.student_id}</td>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{s.full_name}</td>
                      <td className="py-2 pr-3 text-slate-600">{s.section}</td>
                      <td className="py-2 pr-3">
                        {s.xp} / Lv {s.level}
                      </td>
                      <td className="py-2 pr-3 font-bold">{s.village_score}</td>
                      <td className="py-2">{s.last_turn_number}</td>
                    </tr>
                  ))}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500">
                        No students registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">Reset Student 4-Digit PIN</h3>
            </div>
            <form onSubmit={handleResetPin} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={resetId}
                onChange={(e) => setResetId(e.target.value)}
                placeholder="Student ID"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-slate-900"
              />
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={4}
                value={resetPin}
                onChange={(e) => setResetPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="New 4-digit PIN"
                className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Update PIN
              </button>
            </form>
          </section>
        </>
      )}

      {subTab === 'content' && (
        <div className="space-y-4">
          {/* Broadcast Event */}
          <form
            onSubmit={handleCreateEvent}
            className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <PlusCircle className="h-4 w-4" /> Broadcast Village Event
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Event title"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
              <select
                value={eventZone}
                onChange={(e) => setEventZone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {['All', 'Plaza', 'Market', 'Agricultural', 'Coastal', 'Upland'].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={eventDesc}
              onChange={(e) => setEventDesc(e.target.value)}
              placeholder="Event description for students…"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Broadcast Event
            </button>
          </form>

          {/* Publish Lesson */}
          <form
            onSubmit={handleCreateLesson}
            className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <PlusCircle className="h-4 w-4" /> Publish Lesson
            </h3>
            <div className="grid grid-cols-4 gap-2">
              <input
                type="number"
                min={1}
                value={lessonOrder}
                onChange={(e) => setLessonOrder(e.target.value)}
                placeholder="#"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="Lesson title"
                className="col-span-3 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              value={lessonSummary}
              onChange={(e) => setLessonSummary(e.target.value)}
              placeholder="Short summary"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={lessonBody}
              onChange={(e) => setLessonBody(e.target.value)}
              placeholder="Lesson content (supports ## headings and - bullet points)"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <input
              value={lessonTerms}
              onChange={(e) => setLessonTerms(e.target.value)}
              placeholder="Key terms, comma-separated"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Publish Lesson
            </button>
          </form>

          {/* Publish Quest */}
          <form
            onSubmit={handleCreateQuest}
            className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <PlusCircle className="h-4 w-4" /> Publish Situational Quest
            </h3>
            <div className="grid grid-cols-4 gap-2">
              <input
                type="number"
                min={1}
                value={questWeek}
                onChange={(e) => setQuestWeek(e.target.value)}
                placeholder="Wk"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                value={questTitle}
                onChange={(e) => setQuestTitle(e.target.value)}
                placeholder="Quest title"
                className="col-span-3 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                required
                value={questCategory}
                onChange={(e) => setQuestCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={questLipunan}
                onChange={(e) => setQuestLipunan(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {LIPUNAN_LABELS.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.label}
                  </option>
                ))}
              </select>
              <select
                value={questZone}
                onChange={(e) => setQuestZone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              >
                {['All', 'Plaza', 'Market', 'Agricultural', 'Coastal', 'Upland'].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={questScenario}
              onChange={(e) => setQuestScenario(e.target.value)}
              placeholder="Scenario text…"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <textarea
              rows={3}
              value={questChoices}
              onChange={(e) => setQuestChoices(e.target.value)}
              placeholder="Preset choices (one per line)"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Publish Quest
            </button>
          </form>

          {/* Publish Quiz */}
          <form
            onSubmit={handleCreateQuiz}
            className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <PlusCircle className="h-4 w-4" /> Publish Quick Quiz (1-Question Check)
            </h3>
            <input
              required
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder="Quiz title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={2}
              value={quizPrompt}
              onChange={(e) => setQuizPrompt(e.target.value)}
              placeholder="Question prompt"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <textarea
              required
              rows={3}
              value={quizChoices}
              onChange={(e) => setQuizChoices(e.target.value)}
              placeholder="Answer choices (one per line)"
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="number"
                min={0}
                value={quizAnswerIdx}
                onChange={(e) => setQuizAnswerIdx(e.target.value)}
                placeholder="Correct index (0-based)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                value={quizExplanation}
                onChange={(e) => setQuizExplanation(e.target.value)}
                placeholder="Explanation"
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Publish Quiz
            </button>
          </form>
        </div>
      )}

      {subTab === 'journals' && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">
            Student Journals ({journals.length})
          </h3>
          {journals.length === 0 ? (
            <p className="text-xs text-slate-500">No journal submissions yet.</p>
          ) : (
            journals.map((j) => (
              <article key={j.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{j.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {j.full_name} ({j.section}) · {j.entry_type} · +{j.xp_awarded} XP
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleFeatured(j)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      j.is_featured
                        ? 'bg-amber-400 text-slate-900'
                        : 'border border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <Star className="h-3 w-3" />
                    {j.is_featured ? 'Featured' : 'Feature'}
                  </button>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-700">{j.content}</p>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}