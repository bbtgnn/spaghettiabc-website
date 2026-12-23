/**
 * Worker env slice for Modulo contatti delivery.
 * Secret: CONTACT_SENDING_IDENTITY (`cf workers secrets update`).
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
