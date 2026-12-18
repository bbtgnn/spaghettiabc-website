/**
 * Worker / local env slice for Modulo contatti delivery and Turnstile.
 * Secrets: CONTACT_SENDING_IDENTITY, TURNSTILE_SECRET_KEY (`cf workers secrets update`).
 * Public: TURNSTILE_SITE_KEY (Worker var or .env.local).
 */

type SendEmailBinding = {
	send(message: {
		to: string;
		from: string;
		subject: string;
		text: string;
		replyTo?: string;
	}): Promise<{ messageId: string }>;
};

export type ContactWorkerEnv = {
	/** Shared with EmDash `cloudflareEmail` (system mail). */
	EMAIL?: SendEmailBinding;
	CONTACT_SENDING_IDENTITY?: string;
	TURNSTILE_SITE_KEY?: string;
	TURNSTILE_SECRET_KEY?: string;
	SESSION?: {
		get(key: string): Promise<string | null>;
		put(
			key: string,
			value: string,
			options?: { expirationTtl?: number },
		): Promise<void>;
	};
};

export function contactWorkerEnv(locals: unknown): ContactWorkerEnv | null {
	const runtime = (locals as { runtime?: { env?: ContactWorkerEnv } })?.runtime;
	const env = runtime?.env;
	if (!env || typeof env !== "object") return null;
	return env;
}

function trimEnv(
	worker: ContactWorkerEnv | null,
	key: keyof ContactWorkerEnv,
): string | null {
	const fromWorker = worker?.[key];
	if (typeof fromWorker === "string" && fromWorker.trim()) {
		return fromWorker.trim();
	}
	if (typeof process !== "undefined" && process.env) {
		const fromProcess = process.env[key]?.trim();
		if (fromProcess) return fromProcess;
	}
	return null;
}

/** Public Turnstile site key (safe to expose in HTML). */
export function contactTurnstileSiteKey(locals: unknown): string | null {
	return trimEnv(contactWorkerEnv(locals), "TURNSTILE_SITE_KEY");
}

/** Turnstile secret — when set, POST must pass siteverify. */
export function contactTurnstileSecret(locals: unknown): string | null {
	return trimEnv(contactWorkerEnv(locals), "TURNSTILE_SECRET_KEY");
}
