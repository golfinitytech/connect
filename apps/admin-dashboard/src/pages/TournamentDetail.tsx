import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { ArrowLeft, Copy, Eye, EyeOff, ExternalLink, FileSpreadsheet, Flag, QrCode, ShieldCheck, Trophy, Users } from 'lucide-react';
import api from '../services/api';
import LeaderboardTable from '../components/LeaderboardTable';
import type { BoardEntry } from '../components/LeaderboardTable';
import { PageLoader, Spinner, useAsyncAction } from '../components/ui/Loading';
import { exportScoresToExcel } from '../lib/exportScores';
import { publicLiveScoreUrl } from '../lib/links';

/** Admin view of one tournament (active or archived), opened from List Tournament. */
const TournamentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [t, setT] = useState<any>(null);
  const [entries, setEntries] = useState<BoardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [marshalPin, setMarshalPin] = useState<string | null>(null);
  // Export always fetches the latest leaderboard, so the file matches the moment of export.
  const { run: exportExcel, pending: exporting } = useAsyncAction(async () => {
    if (!id) return;
    try {
      const res = await api.get(`/tournaments/${id}/leaderboard`);
      setEntries(res.data?.entries ?? []);
      await exportScoresToExcel(res.data.tournament, res.data.entries ?? []);
    } catch (err: any) {
      alert(`Gagal export Excel: ${err?.response?.data?.message || err?.message || 'periksa koneksi'}`);
    }
  });
  const [showPin, setShowPin] = useState(false);
  const [pinCopied, setPinCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const [tRes, bRes] = await Promise.all([api.get(`/tournaments/${id}`), api.get(`/tournaments/${id}/leaderboard`)]);
        setT(tRes.data);
        setEntries(bRes.data?.entries ?? []);
        // Separate request: the PIN is never part of the normal tournament payload.
        api
          .get(`/tournaments/${id}/marshal-pin`, { silent: true })
          .then((r) => setMarshalPin(r.data?.marshalPin ?? null))
          .catch(() => setMarshalPin(null));
      } catch (e: any) {
        setError(e?.response?.status === 404 ? 'Turnamen tidak ditemukan.' : 'Gagal memuat detail turnamen.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <PageLoader label="Memuat detail turnamen..." className="min-h-[60vh]" />;
  if (error || !t) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center space-y-4">
        <p className="text-lg font-black text-slate-600">{error || 'Turnamen tidak ditemukan.'}</p>
        <button onClick={() => navigate('/admin/rounds/list-tournament')} className="px-5 py-3 rounded-2xl bg-slate-900 text-white text-xs font-black uppercase tracking-widest">Kembali</button>
      </div>
    );
  }

  const status = t.finishedAt ? 'SELESAI' : t.publishedAt ? 'AKTIF' : 'ARSIP';
  const url = publicLiveScoreUrl(t.id);
  const groups = [...(t.groups ?? [])].sort((a: any, b: any) => (a.number ?? 999) - (b.number ?? 999));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Salin link ini:', url);
    }
  };

  const copyPin = async () => {
    if (!marshalPin) return;
    try {
      await navigator.clipboard.writeText(marshalPin);
      setPinCopied(true);
      window.setTimeout(() => setPinCopied(false), 2000);
    } catch {
      setShowPin(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-6 rounded-[24px] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4 min-w-0">
            <button onClick={() => navigate('/admin/rounds/list-tournament')} aria-label="Kembali" className="p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-200">
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest border ${status === 'AKTIF' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>{status}</span>
                {t.code && <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Kode {t.code}</span>}
              </div>
              <h1 className="mt-1 text-2xl md:text-3xl font-black uppercase italic tracking-tight text-slate-800 truncate">{t.name}</h1>
              <p className="text-xs font-bold text-slate-400">
                {t.course} · {new Date(t.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · Tee {t.teeTime} · {t.rules} · {t.scoringMethod}
              </p>
            </div>
          </div>
          {status === 'AKTIF' && (
            <button onClick={() => navigate('/admin/rounds/tournament-players')} className="px-5 py-3 rounded-2xl bg-slate-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-[0.2em]">
              Kelola Pemain
            </button>
          )}
        </div>

        {/* Marshal code */}
        <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
          <div className="space-y-1">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-700 flex items-center gap-2"><ShieldCheck size={16} className="text-orange-500" /> Kode Marshal</h2>
            <p className="text-xs font-medium text-slate-500">PIN untuk marshal di tablet: edit skor yang sudah dikonfirmasi, mengaktifkan pemain NR, dan membuka kunci flight. Jangan dibagikan ke caddie atau pemain.</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="min-w-[120px] text-center rounded-xl bg-orange-50 border border-orange-200 px-4 py-2 text-2xl font-black tracking-[0.4em] text-orange-700 tabular-nums">
              {marshalPin ? (showPin ? marshalPin : '••••') : '-'}
            </span>
            <button type="button" disabled={!marshalPin} onClick={() => setShowPin((v) => !v)} aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'} className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 disabled:opacity-40">
              {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button type="button" disabled={!marshalPin} onClick={copyPin} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest disabled:opacity-40">
              <Copy size={13} /> {pinCopied ? 'Tersalin' : 'Salin'}
            </button>
          </div>
        </div>

        {/* Public live score */}
        <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm p-6 flex flex-col md:flex-row gap-6 md:items-center">
          <div className="shrink-0 self-center rounded-2xl border border-slate-200 p-3 bg-white">
            <QRCodeCanvas value={url} size={132} />
          </div>
          <div className="flex-1 min-w-0 space-y-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-700 flex items-center gap-2"><QrCode size={16} className="text-emerald-600" /> Live Score Publik</h2>
            <p className="text-xs font-medium text-slate-500">Link khusus turnamen ini. Bisa dibuka siapa saja tanpa login (pemain, penonton, layar TV). Tidak menampilkan data kontak pemain.</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 min-w-0 truncate rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">{url}</code>
              <button onClick={copy} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest">
                <Copy size={13} /> {copied ? 'Tersalin' : 'Salin'}
              </button>
              <a href={url} target="_blank" rel="noopener" className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-black uppercase tracking-widest">
                <ExternalLink size={13} /> Buka
              </a>
            </div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-700 flex items-center gap-2"><Trophy size={16} className="text-amber-500" /> Leaderboard</h2>
            <button
              type="button"
              onClick={() => exportExcel()}
              disabled={exporting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-black uppercase tracking-widest"
            >
              {exporting ? <Spinner size={14} /> : <FileSpreadsheet size={14} />}
              {exporting ? 'Menyiapkan file...' : 'Export Excel'}
            </button>
          </div>
          <LeaderboardTable entries={entries} />
        </div>

        {/* Flights */}
        <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-sm font-black uppercase tracking-widest text-slate-700 flex items-center gap-2">
            <Flag size={16} className="text-blue-600" /> Flight ({groups.length}) · <Users size={14} className="text-slate-400" /> {t.players?.length ?? 0} pemain
          </h2>
          {groups.length === 0 ? (
            <p className="text-sm font-bold text-slate-400">Belum ada flight.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((g: any) => (
                <div key={g.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black uppercase text-slate-800">Flight {g.number ?? g.code}</span>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      Start {g.startHole ?? '-'}{g.flightType ? ` · ${g.flightType}` : ''}
                    </span>
                  </div>
                  {(g.caddie?.name || g.caddie?.number) && (
                    <p className="text-[11px] font-bold text-slate-500">Caddie: {g.caddie?.name && g.caddie.name !== 'Unassigned' ? g.caddie.name : `No. ${g.caddie?.number}`}</p>
                  )}
                  {(g.players ?? []).map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl bg-white border border-slate-100 px-3 py-2 text-xs font-bold text-slate-700">
                      <span className="truncate">{p.name}</span>
                      <span className="shrink-0 ml-2 text-[10px] text-slate-400">HCP {p.handicap} · {p.flight}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TournamentDetail;
