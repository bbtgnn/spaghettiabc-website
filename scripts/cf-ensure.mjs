#!/usr/bin/env node
/**
 * Thin entry for `npm run cf:ensure`. Implementation lives in `@spaghettiabc/cloudflare`.
 */
import { main } from "@spaghettiabc/cloudflare/cli";

main(process.argv.slice(2))
	.then((code) => {
		process.exitCode = code;
	})
	.catch((error) => {
		const message = error instanceof Error ? error.message : String(error);
		console.error(message);
		process.exitCode = 1;
	});
