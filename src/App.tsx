import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Home,
  LogOut,
  RefreshCw,
  Shield,
  Trophy,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';
import {
  flushSyncOutbox,
  getDisplayXP,
  localDb,
  supabase,
  type LocalSession
} from './db/offlineSync';
import {
  DEFAULT_EVENT,
  DEFAULT_LESSONS,
  DEFAULT_QUESTS,
  DEFAULT_QUIZZES,
  type LessonRecord,
  type QuestRecord,
  type QuizRecord,
  type VillageEventRecord
} from './data/defaultCurriculum';
import Login from './pages/Login';
import VillageHub from './pages/VillageHub';
import Quests from './pages/Quests';
import Journal from './pages/Journal';
import Learn from './pages/Learn';
import Leaderboard from './pages/Leaderboard';
import TeacherHub from './pages/TeacherHub';

type TabKey = 'hub' | 'quests' | 'journal' | 'learn' | 'ranks' | 'teacher';

export default function App() {
  const session = useLiveQuery(
    async () => (await localDb.session.get('active')) ?? null,
    []
  );
  const pendingCount = useLiveQuery(() => localDb.outbox.count(), []) ?? 0;
  const cachedLessons = useLiveQuery(() => localDb.lessons.orderBy('module_order').toArray(), []) as
    | LessonRecord[]
    | undefined;
  const cachedQuizzes = useLiveQuery(() => localDb.quizzes.toArray(), []) as QuizRecord[] | undefined;
  const cachedQuests = useLiveQuery(() => localDb.quests.orderBy('week_number').toArray(), []) as
    | QuestRecord[]
    | undefined;

  const [tab, setTab] = useState<TabKey>('hub');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeEvent, setActiveEvent] = useState<VillageEventRecord | null>(DEFAULT_EVENT);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const refreshCurriculum = useCallback(async () => {
    if (!navigator.onLine) return;

    const [lessonsRes, quizzesRes, questsRes, eventsRes] = await Promise.all([
      supabase.from('lessons').select('*').order('module_order', { ascending: true }),
      supabase.from('quizzes').select('*'),
      supabase.from('quests').select('*').order('week_number', { ascending: true }),
      supabase
        .from('village_events')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
    ]);

    if (!lessonsRes.error && lessonsRes.data && lessonsRes.data.length > 0) {
      await localDb.lessons.bulkPut(lessonsRes.data as Array<Record<string, unknown>>);
    }
    if (!quizzesRes.error && quizzesRes.data && quizzesRes.data.length > 0) {
      await localDb.quizzes.bulkPut(quizzesRes.data as Array<Record<string, unknown>>);
    }
    if (!questsRes.error && questsRes.data && questsRes.data.length > 0) {
      await localDb.quests.bulkPut(questsRes.data as Array<Record<string, unknown>>);
    }
    if (!eventsRes.error && eventsRes.data && eventsRes.data.length > 0) {
      setActiveEvent(eventsRes.data[0] as VillageEventRecord);
    }
  }, []);

  const handleManualSync = useCallback(async () => {
    if (!navigator.onLine) {
      showToast('Offline — turns are saved safely on this device.');
      return;
    }
    setIsSyncing(true);
    try {
      const result = await flushSyncOutbox();
      await refreshCurriculum();
      if (result.syncedCount > 0) {
        showToast(
          result.lastFeedback
            ? `Synced ${result.syncedCount} turn(s). Gabay: ${result.lastFeedback}`
            : `Synced ${result.syncedCount} turn(s) to cloud.`
        );
      } else {
        showToast('Everything is up to date.');
      }
    } finally {
      setIsSyncing(false);
    }
  }, [refreshCurriculum, showToast]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushSyncOutbox().then((res) => {
        if (res.syncedCount > 0) {
          showToast(
            res.lastFeedback
              ? `Back online — synced ${res.syncedCount} turn(s). ${res.lastFeedback}`
              : `Back online — synced ${res.syncedCount} turn(s).`
          );
        }
      });
      void refreshCurriculum();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshCurriculum, showToast]);

  // Flush any pending turns left over from an earlier reload & cache curriculum
  useEffect(() => {
    if (!session) return;
    if (navigator.onLine) {
      void flushSyncOutbox().then((res) => {
        if (res.syncedCount > 0) {
          showToast(
            res.lastFeedback
              ? `Synced ${res.syncedCount} pending turn(s). ${res.lastFeedback}`
              : `Synced ${res.syncedCount} pending turn(s).`
          );
        }
      });
      void refreshCurriculum();
    }
  }, [session?.student_id, refreshCurriculum, showToast]);

  const handleLogout = async () => {
    if (pendingCount > 0) {
      const ok = window.confirm(
        `You still have ${pendingCount} unsynced turn(s). Signing out clears them from this device. Continue anyway?`
      );
      if (!ok) return;
    }
    await localDb.transaction('rw', localDb.session, localDb.outbox, async () => {
      await localDb.session.delete('active');
      await localDb.outbox.clear();
    });
    setTab('hub');
  };

  if (session === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading Mobile Lipunan…
      </div>
    );
  }

  if (!session) {
    return (
      <Login
        onSuccess={(loggedIn: LocalSession) => {
          setTab(loggedIn.role === 'teacher' ? 'teacher' : 'hub');
          showToast(`Welcome, ${loggedIn.full_name}!`);
        }}
      />
    );
  }

  const lessons = cachedLessons && cachedLessons.length > 0 ? cachedLessons : DEFAULT_LESSONS;
  const quizzes = cachedQuizzes && cachedQuizzes.length > 0 ? cachedQuizzes : DEFAULT_QUIZZES;
  const quests = cachedQuests && cachedQuests.length > 0 ? cachedQuests : DEFAULT_QUESTS;
  const displayXp = getDisplayXP(session.xp, pendingCount);

  const navItems: Array<{ key: TabKey; label: string; icon: typeof Home }> = [
    { key: 'hub', label: 'Village', icon: Home },
    { key: 'quests', label: 'Quests', icon: Compass },
    { key: 'journal', label: 'Journal', icon: BookOpen },
    { key: 'learn', label: 'Learn', icon: GraduationCap },
    { key: 'ranks', label: 'Ranks', icon: Trophy },
    ...(session.role === 'teacher' ? [{ key: 'teacher' as TabKey, label: 'Teacher', icon: Shield }] : [])
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight">Mobile Lipunan</h1>
            <p className="truncate text-xs text-slate-300">
              {session.full_name} · {session.section} · {displayXp} XP
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isOnline ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>

            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-60"
              title="Sync queued turns and curriculum"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{pendingCount > 0 ? pendingCount : 'Sync'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="mx-auto mt-3 max-w-4xl px-4">
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 shadow-sm">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{toast}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="mx-auto mt-3 max-w-4xl px-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            <strong>{pendingCount}</strong> turn(s) saved offline on this device. They will automatically
            evaluate and sync when internet returns.
          </div>
        </div>
      )}

      <main className="mx-auto max-w-4xl px-4 py-4">
        {tab === 'hub' && (
          <VillageHub
            session={session}
            pendingCount={pendingCount}
            activeEvent={activeEvent}
            onNotify={showToast}
          />
        )}
        {tab === 'quests' && (
          <Quests quests={quests} studentId={session.student_id} onNotify={showToast} />
        )}
        {tab === 'journal' && <Journal studentId={session.student_id} onNotify={showToast} />}
        {tab === 'learn' && (
          <Learn
            lessons={lessons}
            quizzes={quizzes}
            studentId={session.student_id}
            onNotify={showToast}
          />
        )}
        {tab === 'ranks' && <Leaderboard currentStudentId={session.student_id} />}
        {tab === 'teacher' && session.role === 'teacher' && (
          <TeacherHub
            session={session}
            onCurriculumUpdated={refreshCurriculum}
            onNotify={showToast}
          />
        )}
      </main>

      <nav className="safe-pb fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-stretch justify-around px-1 pt-1.5">
          {navItems.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition ${
                  active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}