import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Eye, Pause, Play, Radio, RotateCcw, SkipForward } from 'lucide-react';
import api from '../services/api';

type Player = { name?: string; handicap?: unknown; flight?: string };

const liveGroupingUrl = (course: string) => `/live/grouping?course=${encodeURIComponent(course)}`;
const AUTO_EVERY_MS = 7000; // leaves time for the reveal animation on the public screen

const read = (key: string, fallback: string) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

/**
 * Admin control for the public Live Grouping screen: broadcast on/off and the "entertain"
 * reveal (one flight at a time, auto, or all). New groups restart the reveal from zero.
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
  const onKey = `live_grouping_on_${course}`;
  const revealKey = `live_grouping_revealed_${course}`;
  const [on, setOn] = useState(() => read(onKey, '0') === '1');
  const [revealed, setRevealed] = useState(() => Number(read(revealKey, '0')) || 0);
  const [auto, setAuto] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const total = groups.length;

  const groupsJson = JSON.stringify(
    groups.map((g, i) => ({
      number: i + 1,
      flightType: g.flightType ?? [...new Set(g.players.map((p) => p.flight).filter(Boolean))].join('+'),
      players: g.players.map((p) => ({ name: p.name ?? '', handicap: p.handicap ?? '', flight: p.flight ?? '' })),
    })),
  );

  // A new draw (different groups) restarts the reveal.
  const lastGroups = useRef(groupsJson);
  useEffect(() => {
    if (lastGroups.current !== groupsJson) {
      lastGroups.current = groupsJson;
      setRevealed(0);
      setAuto(false);
    }
  }, [groupsJson]);

  useEffect(() => write(revealKey, String(revealed)), [revealKey, revealed]);

  // Auto reveal, one flight every few seconds.
  useEffect(() => {
    if (!auto) return;
    const t = window.setInterval(() => {
      setRevealed((r) => {
        if (r >= total) {
          setAuto(false);
          return r;
        }
        return r + 1;
      });
    }, AUTO_EVERY_MS);
    return () => window.clearInterval(t);
  }, [auto, total]);

  // Push to the screen (debounced) whenever something changes.
  useEffect(() => {
    if (!on || !course) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      setState('sending');
      try {
        await api.put(
          '/tournaments/live-grouping',
          { course, tournamentName: tournamentName || 'Tournament', status, groups: JSON.parse(groupsJson), revealed: Math.min(revealed, total) },
          { silent: true },
        );
        setState('sent');
      } catch {
        setState('error');
      }
    }, 300);
    return () => window.clearTimeout(timer.current);
  }, [on, course, tournamentName, status, groupsJson, revealed, total]);

  const toggle = () => {
    const next = !on;
    setOn(next);
    write(onKey, next ? '1' : '0');
    if (next) setRevealed(0);
    else {
      setAuto(false);
      setState('idle');
    }
  };

  const btn = 'flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black uppercase tracking-widest transition-all disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={on}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-widest transition-all ${on ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          <Radio size={14} className={on ? 'animate-pulse' : ''} />
          {on ? 'Live: ON' : 'Tayangkan Live'}
        </button>
        <a href={liveGroupingUrl(course)} target="_blank" rel="noopener" className="flex items-center gap-1.5 text-xs font-black text-blue-600 hover:text-blue-700">
          Buka layar Live Grouping <ExternalLink size={12} />
        </a>
        <span className="text-[11px] font-bold text-slate-400">
          {!on
            ? 'Grup belum ditayangkan ke pemain.'
            : state === 'error'
              ? 'Gagal mengirim, akan dicoba lagi saat ada perubahan.'
              : total === 0
                ? 'Tekan Grouping untuk membuat grup.'
                : `Layar: ${Math.min(revealed, total)} dari ${total} flight terungkap${status === 'FINAL' ? ' (FINAL)' : ''}.`}
        </span>
      </div>

      {on && total > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button type="button" className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={revealed >= total} onClick={() => setRevealed((r) => Math.min(total, r + 1))}>
            <SkipForward size={14} /> Tampilkan Flight {Math.min(revealed + 1, total)}
          </button>
          <button type="button" className={`${btn} ${auto ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} disabled={revealed >= total} onClick={() => setAuto((a) => !a)}>
            {auto ? <Pause size={14} /> : <Play size={14} />} {auto ? 'Jeda' : `Auto (${AUTO_EVERY_MS / 1000} dtk)`}
          </button>
          <button type="button" className={`${btn} bg-slate-100 text-slate-700 hover:bg-slate-200`} disabled={revealed >= total} onClick={() => { setAuto(false); setRevealed(total); }}>
            <Eye size={14} /> Tampilkan Semua
          </button>
          <button type="button" className={`${btn} bg-slate-100 text-slate-700 hover:bg-slate-200`} disabled={revealed === 0} onClick={() => { setAuto(false); setRevealed(0); }}>
            <RotateCcw size={14} /> Ulang dari awal
          </button>
        </div>
      )}
    </div>
  );
};

export default LiveGroupingControl;
