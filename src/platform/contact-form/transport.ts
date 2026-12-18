import { contactWorkerEnv, type ContactWorkerEnv } from "./env.ts";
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

export type ContactMailWorkerEnv = ContactWorkerEnv;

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
		? `Topic: ${topicLabel(fields.topic)}\n`
		: "";
	const experienceLine =
		fields.experienceTitle || fields.experienceSlug
			? `Experience: ${fields.experienceTitle ?? fields.experienceSlug}${
					fields.experienceSlug && fields.experienceTitle
						? ` (${fields.experienceSlug})`
						: ""
				}\n`
			: "";
	const meta = `${topicLine}${experienceLine}`;
	return {
		to,
		replyTo: fields.email,
		subject: `[Spaghetti ABC] Contact — ${topicLabel(fields.topic)}`,
		text: `${meta ? `${meta}\n` : ""}Name: ${fields.name}\nEmail: ${fields.email}\n\n${fields.message}`,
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
	readonly #env: ContactWorkerEnv;

	constructor(env: ContactWorkerEnv) {
		this.#env = env;
	}

	async send(payload: ContactMailPayload): Promise<ContactMailSendResult> {
		const binding = this.#env.EMAIL;
		const sendingIdentity = this.#env.CONTACT_SENDING_IDENTITY?.trim();
		if (!binding?.send || !sendingIdentity) {
			return { ok: false, reason: "not_configured" };
		}
		try {
			await binding.send({
				to: payload.to,
				from: sendingIdentity,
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

export function createContactMailTransport(locals: unknown): ContactMailTransport {
	const env = contactWorkerEnv(locals);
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
