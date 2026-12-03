import { PALETTES, PALETTE_IDS, tokens } from '../lib/themes';
import type { ThemeChoice } from '../lib/types';
import { Icon } from './ui/Icon';

export function ThemePicker({ value, onChange }: { value: ThemeChoice; onChange: (t: ThemeChoice) => void }) {
  return (
    <div className="theme-picker">
      <div className="swatches" role="group" aria-label="Palette">
        {PALETTE_IDS.map((id) => {
          const t = tokens({ palette: id, mode: value.mode });
          return (
            <button
              key={id}
              type="button"
              className="swatch"
              aria-pressed={value.palette === id}
              onClick={() => onChange({ ...value, palette: id })}
            >
              <span className="sw" style={{ background: t.bg }}>
                <i style={{ background: t.accent }} />
                <i style={{ background: t.accent2 }} />
                <i style={{ background: t.course[2] }} />
                <i style={{ background: t.course[3] }} />
              </span>
              {PALETTES[id].label}
            </button>
          );
        })}
      </div>
      <div className="seg" role="group" aria-label="Mode" style={{ marginTop: 8 }}>
        <button type="button" aria-pressed={value.mode === 'dark'} onClick={() => onChange({ ...value, mode: 'dark' })}>
          <Icon name="moon" size={13} /> Dark
        </button>
        <button type="button" aria-pressed={value.mode === 'light'} onClick={() => onChange({ ...value, mode: 'light' })}>
          <Icon name="sun" size={13} /> Light
        </button>
      </div>
    </div>
  );
}
