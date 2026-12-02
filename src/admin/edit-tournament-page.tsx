import { useParams } from 'react-router';
import { EditTournamentForm } from '../tournaments/edit-tournament-form';
import { AdminOnly } from './admin-only';

export function EditTournamentPage() {
  const { tournamentId } = useParams();
  if (!tournamentId) throw new Error('EditTournamentPage needs the :tournamentId route parameter');

  return (
    <section className="record-tournament-page">
      <h1>Edit a Tournament</h1>
      <AdminOnly>
        {() => <EditTournamentForm key={tournamentId} tournamentId={tournamentId} />}
      </AdminOnly>
    </section>
  );
}
