import { AdminOnly } from './admin-only';
import { MembersSection } from './members-section';
import { TournamentsSection } from './tournaments-section';

export function AdminPage() {
  return (
    <section className="admin-page">
      <h1>Admin</h1>
      <AdminOnly>
        {(admin) => (
          <>
            <MembersSection ownMemberId={admin.id} />
            <TournamentsSection />
          </>
        )}
      </AdminOnly>
    </section>
  );
}
