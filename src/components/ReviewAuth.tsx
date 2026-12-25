'use client';

import { useEffect, useState, type ReactNode } from 'react';

const STORAGE_KEY = 'podreview_auth';

async function verifyPassword(password: string): Promise<boolean> {
  const res = await fetch('/api/podreview/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return res.ok;
}

/**
 * Review-password state, shared with src/app/podreview/page.tsx through the
 * same sessionStorage key so one unlock covers every review page in the tab.
 * `checked` is false until a saved password has been re-verified.
 */
export function useReviewAuth() {
  const [auth, setAuth] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) {
      setChecked(true);
      return;
    }
    verifyPassword(saved)
      .then((ok) => {
        if (ok) setAuth(saved);
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  function unlock(password: string) {
    sessionStorage.setItem(STORAGE_KEY, password);
    setAuth(password);
  }

  return { auth, checked, unlock };
}

export function ReviewAuthForm({ message, onAuth }: { message: string; onAuth: (pw: string) => void }) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (await verifyPassword(pw)) {
        onAuth(pw);
      } else {
        setError('Invalid password');
      }
    } catch {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 280, marginTop: 16 }}
    >
      <p style={{ margin: 0, fontSize: 14, color: '#6b7280' }}>{message}</p>
      <input
        type="password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        placeholder="Password"
        autoFocus
        style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: 6 }}
      />
      {error && <span style={{ color: '#b91c1c', fontSize: 13 }}>{error}</span>}
      <button type="submit" disabled={loading}>
        {loading ? 'Checking…' : 'Unlock'}
      </button>
    </form>
  );
}

/** Renders `children(password)` once unlocked, and the password form until then. */
export function RequireReviewAuth({ children }: { children: (auth: string) => ReactNode }) {
  const { auth, checked, unlock } = useReviewAuth();
  if (auth) return <>{children(auth)}</>;
  return (
    <main className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        {checked ? (
          <ReviewAuthForm message="Editing transcripts requires the review password." onAuth={unlock} />
        ) : (
          <p>Checking…</p>
        )}
      </div>
    </main>
  );
}
