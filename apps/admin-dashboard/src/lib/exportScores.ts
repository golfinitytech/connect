import type { BoardEntry } from '../components/LeaderboardTable';

export type BoardTournament = {
  id: string;
  code: string | null;
  name: string;
  course: string;
  date: string;
  isFinished?: boolean;
  pars?: number[];
};

const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);
const DEFAULT_PARS = [4, 3, 4, 5, 4, 4, 3, 4, 5, 4, 3, 4, 4, 5, 4, 3, 5, 4];

// Column layout: Pos, Kode, Nama, Flight, Group, HCP, 1-9, F9, 10-18, B9, Total, To Par, Thru, Belum Konfirmasi, Status
const FIXED = ['Pos', 'Kode', 'Nama', 'Flight', 'Group', 'HCP'];
const TAIL = ['Total', 'To Par', 'Thru', 'Belum Konfirmasi', 'Status'];
const HEADER = [...FIXED, ...HOLES.slice(0, 9).map(String), 'F9', ...HOLES.slice(9).map(String), 'B9', ...TAIL];
const holeCol = (hole: number) => FIXED.length + hole + (hole > 9 ? 1 : 0); // 1-based column index
const F9_COL = FIXED.length + 10;
const B9_COL = FIXED.length + 20;

const toParLabel = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : String(n));
const safeSheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
const safeFileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Detailed score workbook: one "Semua" sheet plus one sheet per flight category.
 * Only confirmed scores (player or marshal) are written, the same numbers as the official
 * leaderboard; unconfirmed holes are counted in "Belum Konfirmasi".
 */
export async function exportScoresToExcel(tournament: BoardTournament, entries: BoardEntry[]) {
  const { default: ExcelJS } = await import('exceljs');
  const pars = tournament.pars?.length === 18 ? tournament.pars : DEFAULT_PARS;
  const parFront = pars.slice(0, 9).reduce((a, b) => a + b, 0);
  const parBack = pars.slice(9).reduce((a, b) => a + b, 0);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Golfinity Connect';
  wb.created = new Date();

  const dateLabel = new Date(tournament.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const thin = { style: 'thin' as const, color: { argb: 'FFD9DEE5' } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  const fill = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });

  const addSheet = (title: string, rows: BoardEntry[], useCategoryPos: boolean) => {
    const ws = wb.addWorksheet(safeSheetName(title), { views: [{ state: 'frozen', xSplit: 3, ySplit: 6 }] });

    ws.mergeCells(1, 1, 1, HEADER.length);
    ws.getCell(1, 1).value = tournament.name;
    ws.getCell(1, 1).font = { bold: true, size: 16 };
    ws.mergeCells(2, 1, 2, HEADER.length);
    ws.getCell(2, 1).value = `${tournament.course} · ${dateLabel}${tournament.code ? ` · Kode ${tournament.code}` : ''} · ${title}`;
    ws.getCell(2, 1).font = { color: { argb: 'FF64748B' } };
    ws.mergeCells(3, 1, 3, HEADER.length);
    ws.getCell(3, 1).value =
      `Diekspor ${new Date().toLocaleString('id-ID')}. Hanya skor yang sudah dikonfirmasi pemain/marshal yang dihitung (sama dengan leaderboard resmi).`;
    ws.getCell(3, 1).font = { italic: true, size: 9, color: { argb: 'FF94A3B8' } };

    // Row 5: header, row 6: par
    const header = ws.getRow(5);
    header.values = HEADER;
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.alignment = { horizontal: 'center', vertical: 'middle' };
    header.eachCell((c) => {
      c.fill = fill('FF0F2824');
      c.border = border;
    });

    const parRow = ws.getRow(6);
    const parValues: (string | number)[] = Array(HEADER.length).fill('');
    parValues[2] = 'PAR';
    HOLES.forEach((h) => (parValues[holeCol(h) - 1] = pars[h - 1]));
    parValues[F9_COL - 1] = parFront;
    parValues[B9_COL - 1] = parBack;
    parValues[B9_COL] = parFront + parBack;
    parRow.values = parValues;
    parRow.font = { bold: true, color: { argb: 'FF475569' } };
    parRow.alignment = { horizontal: 'center' };
    parRow.eachCell({ includeEmpty: true }, (c) => {
      c.fill = fill('FFF1F5F9');
      c.border = border;
    });

    rows.forEach((e, i) => {
      const byHole = new Map((e.holes ?? []).filter(Boolean).map((h) => [h!.hole, h!]));
      let front = 0;
      let back = 0;
      let frontN = 0;
      let backN = 0;
      const values: (string | number | null)[] = Array(HEADER.length).fill(null);
      values[0] = useCategoryPos ? e.categoryPositionLabel : e.positionLabel;
      values[1] = (e as any).code ?? '';
      values[2] = e.name;
      values[3] = e.flight || '-';
      values[4] = e.groupCode ?? '-';
      values[5] = e.handicap;
      HOLES.forEach((h) => {
        const s = byHole.get(h);
        if (!s) return;
        if (s.isOut) {
          values[holeCol(h) - 1] = 'NR';
          return;
        }
        if (s.status !== 'VALIDATED' || typeof s.strokes !== 'number') return;
        values[holeCol(h) - 1] = s.strokes;
        if (h <= 9) {
          front += s.strokes;
          frontN++;
        } else {
          back += s.strokes;
          backN++;
        }
      });
      values[F9_COL - 1] = frontN ? front : null;
      values[B9_COL - 1] = backN ? back : null;
      values[B9_COL] = e.holesPlayed ? e.gross : null;
      values[B9_COL + 1] = e.isOut ? 'NR' : e.holesPlayed ? toParLabel(e.toPar) : '-';
      values[B9_COL + 2] = e.isOut ? 'NR' : e.isFinished ? 'F' : e.holesPlayed;
      values[B9_COL + 3] = e.pendingHoles || null;
      values[B9_COL + 4] = e.isOut ? 'NR (tidak menyelesaikan)' : e.isFinished ? 'Selesai' : e.holesPlayed ? 'Bermain' : 'Belum mulai';

      const row = ws.getRow(7 + i);
      row.values = values;
      row.alignment = { horizontal: 'center', vertical: 'middle' };
      row.getCell(3).alignment = { horizontal: 'left' };
      row.getCell(3).font = { bold: true };
      row.eachCell({ includeEmpty: true }, (c) => (c.border = border));
      if (i % 2 === 1) row.eachCell({ includeEmpty: true }, (c) => (c.fill = fill('FFFAFAFA')));

      // Score colours like a scorecard: under par red, over par blue.
      HOLES.forEach((h) => {
        const v = values[holeCol(h) - 1];
        if (typeof v !== 'number') return;
        const diff = v - pars[h - 1];
        const cell = row.getCell(holeCol(h));
        if (diff < 0) cell.fill = fill('FFFEE2E2');
        else if (diff > 0) cell.fill = fill('FFDBEAFE');
      });
      [F9_COL, B9_COL, B9_COL + 1].forEach((col) => {
        const c = row.getCell(col);
        c.font = { bold: true };
        if (!(i % 2 === 1)) c.fill = fill('FFFEF3C7');
      });
      if (e.isOut) row.font = { color: { argb: 'FFB45309' } };
    });

    ws.columns.forEach((col, idx) => {
      col.width = idx === 2 ? 26 : idx === 1 ? 18 : idx === HEADER.length - 1 ? 22 : idx >= B9_COL - 1 ? 11 : idx < FIXED.length ? 9 : 5.5;
    });
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + rows.length, column: HEADER.length } };
  };

  addSheet('Semua', entries, false);
  const flights = [...new Set(entries.map((e) => e.flight).filter(Boolean))].sort();
  for (const f of flights) {
    // Server order is already by rank, so filtering keeps the category order.
    const rows = entries.filter((e) => e.flight === f);
    addSheet(`Flight ${f}`, rows, true);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const day = new Date(tournament.date).toISOString().slice(0, 10);
  a.href = url;
  a.download = `${safeFileName(`Detail Skor - ${tournament.name} - ${day}`)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
