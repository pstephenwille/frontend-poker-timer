export const TIMER_PATH = '/';
export const LEADERBOARD_PATH = '/leaderboard';
export const RECORD_TOURNAMENT_PATH = '/tournaments/new';
export const ME_PATH = '/me';
export const ADMIN_PATH = '/admin';
const ADMIN_TOURNAMENTS_PATH = `${ADMIN_PATH}/tournaments`;
export const EDIT_TOURNAMENT_PATH = `${ADMIN_TOURNAMENTS_PATH}/:tournamentId`;
export const editTournamentPath = (tournamentId: string) => `${ADMIN_TOURNAMENTS_PATH}/${tournamentId}`;
