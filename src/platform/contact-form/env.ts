/**
 * Worker env slice for Modulo contatti delivery and Turnstile.
 * Values are set with `cf workers secrets update` (DEPLOY.md).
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
	/** Public: printed in the page HTML. */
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
