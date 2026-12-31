import React, { useEffect, useState } from 'react';
import { Palette, X } from 'lucide-react';

const STORAGE_KEY = 'lale-palette-lab-v1';

const PALETTES = [
  {
    id: 'ihlamur',
    name: 'Ihlamurlu',
    note: 'Mevcut adaçayı & ıhlamur yeşili',
    swatches: ['#f3f6ec', '#d2e1c4', '#354635'],
  },
  {
    id: 'begonvil-sis',
    name: 'Begonvil Sisi',
    note: 'Krem & uçuk pudra gül',
    swatches: ['#fbf7f6', '#ecdddb', '#5a3444'],
  },
  {
    id: 'akdeniz-kili',
    name: 'Akdeniz Kili',
    note: 'Sıcak kireç & gün batımı terakota',
    swatches: ['#fbf5f0', '#e8d2c1', '#5a3428'],
  },
  {
    id: 'kucukcakil',
    name: 'Küçükçakıl Suyu',
    note: 'Akdeniz yeşim-turkuazı & deniz ışığı',
    swatches: ['#f1f7f6', '#c7e1dc', '#1e4b49'],
  },
  {
    id: 'murdum-ipegi',
    name: 'Mürdüm İpeği',
    note: 'Lale mürdümü & pudra dokusu',
    swatches: ['#f8f4f6', '#dfd0d9', '#4a263a'],
  },
];

export function PaletteLab() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('ihlamur');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && PALETTES.some(p => p.id === saved)) {
        setActive(saved);
      } else if (saved) {
        localStorage.setItem(STORAGE_KEY, 'ihlamur');
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (active === 'ihlamur') {
      delete document.documentElement.dataset.palette;
    } else {
      document.documentElement.dataset.palette = active;
    }
    try {
      localStorage.setItem(STORAGE_KEY, active);
    } catch {}
  }, [active]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const current = PALETTES.find(p => p.id === active) || PALETTES[0];

  return (
    <div className="palette-lab">
      {open && (
        <div
          id="palette-lab-panel"
          className="palette-lab-panel"
          role="region"
          aria-label="Geçici renk karşılaştırma aracı"
        >
          <div className="palette-lab-head">
            <div className="palette-lab-title">
              <Palette size={15} aria-hidden="true" />
              <strong>Renk Stüdyosu</strong>
              <span className="palette-lab-badge">Geçici</span>
            </div>
            <button
              type="button"
              className="palette-lab-close"
              aria-label="Renk panelini kapat"
              onClick={() => setOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="palette-lab-grid" role="group" aria-label="Renk kombinasyonları">
            {PALETTES.map(palette => (
              <button
                key={palette.id}
                type="button"
                className={'palette-lab-card' + (active === palette.id ? ' is-active' : '')}
                aria-pressed={active === palette.id}
                onClick={() => setActive(palette.id)}
              >
                <span className="palette-lab-swatches" aria-hidden="true">
                  {palette.swatches.map(hex => (
                    <span key={hex} style={{ background: hex }} />
                  ))}
                </span>
                <span className="palette-lab-copy">
                  <strong>{palette.name}</strong>
                  <small>{palette.note}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        className="palette-lab-fab"
        aria-expanded={open}
        aria-controls="palette-lab-panel"
        onClick={() => setOpen(prev => !prev)}
      >
        <span className="palette-lab-fab-dots" aria-hidden="true">
          {current.swatches.map(hex => (
            <span key={hex} style={{ background: hex }} />
          ))}
        </span>
        <span>Renkler: {current.name}</span>
      </button>
    </div>
  );
}
