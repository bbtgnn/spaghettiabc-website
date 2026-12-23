export type CfEnv = "staging" | "production";

export type ResourceNames = {
	worker: string;
	d1: string;
	r2: string;
	kv: string;
};

export type EnvResourceIds = {
	d1?: string;
	kv?: string;
	/** R2 identity is the bucket name. */
	r2?: string;
};

export type BindingName =
	| "DB"
	| "MEDIA"
	| "SESSION"
	| "IMAGES"
	| "EMDASH_ROOMS";

export type Jurisdiction = "eu";
