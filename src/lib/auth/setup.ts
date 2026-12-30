import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { dialectOf } from "@/db/introspect";
import { users } from "@/db/schema";
import { isMissingUsersTableError } from "@/lib/auth/setup-utils";

export async function hasAdminAccount(env: CloudflareEnv): Promise<boolean> {
	if (!env.DB) return false;

	try {
		const db = getDb(env);
		const [admin] = await db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.role, "admin"))
			.limit(1);

		return !!admin;
	} catch (error) {
		if (isMissingUsersTableError(error)) return false;
		throw error;
	}
}

/**
 * Inserts the first-run administrator only while no administrator exists, in one
 * statement. Two concurrent registrations race at the database, so only one wins.
 */
export async function claimFirstRunAdmin(env: CloudflareEnv, input: {
	id: string;
	email: string;
	resetEmail: string | null;
	passwordHash: string;
	name: string;
}): Promise<boolean> {
	const db = getDb(env);
	const dialect = dialectOf(env.DB);
	await db.run(sql`
		INSERT INTO users (id, email, reset_email, password_hash, name, role, is_primary_admin, remote_content_mode, created_at)
		SELECT ${input.id}, ${input.email}, ${input.resetEmail}, ${input.passwordHash}, ${input.name}, ${"admin"}, ${dialect === "postgres" ? true : 1}, ${"ask"}, ${Math.floor(Date.now() / 1000)}
		${dialect === "mysql" ? sql`FROM DUAL` : sql``}
		WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = ${"admin"})
	`);
	const [created] = await db.select({ id: users.id }).from(users).where(eq(users.id, input.id)).limit(1);
	return !!created;
}
