import { db } from "@/db";
import { user } from "@/db/schema/auth-schema";

import { getSimpleAuthUser } from "./simple-auth";

export async function ensureSimpleAuthUserExists() {
  const simpleUser = getSimpleAuthUser();

  await db
    .insert(user)
    .values({
      id: simpleUser.id,
      email: simpleUser.email,
      name: simpleUser.name,
      image: simpleUser.image,
      role: simpleUser.role,
      emailVerified: simpleUser.emailVerified,
      isVerified: true,
    })
    .onConflictDoUpdate({
      target: user.id,
      set: {
        email: simpleUser.email,
        name: simpleUser.name,
        image: simpleUser.image,
        role: simpleUser.role,
        emailVerified: simpleUser.emailVerified,
        isVerified: true,
        updatedAt: new Date(),
      },
    });
}
