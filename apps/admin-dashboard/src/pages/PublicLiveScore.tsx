import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Maximize } from 'lucide-react';
import api from '../services/api';
import LeaderboardTable from '../components/LeaderboardTable';
import type { BoardEntry } from '../components/LeaderboardTable';
import { LiveSyncBadge, Spinner } from '../components/ui/Loading';

type Board = {
  tournament: { id: string; code: string | null; name: string; course: string; date: string; isFinished: boolean };
  entries: BoardEntry[];
};

const POLL_MS = 10_000;

/**
 * Public live score for one tournament: /live/score/:tournamentId. No login; uses only the
 * leaderboard endpoint (names, flight, handicap, scores; no contact data).
 */
const PublicLiveScore = () => {
  const { id } = useParams();
  const [board, setBoard] = useState<Board | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [failing, setFailing] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || !id) return;
      refreshing = true;
      try {
        const res = await api.get(`/tournaments/${encodeURIComponent(id)}/leaderboard`, { silent: true });
        setBoard(res.data);
        setNotFound(false);
        setLastSyncAt(new Date());
        setFailing(false);
      } catch (err: any) {
        if (err?.response?.status === 404) setNotFound(true);
        else setFailing(true); // keep the last data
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
  }, [id]);

  const t = board?.tournament;

  return (
    <div className="min-h-screen bg-[#003d36] text-white font-sans">
      <header className="sticky top-0 z-10 bg-[#002e29]/95 backdrop-blur border-b border-white/10 px-4 md:px-10 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo1.png" alt="" className="h-8 w-auto brightness-0 invert" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.2em] ${t?.isFinished ? 'bg-emerald-500 text-emerald-950' : 'bg-red-600'}`}>
                  {t?.isFinished ? 'Final' : '● Live Score'}
                </span>
                {t?.code && <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Kode {t.code}</span>}
              </div>
              <h1 className="truncate text-xl md:text-3xl font-black uppercase italic tracking-tight">{t?.name ?? 'Live Score'}</h1>
              {t && (
                <p className="text-xs font-bold text-white/60">
                  {t.course} · {new Date(t.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LiveSyncBadge lastSyncAt={lastSyncAt} failing={failing} now={now} staleAfterMs={POLL_MS * 3} />
            <button
              type="button"
              aria-label="Layar penuh"
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
              className="hidden md:flex h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 items-center justify-center"
            >
              <Maximize size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-10 py-6">
        {!loaded ? (
          <div className="py-24 flex items-center justify-center gap-3 text-white/70">
            <Spinner size={24} className="text-emerald-300" />
            <span className="text-sm font-black uppercase tracking-widest">Memuat live score...</span>
          </div>
        ) : notFound || !board ? (
          <div className="py-24 text-center text-white/60">
            <p className="text-2xl font-black uppercase tracking-widest">Turnamen tidak ditemukan</p>
            <p className="mt-2 text-sm font-bold">Periksa kembali link live score dari panitia.</p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white/[0.06] border border-white/10 p-4 md:p-6">
            <LeaderboardTable entries={board.entries} dark />
          </div>
        )}
      </main>
    </div>
  );
};

export default PublicLiveScore;
