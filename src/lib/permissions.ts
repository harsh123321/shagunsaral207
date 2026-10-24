/**
 * Shagun Saral 207 — Permission Constants
 * Granular permissions for committee operations
 */

export const PERMISSIONS = {
  // Flat management
  FLAT_VIEW: "flat:view",
  FLAT_EDIT: "flat:edit",
  FLAT_CREATE: "flat:create",

  // Resident management
  RESIDENT_VIEW: "resident:view",
  RESIDENT_EDIT: "resident:edit",
  RESIDENT_CREATE: "resident:create",
  RESIDENT_DEACTIVATE: "resident:deactivate",

  // Maintenance & Billing
  MAINTENANCE_VIEW: "maintenance:view",
  MAINTENANCE_GENERATE_BILLS: "maintenance:generate_bills",
  MAINTENANCE_EDIT_RATES: "maintenance:edit_rates",
  MAINTENANCE_RECORD_PAYMENT: "maintenance:record_payment",
  MAINTENANCE_ADJUST: "maintenance:adjust",

  // Financial
  FINANCE_VIEW: "finance:view",
  FINANCE_INCOME_CREATE: "finance:income_create",
  FINANCE_EXPENSE_CREATE: "finance:expense_create",
  FINANCE_EXPENSE_APPROVE: "finance:expense_approve",
  FINANCE_REPORTS: "finance:reports",
  FINANCE_EXPORT: "finance:export",
  FINANCE_ADJUST: "finance:adjust",

  // Festival
  FESTIVAL_VIEW: "festival:view",
  FESTIVAL_CREATE: "festival:create",
  FESTIVAL_EDIT: "festival:edit",
  FESTIVAL_RECORD_CONTRIBUTION: "festival:record_contribution",
  FESTIVAL_RECORD_EXPENSE: "festival:record_expense",

  // Donation
  DONATION_VIEW: "donation:view",
  DONATION_RECORD: "donation:record",

  // Announcements
  ANNOUNCEMENT_VIEW: "announcement:view",
  ANNOUNCEMENT_CREATE: "announcement:create",
  ANNOUNCEMENT_EDIT: "announcement:edit",
  ANNOUNCEMENT_PUBLISH: "announcement:publish",

  // Rules
  RULES_VIEW: "rules:view",
  RULES_CREATE: "rules:create",
  RULES_APPROVE: "rules:approve",

  // Documents
  DOCUMENT_VIEW: "document:view",
  DOCUMENT_UPLOAD: "document:upload",
  DOCUMENT_DELETE: "document:delete",

  // Complaints
  COMPLAINT_VIEW_ALL: "complaint:view_all",
  COMPLAINT_MANAGE: "complaint:manage",
  COMPLAINT_ASSIGN: "complaint:assign",

  // Events & Meetings
  EVENT_VIEW: "event:view",
  EVENT_CREATE: "event:create",
  EVENT_MANAGE: "event:manage",

  // Users & Admin
  USER_VIEW: "user:view",
  USER_CREATE: "user:create",
  USER_EDIT: "user:edit",
  USER_MANAGE_ROLES: "user:manage_roles",

  // Audit
  AUDIT_VIEW: "audit:view",

  // Settings
  SETTINGS_VIEW: "settings:view",
  SETTINGS_EDIT: "settings:edit",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Default permission sets for roles
 */
export const ROLE_PERMISSIONS = {
  SUPER_ADMIN: Object.values(PERMISSIONS),
  COMMITTEE_MEMBER: [
    PERMISSIONS.FLAT_VIEW,
    PERMISSIONS.FLAT_EDIT,
    PERMISSIONS.RESIDENT_VIEW,
    PERMISSIONS.MAINTENANCE_VIEW,
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FESTIVAL_VIEW,
    PERMISSIONS.DONATION_VIEW,
    PERMISSIONS.ANNOUNCEMENT_VIEW,
    PERMISSIONS.RULES_VIEW,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.COMPLAINT_VIEW_ALL,
    PERMISSIONS.EVENT_VIEW,
  ],
  RESIDENT: [
    PERMISSIONS.FLAT_VIEW,
    PERMISSIONS.MAINTENANCE_VIEW,
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FESTIVAL_VIEW,
    PERMISSIONS.DONATION_VIEW,
    PERMISSIONS.ANNOUNCEMENT_VIEW,
    PERMISSIONS.RULES_VIEW,
    PERMISSIONS.DOCUMENT_VIEW,
    PERMISSIONS.EVENT_VIEW,
  ],
  AUDITOR: [
    PERMISSIONS.FLAT_VIEW,
    PERMISSIONS.MAINTENANCE_VIEW,
    PERMISSIONS.FINANCE_VIEW,
    PERMISSIONS.FINANCE_REPORTS,
    PERMISSIONS.FESTIVAL_VIEW,
    PERMISSIONS.DONATION_VIEW,
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.DOCUMENT_VIEW,
  ],
} as const;
