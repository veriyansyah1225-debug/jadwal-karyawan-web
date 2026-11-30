# Preliminary Read-only Security and Migration Follow-up
Date: 2026-11-30
Repository: `veriyansyah1225-debug/jadwal-karyawan-web`
Supabase project ref: `gmrlzkowbotnuatqwqtt`
Environment: Existing production project — read-only inspection only

## Scope and safety
This follow-up inspected current table metadata, migration history, RLS policy metadata, and SECURITY DEFINER function definitions using read-only connector queries. No schema, data, migration history, backup, deployment, or account settings were changed. This is a preliminary review, not a complete penetration test or formal security certification.

## Current observed state
- PostgreSQL project reported healthy.
- Remote migration history now contains 17 versions, including changes added after the October reconciliation notes:
  - `20261013061521_create_login_history`
  - `20261023041139_create_user_visit_history`
  - `20261116035132_schedule_change_audit_log`
- Current table row counts are dynamic and differ from October snapshots:
  - employees: 65
  - employee_schedules: 1,278
  - departments: 2
  - jobs: 13
  - schedule_codes: 6
  - attendance_records: 0
  - employee_position_history: 0
  - user_profiles: 7
  - user_access_scopes: 3
  - admin_users: 1
  - login_history: 27
  - user_visit_history: 99
  - schedule_change_logs: 82
- RLS is enabled on the inspected public tables.

## Findings and recommended actions

### 1. Migration reconciliation remains incomplete — BLOCKER
Remote history contains 17 migrations, while the repository's migration folder was previously found incomplete and timestamp-mismatched. Before any production migration:
- verify a recoverable backup;
- obtain a schema dump through the authorized Supabase CLI workflow;
- reconstruct a baseline in an isolated environment;
- compare schema objects and policies;
- reconcile migration history only after review.

Do not run `db push`, `db reset --linked`, or `migration repair` as part of this preliminary review.

### 2. Attendance table has RLS but no policies — HIGH PRIORITY BEFORE USE
`public.attendance_records` currently has zero rows and no policies were observed in the October advisor finding. It is not ready for operational access. Define read/write roles and test them before implementing or activating attendance features. Do not add a permissive policy merely to silence the advisor.

### 3. SECURITY DEFINER function review — FOLLOW-UP REQUIRED
Observed SECURITY DEFINER functions:
- `capture_employee_schedule_change()` — search_path is `pg_catalog, public`; grants observed to postgres/service_role.
- `save_employee_monthly_schedule(bigint, date, date, jsonb)` — search_path is `pg_catalog, public`; function body checks active admin; grants include authenticated.
- `transfer_employee_position(bigint, bigint, bigint, date, text)` — search_path is `public`; body checks active admin; grants include authenticated.

Recommended next review:
- inspect each function's full behavior and data access;
- ensure the transfer function uses a hardened search_path such as `pg_catalog, public` and that the public schema is not writable by untrusted roles;
- verify EXECUTE grants are necessary and that unauthorized users receive denial;
- test admin/non-admin calls in an isolated environment before proposing any production change.

No function permissions or definitions were changed.

### 4. Extension placement — review before change
Earlier advisor inspection reported `btree_gist` in `public`. Confirm dependencies and test extension relocation in an isolated database before changing production.

### 5. RLS role tests still needed
Metadata review is not a substitute for role-based tests. Verify each intended role can access only its permitted department and can perform only allowed write operations. Test admin, HRD/manager, department supervisors, external/disabled users, and unauthenticated access using safe test identities in non-production.

## Next safe sequence
1. Verify backup and recovery capability.
2. Complete baseline reconstruction and test on an isolated database.
3. Reconcile migration history after a reviewed, tested baseline.
4. Perform a targeted SECURITY DEFINER/RLS review with test identities.
5. Design attendance access policies before the attendance feature is activated.
6. Only then plan production changes, with explicit approval and a rollback/recovery plan.

