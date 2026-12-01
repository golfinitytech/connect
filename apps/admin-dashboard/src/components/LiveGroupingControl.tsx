import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Radio } from 'lucide-react';
import api from '../services/api';

type Player = { name?: string; handicap?: unknown; flight?: string };

const liveGroupingUrl = (course: string) => `/live/grouping?course=${encodeURIComponent(course)}`;

/**
 * Admin toggle that broadcasts the current groups to the public Live Grouping screen.
 * While on, every change to `groups` is pushed (debounced) so players see it live.
 */
const LiveGroupingControl = ({
  course,
  tournamentName,
  groups,
  status,
}: {
  course: string;
  tournamentName: string;
  groups: { players: Player[]; flightType?: string }[];
  status: 'DRAFT' | 'FINAL';
}) => {
  const storageKey = `live_grouping_on_${course}`;
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const timer = useRef<number | undefined>(undefined);

  const payload = JSON.stringify({
    course,
    tournamentName: tournamentName || 'Tournament',
    status,
    groups: groups.map((g, i) => ({
      number: i + 1,
      flightType: g.flightType ?? [...new Set(g.players.map((p) => p.flight).filter(Boolean))].join('+'),
      players: g.players.map((p) => ({ name: p.name ?? '', handicap: p.handicap ?? '', flight: p.flight ?? '' })),
    })),
  });

  useEffect(() => {
    if (!on || !course) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      setState('sending');
      try {
        await api.put('/tournaments/live-grouping', JSON.parse(payload), { silent: true });
        setState('sent');
      } catch {
        setState('error');
      }
    }, 600);
    return () => window.clearTimeout(timer.current);
  }, [on, payload, course]);

  const toggle = () => {
    const next = !on;
    setOn(next);
    try {
      localStorage.setItem(storageKey, next ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!next) setState('idle');
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-widest transition-all ${on ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
      >
        <Radio size={14} className={on ? 'animate-pulse' : ''} />
        {on ? 'Live: ON' : 'Tayangkan Live'}
      </button>
      <a
        href={liveGroupingUrl(course)}
        target="_blank"
        rel="noopener"
        className="flex items-center gap-1.5 text-xs font-black text-blue-600 hover:text-blue-700"
      >
        Buka layar Live Grouping <ExternalLink size={12} />
      </a>
      <span className="text-[11px] font-bold text-slate-400">
        {!on
          ? 'Grup belum ditayangkan ke pemain.'
          : state === 'sending'
            ? 'Mengirim ke layar...'
            : state === 'error'
              ? 'Gagal mengirim, akan dicoba lagi saat grup berubah.'
              : `Tampil di layar sebagai ${status === 'FINAL' ? 'FINAL' : 'sedang disusun'}.`}
      </span>
    </div>
  );
};

export default LiveGroupingControl;
