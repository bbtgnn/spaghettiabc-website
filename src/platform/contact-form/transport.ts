import type { ContactFormFields, ContactTopic } from "./parse.ts";

export type ContactMailPayload = {
	to: string;
	replyTo: string;
	subject: string;
	text: string;
};

export type ContactMailSendResult =
	| { ok: true }
	| { ok: false; reason: "not_configured" | "send_failed" };

export interface ContactMailTransport {
	send(payload: ContactMailPayload): Promise<ContactMailSendResult>;
}

type SendEmailBinding = {
	send(message: {
		to: string;
		from: string;
		subject: string;
		text: string;
		replyTo?: string;
	}): Promise<{ messageId: string }>;
};

/**
 * Worker Env slice for contact delivery (Track D adds wrangler `send_email`).
 * Binding name is `SEND_EMAIL` (also accepts legacy `EMAIL` if present).
 */
export type ContactMailWorkerEnv = {
	SEND_EMAIL?: SendEmailBinding;
	EMAIL?: SendEmailBinding;
	/** Verified sender domain — set as a Worker secret/var when Email Sending is live. */
	CONTACT_FROM_EMAIL?: string;
};

function topicLabel(topic: ContactTopic | null): string {
	if (!topic) return "General";
	switch (topic) {
		case "press":
			return "Press";
		case "formazione":
			return "Formazione";
		case "partnership":
			return "Partnership";
		case "other":
			return "Other";
		default:
			return "General";
	}
}

export function buildContactMailPayload(
	fields: ContactFormFields,
	to: string,
): ContactMailPayload {
	const topicLine = fields.topic
		? `Topic: ${topicLabel(fields.topic)}\n\n`
		: "";
	return {
		to,
		replyTo: fields.email,
		subject: `[Spaghetti ABC] Contact — ${topicLabel(fields.topic)}`,
		text: `${topicLine}Name: ${fields.name}\nEmail: ${fields.email}\n\n${fields.message}`,
	};
}

/** Local / Node dev: succeed without logging or persisting PII. */
class LocalContactMailSink implements ContactMailTransport {
	static deliveries = 0;

	async send(_payload: ContactMailPayload): Promise<ContactMailSendResult> {
		LocalContactMailSink.deliveries += 1;
		return { ok: true };
	}
}

class WorkersContactMailTransport implements ContactMailTransport {
	readonly #env: ContactMailWorkerEnv;

	constructor(env: ContactMailWorkerEnv) {
		this.#env = env;
	}

	async send(payload: ContactMailPayload): Promise<ContactMailSendResult> {
		const binding = this.#env.SEND_EMAIL ?? this.#env.EMAIL;
		const from = this.#env.CONTACT_FROM_EMAIL?.trim();
		if (!binding?.send || !from) {
			return { ok: false, reason: "not_configured" };
		}
		try {
			await binding.send({
				to: payload.to,
				from,
				subject: payload.subject,
				text: payload.text,
				replyTo: payload.replyTo,
			});
			return { ok: true };
		} catch {
			return { ok: false, reason: "send_failed" };
		}
	}
}

function workerRuntimeEnv(
	locals: unknown,
): ContactMailWorkerEnv | null {
	const runtime = (locals as { runtime?: { env?: ContactMailWorkerEnv } })
		?.runtime;
	const env = runtime?.env;
	if (!env || typeof env !== "object") return null;
	return env;
}

export function createContactMailTransport(locals: unknown): ContactMailTransport {
	const env = workerRuntimeEnv(locals);
	if (env) {
		return new WorkersContactMailTransport(env);
	}
	return new LocalContactMailSink();
}

/** Test-only counters. */
export function resetLocalContactMailSinkForTests(): void {
	LocalContactMailSink.deliveries = 0;
}

export function localContactMailDeliveryCount(): number {
	return LocalContactMailSink.deliveries;
}