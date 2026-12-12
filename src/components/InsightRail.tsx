import { RotateCcw, Sparkles, X } from 'lucide-react';
import type { Profile } from '../lib/types';
import { describeRole, ROLE_META, ROLE_ORDER } from '../lib/profile';

interface InsightRailProps {
  profile: Profile;
  onToggle: (enabled: boolean) => void;
  onReset: () => void;
  onClose: () => void;
}

export function InsightRail({ profile, onToggle, onReset, onClose }: InsightRailProps) {
  const rows = ROLE_ORDER.map((role) => ({
    role,
    meta: ROLE_META[role],
    summary: describeRole(profile, role),
  }));
  const totalSamples = rows.reduce((sum, row) => sum + row.summary.samples, 0);
  const readyCount = rows.filter((row) => row.summary.ready).length;

  return (
    <aside className="rail">
      <div className="rail-head">
        <h2>
          <Sparkles size={13} color="var(--accent)" />
          Adaptive formatting
        </h2>
        <button type="button" className="icon-btn tiny" title="Hide panel" onClick={onClose}>
          <X size={13} />
        </button>
      </div>

      <div className="rail-scroll">
        <div className="rail-card">
          <div className="rail-card-title">
            <span>{profile.enabled ? 'Watching' : 'Paused'}</span>
            <button
              type="button"
              className={`switch${profile.enabled ? ' on' : ''}`}
              role="switch"
              aria-checked={profile.enabled}
              aria-label="Automatically match my formatting"
              onClick={() => onToggle(!profile.enabled)}
            />
          </div>
          <p className="rail-empty">
            {profile.enabled
              ? 'When you format a line by hand, the pattern is learned and offered to the next line that belongs to it.'
              : 'Automatic formatting is paused. Nothing will be applied while you write.'}
          </p>
          <div className="rail-footnote">
            {totalSamples === 0
              ? 'No examples yet.'
              : `${totalSamples} example${totalSamples === 1 ? '' : 's'} learned · ${readyCount} pattern${readyCount === 1 ? '' : 's'} ready`}
          </div>
        </div>

        {profile.enabled && readyCount > 0 && (
          <div className="live-prediction">
            <span className="live-dot" />
            <span>
              Matching <strong>{rows.find((row) => row.summary.ready)?.meta.label.toLowerCase()}</strong> while you
              type.
            </span>
          </div>
        )}

        <div className="rail-card">
          <div className="rail-card-title">
            <span>What it has learned</span>
          </div>
          {rows.map(({ role, meta, summary }) => (
            <div className="role-row" key={role}>
              <div className="role-head">
                <span className="role-name">{meta.label}</span>
                <span className="role-samples">
                  {summary.samples > 0 ? `${summary.samples}×` : '—'}
                </span>
              </div>
              <div className="pills">
                {summary.labels.length > 0 ? (
                  summary.labels.map((label) => (
                    <span className="pill accent" key={label}>
                      {label}
                    </span>
                  ))
                ) : (
                  <span className="pill muted">
                    {role === 'body' ? 'Never auto-applied' : 'Waiting for examples'}
                  </span>
                )}
              </div>
              <div className="rail-footnote">{meta.hint}</div>
            </div>
          ))}
        </div>

        <div className="rail-card">
          <div className="rail-card-title">
            <span>Two things to know</span>
          </div>
          <p className="rail-empty" style={{ margin: 0 }}>
            <strong>Tab</strong> accepts the ghost completion. Nothing else is inserted for you. Lines you formatted
            by hand keep their formatting; only freshly typed lines are matched.
          </p>
          <div className="rail-actions">
            <button type="button" className="btn-ghost" onClick={onReset}>
              <RotateCcw size={11} /> Forget learned styles
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
