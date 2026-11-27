import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { resetAccount, type ResetSummary } from '../../services/admin.service';
import type { UserProfile } from '../../types/user.types';

interface ResetAccountDialogProps {
  user: UserProfile | null;
  onClose: () => void;
  /** Called after a successful reset (refresh lists, close details). */
  onDone: () => void;
}

const REMOVED = [
  'Profile, public directory entry and application record',
  'Their posts and every application to them',
  'Their applications, and their place on any team',
  'Connections, notifications, saved items and contact card'
];

/**
 * Admin-only "Reset account": removes everything so the person goes through
 * the whole process again. Typed-email confirmation; sign-in is kept.
 */
export const ResetAccountDialog: React.FC<ResetAccountDialogProps> = ({ user, onClose, onDone }) => {
  const [typed, setTyped] = useState('');
  const [running, setRunning] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ResetSummary | null>(null);

  useEffect(() => {
    setTyped('');
    setRunning(false);
    setStepLabel('');
    setError(null);
    setSummary(null);
  }, [user?.uid]);

  if (!user) return null;
  const matches = typed.trim().toLowerCase() === (user.email || '').toLowerCase();

  const run = async () => {
    setRunning(true);
    setError(null);
    try {
      const result = await resetAccount(user, setStepLabel);
      setSummary(result);
      onDone();
    } catch (err: any) {
      console.error('[ResetAccountDialog] Reset failed:', err);
      setError(
        err?.code === 'permission-denied'
          ? 'Permission denied. The updated Firestore rules for account reset may not be deployed yet.'
          : err?.message || 'The reset did not finish. You can run it again safely.'
      );
    } finally {
      setRunning(false);
    }
  };

  const footer = summary ? (
    <Button variant="primary" onClick={onClose}>Done</Button>
  ) : (
    <>
      <Button variant="secondary" onClick={onClose} disabled={running}>Cancel</Button>
      <Button variant="danger" icon={<RotateCcw size={15} aria-hidden="true" />} onClick={run} loading={running} disabled={!matches || running}>
        Reset account
      </Button>
    </>
  );

  return (
    <Modal isOpen={Boolean(user)} onClose={() => !running && onClose()} title={summary ? 'Account reset' : `Reset ${user.displayName}’s account?`} maxWidth="540px" footer={footer}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="person" style={{ padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--bg-surface-subtle)' }}>
          <Avatar name={user.displayName} photoURL={user.photoURL} size={36} />
          <div style={{ minWidth: 0 }}>
            <div className="person-name">{user.displayName}</div>
            <div className="person-sub">{user.email}</div>
          </div>
        </div>

        {summary ? (
          <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-approved-text)', fontWeight: 600 }}>
              <CheckCircle2 size={18} aria-hidden="true" /> Everything was removed.
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              <li>{summary.posts} post(s) and {summary.applications} application(s)</li>
              <li>Removed from {summary.teamsLeft} team(s)</li>
              <li>{summary.notifications} notification(s), {summary.savedItems} saved item(s)</li>
              <li>Connections cleared ({summary.connectionsChecked} possible pairs checked)</li>
            </ul>
            <p style={{ fontSize: 13.5, margin: 0 }}>
              Next time they sign in with the same email, they’ll fill in the profile form and wait for approval again.
            </p>
          </div>
        ) : (
          <>
            <div>
              <div className="section-label">This permanently removes</div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7 }}>
                {REMOVED.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', background: 'var(--bg-surface-subtle)', padding: '10px 12px', borderRadius: 'var(--radius-sm)' }}>
              Their sign-in (email and password) is kept. When they sign in again, they start over: profile form → approval → welcome.
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
              Type <code style={{ fontWeight: 700 }}>{user.email}</code> to confirm
              <input
                className="input"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={running}
                aria-invalid={typed.length > 0 && !matches}
              />
            </label>
            {running && stepLabel ? (
              <div role="status" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{stepLabel}</div>
            ) : null}
            {error ? (
              <div role="alert" style={{ padding: '10px 14px', background: 'var(--status-rejected-bg)', color: 'var(--status-rejected-text)', borderRadius: 'var(--radius-sm)', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
                <AlertTriangle size={16} aria-hidden="true" /> {error}
              </div>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
};
