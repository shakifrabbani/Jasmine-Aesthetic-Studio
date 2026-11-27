/**
 * Account roles (backend App\Enums\UserRole).
 * - super_admin: the owner — every branch, the website, the catalogue.
 * - branch_admin: manages one branch from this panel and issues its POS logins.
 * - clinic_staff: a skin clinic account — its tab only (API: ClinicAccess).
 * - pos_user: a POS login for a branch's desktop till — never this panel.
 */
export const ROLES = {
  CLINIC_STAFF: 'clinic_staff',
  SUPER_ADMIN: 'super_admin',
  BRANCH_ADMIN: 'branch_admin',
  POS_USER: 'pos_user',
}

/** Roles that may use this admin panel. */
export const ADMIN_PANEL_ROLES = [ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.CLINIC_STAFF]
