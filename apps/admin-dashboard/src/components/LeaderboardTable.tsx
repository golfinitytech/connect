import { useMemo, useState } from 'react';
import { ninesFromHoles, nineLabel } from '../lib/nines';
import type { ServerHole } from '../lib/nines';

/** Entry shape of GET /tournaments/:id/leaderboard (server-computed, same as the tablet). */
export type BoardEntry = {
  playerId: string;
  name: string;
  flight: string;
  handicap: number;
  groupCode: string | null;
  gross: number;
  toPar: number;
  holesPlayed: number;
  pendingHoles: number;
  isOut: boolean;
  isFinished: boolean;
  positionLabel: string;
  categoryPositionLabel: string;
  holes?: ServerHole[];
};

const toParLabel = (e: BoardEntry) => (e.isOut ? 'NR' : e.holesPlayed === 0 ? '-' : e.toPar === 0 ? 'E' : e.toPar > 0 ? `+${e.toPar}` : String(e.toPar));
const toParColor = (e: BoardEntry, dark: boolean) =>
  e.isOut || e.holesPlayed === 0 ? (dark ? 'text-white/40' : 'text-slate-400') : e.toPar < 0 ? 'text-rose-500' : e.toPar === 0 ? (dark ? 'text-white' : 'text-slate-800') : (dark ? 'text-sky-300' : 'text-blue-600');

/**
 * Leaderboard with flight-category tabs. Ranks come from the server (positionLabel, or the
 * category position when a flight tab is selected), so it matches the tablet exactly.
 */
const LeaderboardTable = ({ entries, dark = false }: { entries: BoardEntry[]; dark?: boolean }) => {
  const [tab, setTab] = useState<string>('ALL');
  const flights = useMemo(() => [...new Set(entries.map((e) => e.flight).filter(Boolean))].sort(), [entries]);
  const rows = tab === 'ALL' ? entries : entries.filter((e) => e.flight === tab);
  const head = dark ? 'text-white/50 border-white/10' : 'text-slate-400 border-slate-200 bg-slate-50';
  const cell = dark ? 'border-white/5' : 'border-slate-100';

  return (
    <div className="space-y-3">
      {flights.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist">
          {['ALL', ...flights].map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={tab === f}
              onClick={() => setTab(f)}
              className={`rounded-xl px-4 py-2 text-xs font-black uppercase tracking-widest ${
                tab === f ? (dark ? 'bg-white text-[#003d36]' : 'bg-slate-900 text-white') : dark ? 'bg-white/10 text-white/70' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {f === 'ALL' ? 'Semua' : `Flight ${f}`}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className={`border-b text-[10px] font-black uppercase tracking-widest ${head}`}>
              <th className="px-3 py-3 w-14">Pos</th>
              <th className="px-3 py-3">Pemain</th>
              <th className="px-3 py-3 text-center">Flight</th>
              <th className="px-3 py-3 text-center hidden sm:table-cell">Group</th>
              <th className="px-3 py-3 text-center">To Par</th>
              <th className="px-3 py-3 text-center">F9</th>
              <th className="px-3 py-3 text-center">B9</th>
              <th className="px-3 py-3 text-center">Total</th>
              <th className="px-3 py-3 text-center">Thru</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={9} className={`px-3 py-10 text-center font-bold ${dark ? 'text-white/40' : 'text-slate-400'}`}>Belum ada pemain.</td></tr>
            )}
            {rows.map((e) => {
              const pos = tab === 'ALL' ? e.positionLabel : e.categoryPositionLabel;
              const leader = pos === '1' || pos === 'T1';
              const nines = ninesFromHoles(e.holes);
              const sub = dark ? 'text-white/70' : 'text-slate-500';
              return (
                <tr key={e.playerId} className={`border-b ${cell} ${leader && e.holesPlayed > 0 ? (dark ? 'bg-amber-400/10' : 'bg-amber-50') : ''}`}>
                  <td className="px-3 py-3 font-black tabular-nums">{pos}</td>
                  <td className="px-3 py-3">
                    <span className="font-black uppercase tracking-tight">{e.name}</span>
                    <span className={`ml-2 text-[10px] font-bold ${dark ? 'text-white/40' : 'text-slate-400'}`}>HCP {e.handicap}</span>
                  </td>
                  <td className="px-3 py-3 text-center font-black">{e.flight || '-'}</td>
                  <td className={`px-3 py-3 text-center font-bold hidden sm:table-cell ${dark ? 'text-white/60' : 'text-slate-500'}`}>{e.groupCode ?? '-'}</td>
                  <td className={`px-3 py-3 text-center text-lg font-black tabular-nums ${toParColor(e, dark)}`}>{toParLabel(e)}</td>
                  <td className={`px-3 py-3 text-center font-bold tabular-nums ${sub}`}>{nineLabel(nines.front)}</td>
                  <td className={`px-3 py-3 text-center font-bold tabular-nums ${sub}`}>{nineLabel(nines.back)}</td>
                  <td className="px-3 py-3 text-center font-black tabular-nums">{e.holesPlayed ? e.gross : '-'}</td>
                  <td className={`px-3 py-3 text-center font-bold tabular-nums ${dark ? 'text-white/70' : 'text-slate-500'}`}>
                    {e.isOut ? 'NR' : e.isFinished ? 'F' : e.holesPlayed}
                    {e.pendingHoles > 0 && <span className="ml-1 text-[10px] text-amber-500" title="Skor menunggu konfirmasi pemain">+{e.pendingHoles}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={`text-[11px] font-medium ${dark ? 'text-white/40' : 'text-slate-400'}`}>
        Skor dihitung dari hole yang sudah dikonfirmasi pemain atau marshal. Angka kuning (+n) = skor yang masih menunggu konfirmasi.
      </p>
    </div>
  );
};

export default LeaderboardTable;
