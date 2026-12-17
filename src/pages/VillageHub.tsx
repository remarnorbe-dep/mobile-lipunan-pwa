import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, Search, Send, Sparkles, X } from 'lucide-react';
import { getDisplayXP, queuePlayerAction, type LocalSession } from '../db/offlineSync';
import { calculateLevelFromXP } from '../engine/simulation';
import type { CitizenProfile, Kinship, Priority, Zone } from '../engine/types';
import { LIPUNAN_LABELS, type VillageEventRecord } from '../data/defaultCurriculum';

interface VillageHubProps {
  session: LocalSession;
  pendingCount: number;
  activeEvent: VillageEventRecord | null;
  onNotify: (msg: string) => void;
}

const ZONES: Array<'All' | Zone> = ['All', 'Plaza', 'Market', 'Agricultural', 'Coastal', 'Upland'];
const KINSHIPS: Array<'All' | Kinship> = ['All', 'Clan A', 'Clan B', 'Parish', 'Independent'];
const PRIORITIES: Array<'All' | Priority> = [
  'All',
  'Livelihood',
  'Health',
  'Peace',
  'Environment',
  'Education',
  'Infrastructure'
];

function multiplierLabel(val: number) {
  if (val >= 70) return '1.5× + Aura';
  if (val >= 40) return '1.0×';
  return '0.5×';
}

export default function VillageHub({
  session,
  pendingCount,
  activeEvent,
  onNotify
}: VillageHubProps) {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'All' | Zone>('All');
  const [kinshipFilter, setKinshipFilter] = useState<'All' | Kinship>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [selectedCitizen, setSelectedCitizen] = useState<CitizenProfile | null>(null);
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventReply, setEventReply] = useState('');
  const [submittingEvent, setSubmittingEvent] = useState(false);

  const displayXp = getDisplayXP(session.xp, pendingCount);
  const displayLevel = calculateLevelFromXP(displayXp);
  const prevThreshold = displayLevel === 1 ? 0 : Math.floor(100 * Math.pow(displayLevel - 1, 1.5));
  const nextThreshold = Math.floor(100 * Math.pow(displayLevel, 1.5));
  const xpProgress = Math.min(
    100,
    Math.max(0, Math.round(((displayXp - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100))
  );

  const filteredCitizens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return session.citizens.filter((c) => {
      if (zoneFilter !== 'All' && c.Zone !== zoneFilter) return false;
      if (kinshipFilter !== 'All' && c.Kinship !== kinshipFilter) return false;
      if (priorityFilter !== 'All' && c.Priority !== priorityFilter) return false;
      if (q && !`${c.name} ${c.Archetype} ${c.Livelihood}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [session.citizens, search, zoneFilter, kinshipFilter, priorityFilter]);

  const handleSubmitEvent = async () => {
    if (!activeEvent || eventReply.trim().length < 15) {
      onNotify('Write at least 15 characters explaining your barangay response.');
      return;
    }
    setSubmittingEvent(true);
    try {
      await queuePlayerAction({
        action_type: 'event',
        reference_id: activeEvent.id,
        prompt_context: `Village Event: ${activeEvent.title}. Zone: ${activeEvent.affected_zone}. ${activeEvent.description}`,
        student_response: eventReply.trim()
      });
      setEventReply('');
      setShowEventForm(false);
      onNotify(
        navigator.onLine
          ? 'Event response queued for AI evaluation.'
          : 'Saved offline — will evaluate and sync once online.'
      );
    } finally {
      setSubmittingEvent(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Village Score Hero */}
      <section className="rounded-2xl bg-slate-900 p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Village Score
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold">{session.village_score}</span>
              <span className="text-sm text-slate-400">/ 2,000</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-800 px-3.5 py-2 text-right">
            <p className="text-xs text-slate-400">Level {displayLevel}</p>
            <p className="text-sm font-semibold text-amber-300">
              {displayXp} XP
              {pendingCount > 0 && (
                <span className="ml-1 text-[11px] font-normal text-amber-200">(pending)</span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11px] text-slate-400">
            <span>Progress to Level {displayLevel + 1}</span>
            <span>
              {displayXp} / {nextThreshold} XP
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-400 transition-all"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-slate-800/80 px-3 py-2">
            <p className="text-slate-400">LIPUNAN Avg</p>
            <p className="text-lg font-bold">{session.lipunan_avg.toFixed(2)}</p>
          </div>
          <div className="rounded-xl bg-slate-800/80 px-3 py-2">
            <p className="text-slate-400">Mamamayan Avg</p>
            <p className="text-lg font-bold">{session.mamamayan_avg.toFixed(2)}</p>
          </div>
        </div>
      </section>

      {/* 3 Leadership Stats */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-bold text-slate-900">Leadership Stats</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {([
            { label: 'Integrity', value: session.stats.Integrity, bar: 'bg-indigo-600' },
            { label: 'Malasakit', value: session.stats.Malasakit, bar: 'bg-emerald-600' },
            { label: 'Foresight', value: session.stats.Foresight, bar: 'bg-amber-500' }
          ] as const).map((stat) => (
            <div key={stat.label} className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-600">{stat.label}</p>
              <p className="mt-0.5 text-xl font-bold text-slate-900">{stat.value}</p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${stat.bar}`} style={{ width: `${stat.value}%` }} />
              </div>
              <p className="mt-1 text-[10px] font-medium text-slate-500">
                {multiplierLabel(stat.value)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Active Village Event */}
      {activeEvent && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                  Active Event · Zone: {activeEvent.affected_zone}
                </p>
                <h2 className="text-sm font-bold text-slate-900">{activeEvent.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {activeEvent.description}
                </p>
              </div>
            </div>
          </div>

          {!showEventForm ? (
            <button
              type="button"
              onClick={() => setShowEventForm(true)}
              className="mt-3 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Respond to Event
            </button>
          ) : (
            <div className="mt-3 space-y-2">
              <textarea
                rows={3}
                value={eventReply}
                onChange={(e) => setEventReply(e.target.value)}
                placeholder="Explain your concrete barangay response plan and how it protects vulnerable residents…"
                className="w-full rounded-xl border border-amber-300 bg-white p-2.5 text-sm outline-none focus:border-amber-600"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submittingEvent}
                  onClick={handleSubmitEvent}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit Response
                </button>
                <button
                  type="button"
                  onClick={() => setShowEventForm(false)}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 8 LIPUNAN Gauges */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-slate-900">8 LIPUNAN Gauges</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LIPUNAN_LABELS.map(({ key, label, short }) => {
            const val = session.lipunan[key] ?? 0;
            return (
              <div key={key} className="rounded-xl bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{label}</p>
                    <p className="text-[11px] text-slate-500">{short}</p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">{val}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      val >= 70 ? 'bg-emerald-500' : val >= 40 ? 'bg-sky-600' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 100-Citizen Directory */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">100 Unique Citizens</h2>
          <span className="text-xs text-slate-500">
            Showing {filteredCitizens.length} of {session.citizens.length}
          </span>
        </div>

        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, archetype, or job…"
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-slate-900"
            />
          </div>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value as 'All' | Zone)}
            className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-slate-900"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                Zone: {z}
              </option>
            ))}
          </select>
          <select
            value={kinshipFilter}
            onChange={(e) => setKinshipFilter(e.target.value as 'All' | Kinship)}
            className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-slate-900"
          >
            {KINSHIPS.map((k) => (
              <option key={k} value={k}>
                Kinship: {k}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
            className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-slate-900 sm:w-56"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                Priority: {p}
              </option>
            ))}
          </select>
        </div>

        <div className="grid max-h-96 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {filteredCitizens.map((c) => {
            const initials = c.name
              .split(' ')
              .map((p) => p[0])
              .slice(0, 2)
              .join('');
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCitizen(c)}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition hover:border-slate-400 hover:bg-white"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{c.name}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {c.Archetype} · {c.Zone}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            );
          })}
          {filteredCitizens.length === 0 && (
            <p className="col-span-full py-6 text-center text-xs text-slate-500">
              No citizens match your current filters.
            </p>
          )}
        </div>
      </section>

      {/* Citizen Profile Modal */}
      {selectedCitizen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setSelectedCitizen(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedCitizen.name}</h3>
                <p className="text-xs text-slate-600">{selectedCitizen.Archetype}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCitizen(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 flex flex-wrap gap-1.5 text-[11px]">
              {[
                `Zone: ${selectedCitizen.Zone}`,
                `Job: ${selectedCitizen.Livelihood}`,
                `Ideology: ${selectedCitizen.Ideology}`,
                `Priority: ${selectedCitizen.Priority}`,
                `Kinship: ${selectedCitizen.Kinship}`,
                `Remittances: ${selectedCitizen.Remittances}`,
                `Persuadability: ${selectedCitizen.Persuadability}`
              ].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700"
                >
                  {tag}
                </span>
              ))}
            </div>

            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              12 Dynamic Attributes
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {([
                ['Health', selectedCitizen.Health],
                ['Intelligence', selectedCitizen.Intelligence],
                ['Finances', selectedCitizen.Finances],
                ['Security', selectedCitizen.Security],
                ['Happiness', selectedCitizen.Happiness],
                ['Affinity', selectedCitizen.Affinity],
                ['Trust', selectedCitizen.Trust],
                ['Patronage (lower is better)', selectedCitizen.Patronage],
                ['Bayanihan', selectedCitizen.Bayanihan],
                ['Discernment', selectedCitizen.Discernment],
                ['Scrutiny', selectedCitizen.Scrutiny],
                ['Participation', selectedCitizen.Participation]
              ] as Array<[string, number]>).map(([label, val]) => (
                <div key={label} className="rounded-lg bg-slate-50 px-2.5 py-2">
                  <div className="flex justify-between gap-1">
                    <span className="truncate text-[11px] text-slate-600">{label}</span>
                    <span className="font-bold text-slate-900">{val}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        label.startsWith('Patronage') ? 'bg-amber-500' : 'bg-slate-800'
                      }`}
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}