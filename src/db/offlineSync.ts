import Dexie, { type Table } from 'dexie';
import { createClient } from '@supabase/supabase-js';
import type {
  AIEvaluation,
  CitizenProfile,
  LipunanMetrics,
  PendingJournalEntry,
  PlayerStats
} from '../engine/types';
import { applyTurnSimulation, calculateLevelFromXP, computeScores } from '../engine/simulation';
import { generateSeedCitizens, INITIAL_LIPUNAN } from '../engine/seedCitizens';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const PROVISIONAL_XP_PER_TURN = 15;

export function getDisplayXP(confirmedXp: number, pendingCount: number): number {
  return confirmedXp + pendingCount * PROVISIONAL_XP_PER_TURN;
}

export interface LocalSession {
  id: string; // always 'active'
  student_id: string;
  pin: string;
  full_name: string;
  section: string;
  role: 'student' | 'teacher';
  xp: number; // strictly confirmed server-synced XP
  level: number;
  stats: PlayerStats;
  lipunan: LipunanMetrics;
  citizens: CitizenProfile[];
  last_turn_number: number;
  lipunan_avg: number;
  mamamayan_avg: number;
  village_score: number;
}

export interface OutboxTurn {
  turn_uuid: string;
  turn_number: number;
  action_type: 'quest' | 'quiz' | 'journal' | 'event';
  reference_id: string;
  prompt_context: string;
  student_response: string;
  journal_entry?: PendingJournalEntry;
  created_at: string;
  status: 'pending' | 'syncing' | 'failed';
}

class MobileLipunanDB extends Dexie {
  session!: Table<LocalSession, string>;
  outbox!: Table<OutboxTurn, string>;
  lessons!: Table<Record<string, unknown>, string>;
  quizzes!: Table<Record<string, unknown>, string>;
  quests!: Table<Record<string, unknown>, string>;

  constructor() {
    super('MobileLipunanDB');
    this.version(1).stores({
      session: 'id',
      outbox: 'turn_uuid, turn_number, status',
      lessons: 'id, module_order',
      quizzes: 'id, lesson_id',
      quests: 'id, week_number'
    });
  }
}

export const localDb = new MobileLipunanDB();

// Login or auto-register with ID + 4-digit PIN and seed initial 100 citizens
export async function loginOrRegisterStudent(params: {
  student_id: string;
  pin: string;
  full_name: string;
  section?: string;
}): Promise<{ ok: boolean; error?: string; session?: LocalSession }> {
  const seedCitizens = generateSeedCitizens();

  const { data, error } = await supabase.rpc('login_or_register_student', {
    p_student_id: params.student_id.trim(),
    p_pin: params.pin,
    p_full_name: params.full_name.trim(),
    p_section: params.section?.trim() || 'General',
    p_seed_lipunan: INITIAL_LIPUNAN,
    p_seed_citizens: seedCitizens
  });

  if (error || !data?.ok) {
    return { ok: false, error: data?.error || error?.message || 'Unable to sign in.' };
  }

  const s = data.student;
  const v = data.village;
  const lipunan: LipunanMetrics = v?.lipunan_metrics ?? INITIAL_LIPUNAN;
  const citizens: CitizenProfile[] = Array.isArray(v?.citizens) && v.citizens.length > 0 ? v.citizens : seedCitizens;
  const scores = computeScores(lipunan, citizens);

  const session: LocalSession = {
    id: 'active',
    student_id: s.student_id,
    pin: params.pin,
    full_name: s.full_name,
    section: s.section,
    role: s.role,
    xp: s.xp,
    level: s.level,
    stats: {
      Integrity: s.integrity,
      Malasakit: s.malasakit,
      Foresight: s.foresight
    },
    lipunan,
    citizens,
    last_turn_number: s.last_turn_number,
    lipunan_avg: scores.lipunanAvg,
    mamamayan_avg: scores.mamamayanAvg,
    village_score: scores.villageScore
  };

  await localDb.session.put(session);
  return { ok: true, session };
}

// Queue a student decision/reflection locally (works 100% offline)
export async function queuePlayerAction(params: {
  action_type: 'quest' | 'quiz' | 'journal' | 'event';
  reference_id: string;
  prompt_context: string;
  student_response: string;
  journal_entry?: PendingJournalEntry;
}) {
  const session = await localDb.session.get('active');
  if (!session) throw new Error('No active student session');

  const nextTurn = session.last_turn_number + 1;
  const turn: OutboxTurn = {
    turn_uuid: crypto.randomUUID(),
    turn_number: nextTurn,
    action_type: params.action_type,
    reference_id: params.reference_id,
    prompt_context: params.prompt_context,
    student_response: params.student_response,
    journal_entry: params.journal_entry,
    created_at: new Date().toISOString(),
    status: 'pending'
  };

  await localDb.transaction('rw', localDb.session, localDb.outbox, async () => {
    await localDb.outbox.add(turn);
    await localDb.session.update('active', {
      last_turn_number: nextTurn
    });
  });

  if (navigator.onLine) {
    void flushSyncOutbox();
  }

  return turn;
}

let isFlushing = false;

// Flush queued offline turns sequentially to /api/evaluate + Supabase
export async function flushSyncOutbox(): Promise<{ syncedCount: number; lastFeedback?: string }> {
  if (isFlushing || !navigator.onLine) return { syncedCount: 0 };
  isFlushing = true;
  let syncedCount = 0;
  let lastFeedback: string | undefined;

  try {
    const pendingTurns = await localDb.outbox.orderBy('turn_number').toArray();

    for (const item of pendingTurns) {
      const session = await localDb.session.get('active');
      if (!session) break;

      await localDb.outbox.update(item.turn_uuid, { status: 'syncing' });

      // 1. Call Vercel /api/evaluate with jitter backoff for classroom bursts (15 RPM on Flash-Lite)
      const evalRes = await fetchWithBackoff('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: item.action_type,
          promptContext: item.prompt_context,
          studentResponse: item.student_response,
          currentLipunan: session.lipunan,
          playerStats: session.stats
        })
      });

      if (!evalRes.ok) {
        await localDb.outbox.update(item.turn_uuid, { status: 'pending' });
        break; // Stop loop to preserve chronological turn ordering
      }

      const payload = await evalRes.json();
      if (!payload?.ok || !payload?.evaluation) {
        await localDb.outbox.update(item.turn_uuid, { status: 'pending' });
        break;
      }

      const evaluation = payload.evaluation as AIEvaluation;

      // 2. Run deterministic 100-citizen + 8-LIPUNAN update
      const sim = applyTurnSimulation(session.stats, session.lipunan, session.citizens, evaluation);

      const awardedXp = Math.max(15, Math.min(75, Math.round(evaluation.xp_awarded || 25)));
      const nextXP = session.xp + awardedXp;
      const nextLevel = calculateLevelFromXP(nextXP);

      // 3. Persist atomically to Supabase via idempotent RPC
      const { data: rpcData, error: rpcError } = await supabase.rpc('sync_student_progress', {
        p_turn_uuid: item.turn_uuid,
        p_student_id: session.student_id,
        p_pin: session.pin,
        p_turn_number: item.turn_number,
        p_action_type: item.action_type,
        p_reference_id: item.reference_id,
        p_student_response: item.student_response,
        p_ai_evaluation: { ...evaluation, xp_awarded: awardedXp },
        p_student_patch: {
          xp: nextXP,
          level: nextLevel,
          integrity: sim.nextStats.Integrity,
          malasakit: sim.nextStats.Malasakit,
          foresight: sim.nextStats.Foresight,
          lipunan_avg: sim.scores.lipunanAvg,
          mamamayan_avg: sim.scores.mamamayanAvg,
          village_score: sim.scores.villageScore
        },
        p_lipunan_metrics: sim.nextLipunan,
        p_citizens: sim.nextCitizens,
        p_journal_entry: item.journal_entry ?? null
      });

      if (rpcError || !rpcData?.ok) {
        await localDb.outbox.update(item.turn_uuid, { status: 'pending' });
        break;
      }

      // 4. Commit reconciled state & remove outbox item in one atomic IndexedDB transaction
      // (If the browser lost connection right after Supabase committed earlier, duplicate: true safely finishes local commit.)
      await localDb.transaction('rw', localDb.session, localDb.outbox, async () => {
        await localDb.session.update('active', {
          xp: nextXP,
          level: nextLevel,
          stats: sim.nextStats,
          lipunan: sim.nextLipunan,
          citizens: sim.nextCitizens,
          lipunan_avg: sim.scores.lipunanAvg,
          mamamayan_avg: sim.scores.mamamayanAvg,
          village_score: sim.scores.villageScore
        });
        await localDb.outbox.delete(item.turn_uuid);
      });

      syncedCount++;
      lastFeedback = evaluation.mentor_feedback;
    }
  } finally {
    isFlushing = false;
  }

  return { syncedCount, lastFeedback };
}

async function fetchWithBackoff(url: string, options: RequestInit, retries = 3): Promise<Response> {
  let lastRes!: Response;
  for (let attempt = 0; attempt < retries; attempt++) {
    lastRes = await fetch(url, options);
    if (lastRes.ok || (lastRes.status !== 429 && lastRes.status !== 503)) {
      return lastRes;
    }
    // Random jitter backoff: ~2–4s, ~4–6s, ~8–10s across attempts
    if (attempt < retries - 1) {
      const jitterMs = 2000 * Math.pow(2, attempt) + Math.floor(Math.random() * 2000);
      await new Promise((r) => setTimeout(r, jitterMs));
    }
  }
  return lastRes;
}

// Automatically flush offline queue whenever connection returns
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushSyncOutbox();
  });
}