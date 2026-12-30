export type ImapFolderListRequest = {
	mailboxId?: string;
	host?: string;
	port?: number;
	secure?: boolean;
	username?: string;
	password?: string;
};
