import { useState, type FormEvent } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import { loginOrRegisterStudent, type LocalSession } from '../db/offlineSync';

interface LoginProps {
  onSuccess: (session: LocalSession) => void;
}

export default function Login({ onSuccess }: LoginProps) {
  const [studentId, setStudentId] = useState('');
  const [pin, setPin] = useState('');
  const [fullName, setFullName] = useState('');
  const [section, setSection] = useState('General');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!studentId.trim()) {
      setError('Please enter your assigned Student ID.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('PIN must be exactly 4 digits.');
      return;
    }
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!navigator.onLine) {
      setError('First sign-in requires internet access to load or create your village.');
      return;
    }

    setLoading(true);
    try {
      const result = await loginOrRegisterStudent({
        student_id: studentId.trim(),
        pin,
        full_name: fullName.trim(),
        section: section.trim() || 'General'
      });

      if (!result.ok || !result.session) {
        setError(result.error || 'Unable to sign in. Check your ID and 4-digit PIN.');
        return;
      }
      onSuccess(result.session);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-900 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-amber-400">
            <Users className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mobile Lipunan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ang Huwarang Barangay — Manage 100 unique citizens and build an accountable community.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="studentId" className="mb-1 block text-xs font-semibold text-slate-700">
              Student ID (or Teacher ID)
            </label>
            <input
              id="studentId"
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g., 2026-001"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="pin" className="mb-1 block text-xs font-semibold text-slate-700">
              4-Digit PIN
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tracking-widest outline-none focus:border-slate-900"
              autoComplete="current-password"
            />
          </div>

          <div>
            <label htmlFor="fullName" className="mb-1 block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Juan Dela Cruz"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              autoComplete="name"
            />
          </div>

          <div>
            <label htmlFor="section" className="mb-1 block text-xs font-semibold text-slate-700">
              Class Section
            </label>
            <input
              id="section"
              type="text"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="e.g., Grade 10 - Rizal"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? 'Entering Barangay…' : 'Enter Mobile Lipunan'}
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
          <span>
            New Student IDs register automatically with their chosen 4-digit PIN. After signing in
            once online, lessons, quizzes, quests, and journaling work offline.
          </span>
        </div>
      </div>
    </div>
  );
}