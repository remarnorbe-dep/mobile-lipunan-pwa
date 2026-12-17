import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { supabase } from '../db/offlineSync';
import type { LeaderboardPlayerRow, LeaderboardVillageRow } from '../data/defaultCurriculum';

interface LeaderboardProps {
  currentStudentId: string;
}

export default function Leaderboard({ currentStudentId }: LeaderboardProps) {
  const [mode, setMode] = useState<'players' | 'villages'>('villages');
  const [players, setPlayers] = useState<LeaderboardPlayerRow[]>([]);
  const [villages, setVillages] = useState<LeaderboardVillageRow[]>([]);
  const [section, setSection] = useState('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRankings = useCallback(async () => {
    if (!navigator.onLine) {
      setError('Leaderboards require an internet connection.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [pRes, vRes] = await Promise.all([
        supabase.from('leaderboard_players').select('*').order('rank', { ascending: true }),
        supabase.from('leaderboard_villages').select('*').order('rank', { ascending: true })
      ]);
      if (pRes.error) throw pRes.error;
      if (vRes.error) throw vRes.error;
      setPlayers((pRes.data ?? []) as LeaderboardPlayerRow[]);
      setVillages((vRes.data ?? []) as LeaderboardVillageRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboards.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRankings();
  }, [loadRankings]);

  const sections = useMemo(() => {
    const names = new Set<string>(['All']);
    players.forEach((p) => names.add(p.section));
    villages.forEach((v) => names.add(v.section));
    return Array.from(names);
  }, [players, villages]);

  const filteredPlayers = players.filter((p) => section === 'All' || p.section === section);
  const filteredVillages = villages.filter((v) => section === 'All' || v.section === section);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900">Class Leaderboards</h2>
          </div>
          <button
            type="button"
            onClick={() => void loadRankings()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          <div className="flex flex-1 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('villages')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                mode === 'villages' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Village Score
            </button>
            <button
              type="button"
              onClick={() => setMode('players')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                mode === 'players' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Player XP
            </button>
          </div>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-slate-900"
          >
            {sections.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Sections' : s}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>
        )}

        <div className="space-y-2">
          {mode === 'villages'
            ? filteredVillages.map((row) => {
                const isMe = row.student_id === currentStudentId;
                return (
                  <div
                    key={row.student_id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                      isMe
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 text-center text-sm font-extrabold text-slate-700">
                        #{row.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                          {row.full_name} {isMe ? '(You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.section} · LIPUNAN {Number(row.lipunan_avg).toFixed(1)} · Mamamayan{' '}
                          {Number(row.mamamayan_avg).toFixed(1)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-slate-900">
                      {row.village_score}
                    </span>
                  </div>
                );
              })
            : filteredPlayers.map((row) => {
                const isMe = row.student_id === currentStudentId;
                return (
                  <div
                    key={row.student_id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                      isMe
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 text-center text-sm font-extrabold text-slate-700">
                        #{row.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                          {row.full_name} {isMe ? '(You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.section} · Lv {row.level} · INT {row.integrity} / MAL {row.malasakit} /
                          FOR {row.foresight}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-slate-900">
                      {row.xp} XP
                    </span>
                  </div>
                );
              })}

          {!loading &&
            !error &&
            ((mode === 'villages' && filteredVillages.length === 0) ||
              (mode === 'players' && filteredPlayers.length === 0)) && (
              <p className="py-6 text-center text-xs text-slate-500">No student rankings yet.</p>
            )}
        </div>
      </section>
    </div>
  );
}