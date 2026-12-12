import type { Profile } from '../lib/types';
import { describeRole, ROLE_META, ROLE_ORDER } from '../lib/profile';

interface StylePanelProps {
  profile: Profile;
  onToggle: (enabled: boolean) => void;
  onReset: () => void;
  onClose: () => void;
}

export function StylePanel({ profile, onToggle, onReset, onClose }: StylePanelProps) {
  return (
    <div className="style-pop" role="dialog" aria-label="Learned formatting">
      <div className="style-pop-head">
        <span>Formatting</span>
        <button
          type="button"
          className={`switch${profile.enabled ? ' on' : ''}`}
          role="switch"
          aria-checked={profile.enabled}
          aria-label="Match my formatting automatically"
          onClick={() => onToggle(!profile.enabled)}
        />
      </div>

      {ROLE_ORDER.map((role) => {
        const summary = describeRole(profile, role);
        const value = summary.labels.length > 0 ? summary.labels.join(' · ') : 'No examples yet';
        return (
          <div className="style-row" key={role}>
            <span className="style-name">{ROLE_META[role].label}</span>
            <span className="style-value">{value}</span>
          </div>
        );
      })}

      <p className="style-note">
        Learned from formatting you apply by hand. Only new lines are matched.
      </p>

      <div className="style-pop-foot">
        <button type="button" className="link-btn" onClick={onReset}>
          Forget styles
        </button>
        <button type="button" className="link-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
