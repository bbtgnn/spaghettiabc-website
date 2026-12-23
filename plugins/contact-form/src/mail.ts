import type { EmailMessage } from "emdash";
import type { ContactTopic } from "./form.ts";
import type { ContactFormFields } from "./parse.ts";

export type EnquiryExperience = { slug: string; title: string };

const TOPIC_LABELS: Record<ContactTopic, string> = {
	tailored: "Tailored experience",
	press: "Press",
	formazione: "Formazione",
	partnership: "Partnership",
	other: "Other",
};

/**
 * EmDash and mail providers log subjects, so the subject carries only the topic or
 * the experience title, never anything the visitor typed.
 */
export function buildContactMail(
	fields: ContactFormFields,
	to: string,
	experience: EnquiryExperience | null,
): EmailMessage {
	const topic = fields.topic && TOPIC_LABELS[fields.topic];
	const topicLine = topic ? `Topic: ${topic}\n` : "";
	const experienceLine = experience
		? `Experience: ${experience.title} (${experience.slug})\n`
		: "";
	const meta = `${topicLine}${experienceLine}`;
	return {
		to,
		replyTo: fields.email,
		subject: `[Spaghetti ABC] Contact — ${experience?.title ?? topic ?? "General"}`,
		text: `${meta ? `${meta}\n` : ""}Name: ${fields.name}\nEmail: ${fields.email}\n\n${fields.message}`,
	};
}

/**
 * EmDash stops waiting for the provider after 5 seconds without cancelling the send.
 * It exports no error type for that, only this message (pinned by a test).
 */
export function isDeliveryTimeout(error: unknown): boolean {
	return error instanceof Error && /^Hook timeout after \d+ms$/.test(error.message);
}

/** Loggable cause of a failed send: the error message can quote addresses, so never use it. */
export function sendErrorCode(error: unknown): string {
	const code = (error as { code?: unknown } | null)?.code;
	if (typeof code === "string" && /^E_[A-Z_]+$/.test(code)) return code;
	return error instanceof TypeError ? "TypeError" : "unknown";
}
