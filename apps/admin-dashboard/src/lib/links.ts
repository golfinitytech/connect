/** Public live score page for one tournament (unique per tournament id, no login). */
export const publicLiveScoreUrl = (tournamentId: string) => `${window.location.origin}/live/score/${tournamentId}`;
