import { useState } from 'react';
import { BookMarked, Check, CheckCircle2, ChevronDown, ChevronUp, Send } from 'lucide-react';
import { queuePlayerAction } from '../db/offlineSync';
import type { LessonRecord, QuizRecord } from '../data/defaultCurriculum';

interface LearnProps {
  lessons: LessonRecord[];
  quizzes: QuizRecord[];
  studentId: string;
  onNotify: (msg: string) => void;
}

function loadReadIds(studentId: string): string[] {
  try {
    const raw = localStorage.getItem(`ml_read_lessons_${studentId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export default function Learn({ lessons, quizzes, studentId, onNotify }: LearnProps) {
  const [subTab, setSubTab] = useState<'lessons' | 'quizzes'>('lessons');
  const [openLessonId, setOpenLessonId] = useState<string | null>(lessons[0]?.id ?? null);
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(studentId));

  const [activeQuizId, setActiveQuizId] = useState<string | null>(quizzes[0]?.id ?? null);
  const [qIndex, setQIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [takeaway, setTakeaway] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeQuiz = quizzes.find((q) => q.id === activeQuizId) ?? quizzes[0] ?? null;
  const currentQ = activeQuiz?.questions[qIndex] ?? null;

  const markRead = (id: string) => {
    const next = Array.from(new Set([...readIds, id]));
    setReadIds(next);
    try {
      localStorage.setItem(`ml_read_lessons_${studentId}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    onNotify('Lesson marked as reviewed!');
  };

  const resetQuiz = (id: string) => {
    setActiveQuizId(id);
    setQIndex(0);
    setSelectedIdx(null);
    setAnswered(false);
    setCorrectCount(0);
    setQuizDone(false);
    setTakeaway('');
  };

  const handleCheckAnswer = () => {
    if (!currentQ || selectedIdx === null) return;
    setAnswered(true);
    if (selectedIdx === currentQ.answerIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuestion = () => {
    if (!activeQuiz) return;
    if (qIndex + 1 < activeQuiz.questions.length) {
      setQIndex((i) => i + 1);
      setSelectedIdx(null);
      setAnswered(false);
    } else {
      setQuizDone(true);
    }
  };

  const handleSubmitQuizReflection = async () => {
    if (!activeQuiz) return;
    setSubmitting(true);
    try {
      const total = activeQuiz.questions.length;
      await queuePlayerAction({
        action_type: 'quiz',
        reference_id: activeQuiz.id,
        prompt_context: `Adaptive Quiz: ${activeQuiz.title}. Score: ${correctCount}/${total}.`,
        student_response:
          takeaway.trim() ||
          `Completed quiz "${activeQuiz.title}" with a score of ${correctCount} out of ${total}.`
      });
      onNotify(
        navigator.onLine
          ? 'Quiz result & reflection queued for AI evaluation!'
          : 'Quiz saved offline — will sync once online.'
      );
      setTakeaway('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setSubTab('lessons')}
          className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
            subTab === 'lessons' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Offline Lessons ({lessons.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('quizzes')}
          className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
            subTab === 'quizzes' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Quizzes ({quizzes.length})
        </button>
      </div>

      {subTab === 'lessons' && (
        <div className="space-y-3">
          {lessons.map((lesson) => {
            const open = openLessonId === lesson.id;
            const done = readIds.includes(lesson.id);
            return (
              <article
                key={lesson.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenLessonId(open ? null : lesson.id)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Module {lesson.module_order} · {lesson.xp_reward} XP target
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900">{lesson.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{lesson.summary}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {done && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
                      {lesson.content_md.split('\n').map((line, i) => {
                        const trimmed = line.trim();
                        if (!trimmed) return <div key={i} className="h-1" />;
                        if (trimmed.startsWith('## ')) {
                          return (
                            <h4 key={i} className="pt-2 text-sm font-bold text-slate-900">
                              {trimmed.slice(3)}
                            </h4>
                          );
                        }
                        if (trimmed.startsWith('- ')) {
                          return (
                            <p key={i} className="pl-3">
                              • {trimmed.slice(2)}
                            </p>
                          );
                        }
                        return <p key={i}>{trimmed}</p>;
                      })}
                    </div>

                    {lesson.key_terms.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {lesson.key_terms.map((term) => (
                          <span
                            key={term}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                          >
                            <BookMarked className="h-3 w-3" /> {term}
                          </span>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => markRead(lesson.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                        done
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {done ? 'Reviewed' : 'Mark as Reviewed'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {subTab === 'quizzes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {quizzes.map((qz) => {
              const selected = activeQuiz?.id === qz.id;
              return (
                <button
                  key={qz.id}
                  type="button"
                  onClick={() => resetQuiz(qz.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <p className="text-sm font-bold">{qz.title}</p>
                  <p className={`text-[11px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {qz.questions.length} question(s)
                  </p>
                </button>
              );
            })}
          </div>

          {activeQuiz && currentQ && !quizDone && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">
                Question {qIndex + 1} of {activeQuiz.questions.length}
              </p>
              <h3 className="mt-1 text-base font-bold text-slate-900">{currentQ.prompt}</h3>

              <div className="mt-4 space-y-2">
                {currentQ.choices.map((choice, idx) => {
                  const isPicked = selectedIdx === idx;
                  const isCorrect = idx === currentQ.answerIndex;
                  let style = 'border-slate-200 bg-slate-50 text-slate-800';
                  if (answered && isCorrect) {
                    style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                  } else if (answered && isPicked && !isCorrect) {
                    style = 'border-rose-400 bg-rose-50 text-rose-900';
                  } else if (isPicked) {
                    style = 'border-slate-900 bg-slate-900 text-white';
                  }
                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={answered}
                      onClick={() => setSelectedIdx(idx)}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${style}`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>

              {answered && (
                <p className="mt-3 rounded-xl bg-slate-100 p-3 text-xs text-slate-700">
                  <strong>
                    {selectedIdx === currentQ.answerIndex ? 'Correct! ' : 'Review: '}
                  </strong>
                  {currentQ.explanation}
                </p>
              )}

              <div className="mt-4">
                {!answered ? (
                  <button
                    type="button"
                    disabled={selectedIdx === null}
                    onClick={handleCheckAnswer}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    {qIndex + 1 < activeQuiz.questions.length ? 'Next Question' : 'Finish Quiz'}
                  </button>
                )}
              </div>
            </section>
          )}

          {activeQuiz && quizDone && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">Quiz Complete!</h3>
              <p className="mt-1 text-sm text-slate-700">
                Score: <strong>{correctCount}</strong> / {activeQuiz.questions.length}
              </p>

              <div className="mt-4">
                <label htmlFor="quizTakeaway" className="mb-1 block text-xs font-semibold text-slate-700">
                  Short takeaway reflection (sent to Gabay ng Lipunan for bonus village impact):
                </label>
                <textarea
                  id="quizTakeaway"
                  rows={3}
                  value={takeaway}
                  onChange={(e) => setTakeaway(e.target.value)}
                  placeholder="How will you apply this lesson inside your virtual barangay?"
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitQuizReflection}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  Save Score & Reflection
                </button>
                <button
                  type="button"
                  onClick={() => resetQuiz(activeQuiz.id)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Retake
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}