import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Maximize, Minimize, Users } from 'lucide-react';
import api from '../services/api';
import { LiveSyncBadge, Spinner } from '../components/ui/Loading';

type LivePlayer = { name: string; handicap?: string | number; flight?: string };
type LiveGroup = { number: number; flightType?: string; players: LivePlayer[] };
type LiveData = { course: string; tournamentName: string; status: 'DRAFT' | 'FINAL'; groups: LiveGroup[]; revealed?: number; updatedAt: string };

const POLL_MS = 3000;
const FLIGHT_BADGE = ['bg-sky-400/20 text-sky-200', 'bg-emerald-400/20 text-emerald-200', 'bg-amber-400/20 text-amber-200', 'bg-fuchsia-400/20 text-fuchsia-200', 'bg-rose-400/20 text-rose-200'];

const signature = (g: LiveGroup) => g.players.map((p) => p.name).join('|');

/**
 * Public "Live Grouping" screen (share screen / TV for players): shows the groups the
 * admin is generating, updating live, without any admin UI around it.
 */
const LiveGrouping = () => {
  const [params] = useSearchParams();
  const course = params.get('course') ?? '';
  const [data, setData] = useState<LiveData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [failing, setFailing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [changed, setChanged] = useState<Set<number>>(new Set());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevSigs = useRef<Map<number, string> | null>(null);
  // Reveal ("entertain"): newly revealed flight gets a full-screen spotlight first.
  const [spotlight, setSpotlight] = useState<LiveGroup | null>(null);
  const prevVisible = useRef<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const res = await api.get('/tournaments/live-grouping', { params: course ? { course } : undefined, silent: true });
        const next: LiveData | null = res.data || null;
        setData((prev) => {
          if (next && prev?.updatedAt !== next.updatedAt) {
            // Flash the flights whose players changed since the last update.
            const sigs = new Map(next.groups.map((g) => [g.number, signature(g)]));
            if (prevSigs.current) {
              const diff = new Set<number>();
              sigs.forEach((sig, n) => prevSigs.current!.get(n) !== sig && diff.add(n));
              setChanged(diff);
              window.setTimeout(() => setChanged(new Set()), 4000);
            }
            prevSigs.current = sigs;
          }
          return next;
        });
        setLastSyncAt(new Date());
        setFailing(false);
      } catch {
        setFailing(true);
      } finally {
        refreshing = false;
        setLoaded(true);
      }
    };
    refresh();
    const poll = setInterval(refresh, POLL_MS);
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [course]);

  // Slow auto-scroll when the flights don't fit on screen (TV / projector).
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let dir = 1;
    let pause = 0;
    const t = setInterval(() => {
      if (el.scrollHeight <= el.clientHeight + 4) return;
      if (pause > 0) {
        pause--;
        return;
      }
      el.scrollTop += dir;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) {
        dir = -1;
        pause = 120;
      } else if (el.scrollTop <= 0) {
        dir = 1;
        pause = 120;
      }
    }, 40);
    return () => clearInterval(t);
  }, [data?.groups.length]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const flightOrder = useMemo(() => {
    const ids = [...new Set((data?.groups ?? []).flatMap((g) => g.players.map((p) => p.flight ?? '')))].filter(Boolean).sort();
    return (id?: string) => FLIGHT_BADGE[Math.max(0, ids.indexOf(id ?? '')) % FLIGHT_BADGE.length];
  }, [data]);

  const totalGroups = data?.groups.length ?? 0;
  const visibleCount = data ? (data.revealed == null || data.revealed < 0 ? totalGroups : Math.min(data.revealed, totalGroups)) : 0;
  const visibleGroups = (data?.groups ?? []).slice(0, visibleCount);
  const hiddenGroups = (data?.groups ?? []).slice(visibleCount);

  useEffect(() => {
    if (!data) return;
    const prev = prevVisible.current;
    prevVisible.current = visibleCount;
    if (prev === null || visibleCount <= prev || visibleCount === 0) return; // first load / reset: no spotlight
    setSpotlight(data.groups[visibleCount - 1]);
  }, [visibleCount, data]);

  // Hide the spotlight after the players have been read out. Kept separate from the effect
  // above, which re-runs on every poll and would otherwise cancel this timer.
  useEffect(() => {
    if (!spotlight) return;
    const t = window.setTimeout(() => setSpotlight(null), 2000 + spotlight.players.length * 700);
    return () => window.clearTimeout(t);
  }, [spotlight]);

  const totalPlayers = visibleGroups.reduce((t, g) => t + g.players.length, 0);
  const isFinal = data?.status === 'FINAL';

  return (
    <div className="h-screen w-full overflow-hidden bg-[#003d36] text-white flex flex-col font-sans">
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-4 px-6 md:px-10 py-5 bg-[#002e29] border-b border-white/10">
        <div className="flex items-center gap-4 min-w-0">
          <img src="/logo1.png" alt="" className="h-9 w-auto brightness-0 invert" />
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-red-600 px-3 py-1 text-[11px] font-black uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" /> Live Grouping
              </span>
              {data && (
                <span className={`rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.2em] ${isFinal ? 'bg-emerald-500 text-emerald-950' : 'bg-amber-400 text-amber-950 animate-pulse'}`}>
                  {isFinal ? 'Final' : 'Sedang disusun'}
                </span>
              )}
            </div>
            <h1 className="mt-2 truncate text-2xl md:text-4xl font-black uppercase italic tracking-tight">{data?.tournamentName ?? 'Golfinity Tournament'}</h1>
            <p className="text-sm font-bold text-white/60">{data?.course || course}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {data && (
            <div className="text-right">
              <p className="text-3xl font-black tabular-nums">
                {visibleCount}
                {visibleCount < totalGroups && <span className="text-xl text-white/40">/{totalGroups}</span>}
                <span className="text-base text-white/50"> flight</span>
              </p>
              <p className="text-sm font-bold text-white/60">{totalPlayers} pemain</p>
            </div>
          )}
          <LiveSyncBadge lastSyncAt={lastSyncAt} failing={failing} now={now} staleAfterMs={POLL_MS * 4} />
          <button
            type="button"
            aria-label="Layar penuh"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </header>

      <main ref={scroller} className="flex-1 overflow-y-auto px-6 md:px-10 py-8">
        {!loaded ? (
          <div className="h-full flex items-center justify-center gap-3 text-white/70">
            <Spinner size={28} className="text-emerald-300" />
            <span className="text-sm font-black uppercase tracking-widest">Menghubungkan...</span>
          </div>
        ) : !data || data.groups.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-white/60 text-center">
            <Users size={64} className="opacity-40" />
            <p className="text-2xl font-black uppercase tracking-widest">Menunggu admin menyusun grup...</p>
            <p className="text-sm font-bold">Halaman ini akan terisi otomatis.</p>
          </div>
        ) : (
          <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {visibleGroups.map((g) => (
              <section
                key={`${g.number}-${data.updatedAt}`}
                className={`rounded-3xl bg-white/[0.07] border p-5 animate-[revealUp_0.5s_ease-out_both] ${changed.has(g.number) ? 'border-amber-300 ring-4 ring-amber-300/40' : 'border-white/10'}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-black uppercase italic tracking-tight">
                    Flight <span className="text-4xl not-italic align-middle">{g.number}</span>
                  </h2>
                  {g.flightType && <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-black tracking-widest">{g.flightType}</span>}
                </div>
                <ol className="space-y-2">
                  {g.players.map((p, i) => (
                    <li key={`${p.name}-${i}`} className="flex items-center gap-3 rounded-2xl bg-black/20 px-4 py-3">
                      <span className="w-5 text-sm font-black text-white/40">{i + 1}</span>
                      <span className="flex-1 truncate text-lg font-black uppercase tracking-tight">{p.name}</span>
                      {p.handicap !== undefined && p.handicap !== '' && <span className="text-xs font-black text-white/60">HCP {p.handicap}</span>}
                      {p.flight && <span className={`rounded-md px-2 py-0.5 text-[11px] font-black ${flightOrder(p.flight)}`}>{p.flight}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {hiddenGroups.map((g) => (
              <section key={`hidden-${g.number}`} className="rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-5 min-h-[220px] flex flex-col items-center justify-center gap-3">
                <span className="text-sm font-black uppercase tracking-[0.3em] text-white/30">Flight {g.number}</span>
                <span className="text-7xl font-black text-white/15 animate-pulse">?</span>
              </section>
            ))}
          </div>
        )}
      </main>

      {spotlight && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001f1b]/90 backdrop-blur-md animate-[fadeIn_0.3s_ease-out_both]" role="status" aria-live="assertive">
          <div className="w-full max-w-3xl px-8 text-center">
            <p className="text-sm md:text-base font-black uppercase tracking-[0.5em] text-emerald-300 animate-[revealUp_0.5s_ease-out_both]">Flight</p>
            <p className="text-[9rem] md:text-[12rem] leading-none font-black italic animate-[popIn_0.7s_ease-out_both]">{spotlight.number}</p>
            <div className="mt-6 space-y-3">
              {spotlight.players.map((p, i) => (
                <div
                  key={`${p.name}-${i}`}
                  className="mx-auto max-w-xl flex items-center gap-4 rounded-2xl bg-white/10 px-6 py-4 animate-[revealUp_0.5s_ease-out_both]"
                  style={{ animationDelay: `${700 + i * 600}ms` }}
                >
                  <span className="text-xl font-black text-white/40">{i + 1}</span>
                  <span className="flex-1 text-left text-2xl md:text-4xl font-black uppercase tracking-tight">{p.name}</span>
                  {p.handicap !== undefined && p.handicap !== '' && <span className="text-sm font-black text-white/60">HCP {p.handicap}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveGrouping;
