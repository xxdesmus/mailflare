import assert from "node:assert/strict";
import test, { after } from "node:test";
import { loadFixture } from "./helpers/fixtures.mjs";

const fixture = await loadFixture({
	name: "plugin-state",
	entryPoint: "src/lib/plugins/state.ts",
	mocks: {
		"@/db": "export const getDb = () => ({ select: () => ({ from: () => Promise.reject(new Error('database unavailable')) }) });",
		"@/db/schema": "export const pluginStates = {};",
		"@/plugins/generated": "export const plugins = [];",
		"./catalog": "export const catalog = { available: [] };",
		"./alias": "export const resolveAlias = (id) => id;",
		"./list-utils": "export const renameMap = () => ({});",
		"@/lib/database-errors": "export const isMissingTableError = () => false;",
	},
});
const { getPluginStates } = await fixture.import();
after(() => fixture.dispose());

test("a plugin-state read failure does not silently re-enable disabled plugins", async () => {
	await assert.rejects(() => getPluginStates({ DB: {} }), /database unavailable/);
});
