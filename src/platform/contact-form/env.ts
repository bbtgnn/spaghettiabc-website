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

/**
 * Worker bindings, or null on local Node. Builds always target Workers (ADR-0009),
 * so the build flag decides instead of a runtime probe: a failed lookup in
 * production must throw, never pass for local and reach the console mail sink.
 */
export async function loadContactWorkerEnv(): Promise<ContactWorkerEnv | null> {
	if (!import.meta.env?.PROD) return null;
	const { env } = await import("cloudflare:workers");
	return env as ContactWorkerEnv;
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
export async function contactTurnstileSiteKey(): Promise<string | null> {
	return trimEnv(await loadContactWorkerEnv(), "TURNSTILE_SITE_KEY");
}

/** Turnstile secret — when set, POST must pass siteverify. */
export function contactTurnstileSecret(
	env: ContactWorkerEnv | null,
): string | null {
	return trimEnv(env, "TURNSTILE_SECRET_KEY");
}
