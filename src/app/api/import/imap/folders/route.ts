import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/cookies";
import { getDb } from "@/db";
import { getMailboxAccessLevel } from "@/lib/mailboxes/access";
import { assertSafeImapHost } from "@/lib/import/imap-host";
import { getEnv } from "@/lib/cloudflare";
import { RequestBodyTooLargeError } from "@/lib/http/errors";
import { readJsonBody } from "@/lib/http/request";
import { listImapFolders } from "@/lib/import/imap";
import type { ImapFolderListRequest } from "./types";
import { parseImapFolderListRequest } from "./utils";

export async function POST(request: Request) {
	const env = getEnv();
	const user = await requireUser(env, request);
	let input: ReturnType<typeof parseImapFolderListRequest>;
	let mailboxId: string;
	try {
		const body = await readJsonBody<ImapFolderListRequest>(request, 16 * 1024);
		if (!body.mailboxId) throw new Error("A mailbox is required");
		mailboxId = body.mailboxId;
		input = parseImapFolderListRequest(body);
		assertSafeImapHost(input.host);
	} catch (error) {
		const status = error instanceof RequestBodyTooLargeError ? 413 : 400;
		return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid IMAP folder request" }, { status });
	}
	const access = await getMailboxAccessLevel(getDb(env), user, mailboxId);
	if (!access?.canManage) return NextResponse.json({ error: "Mailbox not found" }, { status: 404 });

	try {
		const folders = await listImapFolders(input);
		return NextResponse.json({ folders });
	} catch (error) {
		return NextResponse.json(
			{ error: error instanceof Error ? error.message : "Unable to list IMAP folders" },
			{ status: 502 },
		);
	}
}
