-- JanMitra AI — PostgreSQL Row-Level Security (RLS) Defense-in-Depth (SEC-05)
-- Execute as migration/owner role on PostgreSQL (e.g. Supabase or self-managed Postgres).
-- Runtime application role sets transaction-local settings:
--   SET LOCAL app.current_user_id = '<uuid>';
--   SET LOCAL app.current_role    = '<citizen|district_municipal_admin|state_admin|developer_main_admin>';
--
-- IMPORTANT: RLS is defense-in-depth ONLY — FastAPI still enforces full RBAC + scope on every endpoint!

-- 1. Enable RLS on sensitive tables (default-deny when no policy matches)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE grievances ENABLE ROW LEVEL SECURITY;
ALTER TABLE grievance_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_otp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_access_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE portal_announcements ENABLE ROW LEVEL SECURITY;

-- 2. Portal announcements: public read of active items; ONLY state_admin & developer_main_admin may write (APR-050)
DROP POLICY IF EXISTS announcements_public_read ON portal_announcements;
CREATE POLICY announcements_public_read ON portal_announcements
    FOR SELECT
    USING (
        is_active = TRUE
        OR current_setting('app.current_role', true) IN ('state_admin', 'developer_main_admin')
    );

DROP POLICY IF EXISTS announcements_admin_write ON portal_announcements;
CREATE POLICY announcements_admin_write ON portal_announcements
    FOR ALL
    USING (current_setting('app.current_role', true) IN ('state_admin', 'developer_main_admin'))
    WITH CHECK (current_setting('app.current_role', true) IN ('state_admin', 'developer_main_admin'));

-- 3. Immutable append-only audit log: NO UPDATE or DELETE allowed via app policies!
DROP POLICY IF EXISTS audit_insert_any_service ON audit_events;
CREATE POLICY audit_insert_any_service ON audit_events
    FOR INSERT
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS audit_read_privileged ON audit_events;
CREATE POLICY audit_read_privileged ON audit_events
    FOR SELECT
    USING (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

-- 4. Internal staff-only notes: strictly hidden from citizens & guests!
DROP POLICY IF EXISTS internal_notes_staff_only ON internal_notes;
CREATE POLICY internal_notes_staff_only ON internal_notes
    FOR ALL
    USING (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    )
    WITH CHECK (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

-- 5. Sessions & OTP challenges: owner-scoped or developer_main_admin only
DROP POLICY IF EXISTS sessions_owner_or_main_admin ON sessions;
CREATE POLICY sessions_owner_or_main_admin ON sessions
    FOR ALL
    USING (
        user_id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) = 'developer_main_admin'
    )
    WITH CHECK (
        user_id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) = 'developer_main_admin'
    );

DROP POLICY IF EXISTS otp_backend_only ON email_otp_challenges;
CREATE POLICY otp_backend_only ON email_otp_challenges
    FOR ALL
    USING (current_setting('app.current_role', true) = 'developer_main_admin')
    WITH CHECK (current_setting('app.current_role', true) = 'developer_main_admin');

-- 6. Grievances: citizens read/insert own; staff read/update within FastAPI-enforced scope
DROP POLICY IF EXISTS grievances_select_policy ON grievances;
CREATE POLICY grievances_select_policy ON grievances
    FOR SELECT
    USING (
        citizen_user_id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

DROP POLICY IF EXISTS grievances_insert_policy ON grievances;
CREATE POLICY grievances_insert_policy ON grievances
    FOR INSERT
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS grievances_update_policy ON grievances;
CREATE POLICY grievances_update_policy ON grievances
    FOR UPDATE
    USING (
        citizen_user_id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

-- 7. Dedicated sensitive-data access logs: staff append; privileged read only
DROP POLICY IF EXISTS data_access_insert ON data_access_events;
CREATE POLICY data_access_insert ON data_access_events
    FOR INSERT
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS data_access_select ON data_access_events;
CREATE POLICY data_access_select ON data_access_events
    FOR SELECT
    USING (current_setting('app.current_role', true) IN ('state_admin', 'developer_main_admin'));

-- 8. Guest contacts & exact locations: restricted from public direct reads
DROP POLICY IF EXISTS guest_contacts_staff_only ON guest_contacts;
CREATE POLICY guest_contacts_staff_only ON guest_contacts
    FOR SELECT
    USING (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

DROP POLICY IF EXISTS guest_contacts_insert ON guest_contacts;
CREATE POLICY guest_contacts_insert ON guest_contacts
    FOR INSERT
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS grievance_locations_access ON grievance_locations;
CREATE POLICY grievance_locations_access ON grievance_locations
    FOR ALL
    USING (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
        OR EXISTS (
            SELECT 1 FROM grievances g
            WHERE g.id = grievance_locations.grievance_id
              AND g.citizen_user_id::text = current_setting('app.current_user_id', true)
        )
    );

-- 9. Users: self read/update or privileged admin roles
DROP POLICY IF EXISTS users_self_or_admin ON users;
CREATE POLICY users_self_or_admin ON users
    FOR SELECT
    USING (
        id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
    );

DROP POLICY IF EXISTS users_self_update ON users;
CREATE POLICY users_self_update ON users
    FOR UPDATE
    USING (
        id::text = current_setting('app.current_user_id', true)
        OR current_setting('app.current_role', true) IN ('state_admin', 'developer_main_admin')
    );

-- 10. Evidence files: private metadata read only for owner or staff
DROP POLICY IF EXISTS evidence_owner_or_staff ON evidence_files;
CREATE POLICY evidence_owner_or_staff ON evidence_files
    FOR SELECT
    USING (
        current_setting('app.current_role', true) IN (
            'district_municipal_admin',
            'state_admin',
            'developer_main_admin'
        )
        OR EXISTS (
            SELECT 1 FROM grievances g
            WHERE g.id = evidence_files.grievance_id
              AND g.citizen_user_id::text = current_setting('app.current_user_id', true)
        )
    );

DROP POLICY IF EXISTS evidence_insert ON evidence_files;
CREATE POLICY evidence_insert ON evidence_files
    FOR INSERT
    WITH CHECK (TRUE);
