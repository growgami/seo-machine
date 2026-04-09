import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Define the access control statements.
 * Use `as const` so TypeScript can infer the type correctly.
 */
export const statement = {
  ...defaultStatements,
} as const;

export const ac = createAccessControl(statement);

/**
 * Define the roles with their permissions.
 * - unverified: No permissions (awaiting verification)
 * - member: Standard verified user with basic permissions
 * - admin: Full admin permissions inherited from defaultStatements
 */

// Unverified users have no permissions
export const unverified = ac.newRole({
  user: [],
  session: [],
});

// Members have no admin permissions (standard users)
export const member = ac.newRole({
  user: [],
  session: [],
});

// Admins have full permissions from the default admin access control
export const admin = ac.newRole({
  ...adminAc.statements,
});
