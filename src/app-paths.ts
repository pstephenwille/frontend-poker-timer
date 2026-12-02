export const TIMER_PATH = '/';
export const LEADERBOARD_PATH = '/leaderboard';
export const RECORD_TOURNAMENT_PATH = '/tournaments/new';
export const ME_PATH = '/me';
export const ADMIN_PATH = '/admin';
export const EDIT_TOURNAMENT_PATH = '/admin/tournaments/:tournamentId';
export const editTournamentPath = (tournamentId: string) => `/admin/tournaments/${tournamentId}`;
