## ADDED Requirements

### Requirement: Only Admins see the admin page
`/admin` SHALL show the admin UI only to a signed-in Admin. A signed-in Member who isn't an Admin SHALL see "Only an Admin can see this page", and a visitor signed out SHALL be offered Sign in (Decision 65).

#### Scenario: An Admin opens the page
- **WHEN** a signed-in Admin opens `/admin`
- **THEN** the page shows the Members and Tournaments sections

#### Scenario: A Member who isn't an Admin
- **WHEN** a signed-in Member who isn't an Admin opens `/admin`
- **THEN** the page says "Only an Admin can see this page" and shows no Members or Tournaments

#### Scenario: Signed out
- **WHEN** a visitor who isn't signed in opens `/admin`
- **THEN** the page offers Sign in

### Requirement: The Members section
The admin page SHALL list every Member, deactivated ones included, sorted by display name, each with avatar, display name, username, an Admin badge when they are an Admin, a Deactivated badge when they are deactivated, and the actions that apply to them. The signed-in Admin's own row SHALL have no actions (Decision 66).

#### Scenario: Rows and badges
- **GIVEN** an active Admin, a deactivated Member and an active Member
- **WHEN** an Admin opens `/admin`
- **THEN** the first shows the Admin badge with Remove Admin and Deactivate, the second shows the Deactivated badge with Make Admin and Reactivate, and the third shows Make Admin and Deactivate

#### Scenario: One's own row
- **WHEN** an Admin finds their own row
- **THEN** it shows their badges and no actions

### Requirement: Member actions happen on one tap
Make Admin, Remove Admin, Deactivate and Reactivate SHALL act at once with no confirmation, and the row SHALL change only once the backend confirms (Decisions 67 and 70).

#### Scenario: Making a Member an Admin
- **WHEN** an Admin presses Make Admin on a Member's row
- **THEN** the button is disabled while the request runs, and the row then shows the Admin badge and Remove Admin

#### Scenario: Deactivating a Member
- **WHEN** an Admin presses Deactivate on a Member's row
- **THEN** the row then shows the Deactivated badge and Reactivate

### Requirement: Failures are shown, and a lost Admin role is noticed
A failed action SHALL show the backend's message in a dismissible banner. A 403 `admin_only` SHALL re-fetch the signed-in Member, after which the page and the account menu reflect that they are no longer an Admin (Decision 70).

#### Scenario: The backend refuses an action
- **WHEN** an action fails with a backend error
- **THEN** a dismissible banner shows its message and the row is unchanged

#### Scenario: Admin removed by another Admin
- **WHEN** an action responds 403 with `admin_only`
- **THEN** the page says "Only an Admin can see this page" and the account menu no longer offers Admin

### Requirement: The Tournaments section
The admin page SHALL list every Tournament, newest first, each with its date, the Winner's avatar and name, the Winning Hand, the Pot, the number of Participants and Edit, with Show more loading the next page. It SHALL offer no way to delete a Tournament (Decision 68).

#### Scenario: More Tournaments than one page
- **WHEN** an Admin opens `/admin` and the backend has more Tournaments than its first page
- **THEN** the section shows the first page and Show more, which appends the next page

### Requirement: Editing a Tournament
Edit SHALL open the Record form, filled in with the Tournament, at `/admin/tournaments/:id`. Every field, the photo included, SHALL be editable; Save SHALL send only the changed fields and return to `/admin`; Cancel SHALL return without saving. The Participants offered SHALL include anyone already in the Tournament who has since been deactivated (Decision 69).

#### Scenario: Changing the Winning Hand
- **WHEN** an Admin edits a Tournament, changes only its Winning Hand and saves
- **THEN** the app sends a `PATCH` with only `winningHand`, and `/admin` shows the new Winning Hand

#### Scenario: A deactivated Participant
- **GIVEN** a Tournament whose Participants include a Member since deactivated
- **WHEN** an Admin edits it and saves without touching the Participants
- **THEN** that Member is still a Participant

#### Scenario: Removing the photo
- **WHEN** an Admin removes a Tournament's photo and saves
- **THEN** the Tournament has no photo
