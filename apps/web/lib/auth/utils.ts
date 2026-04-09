import type { User } from "./types";
export const VerifiedRoles = ["admin", "member"];

export function isVerifiedUser(user: User | null) {
  return user && VerifiedRoles.includes(user.role);
}
