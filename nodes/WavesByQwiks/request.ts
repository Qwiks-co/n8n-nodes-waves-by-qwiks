import { createHash } from 'crypto';
import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

/** The sentence Waves gives with a refusal, for example "This time is not free." */
function reason(error: unknown): { message?: string; code?: string } {
	const e = error as {
		response?: { data?: unknown; body?: unknown };
		context?: { data?: unknown };
		cause?: { response?: { data?: unknown } };
	};
	const body = e.response?.data ?? e.response?.body ?? e.context?.data ?? e.cause?.response?.data;
	if (!body || typeof body !== 'object') return {};
	const b = body as {
		message?: string;
		error?: { code?: string; message?: string; fields?: Record<string, string[]> };
		errors?: Record<string, string[]>;
	};
	const fields = b.error?.fields ?? b.errors;
	const first = fields ? Object.values(fields).flat().join(' ') : undefined;
	return { message: b.error?.message ?? b.message ?? first, code: b.error?.code };
}

export async function wavesRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
	options: { idempotencyKey?: string; itemIndex?: number } = {},
): Promise<IDataObject> {
	const credentials = await this.getCredentials('wavesByQwiksApi');
	const base = String(credentials.siteUrl ?? '')
		.trim()
		.replace(/\/+$/, '');
	const headers: IDataObject = { Accept: 'application/json' };
	if (options.idempotencyKey) {
		// the same run, item and content is accepted by Waves only once
		const content = createHash('sha256')
			.update(`${method} ${path} ${JSON.stringify(body ?? {})}`)
			.digest('hex')
			.slice(0, 16);
		headers['Idempotency-Key'] = `${options.idempotencyKey}-${content}`;
	}
	const request: IHttpRequestOptions = {
		method,
		url: `${base}/api/v1${path}`,
		headers,
		json: true,
	};
	if (body && Object.keys(body).length) request.body = body;
	if (qs && Object.keys(qs).length) request.qs = qs;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'wavesByQwiksApi',
			request,
		)) as IDataObject;
	} catch (error) {
		const why = reason(error);
		const failure = new NodeApiError(this.getNode(), error as JsonObject, {
			itemIndex: options.itemIndex,
		});
		// n8n may already have made this error with its own general text: the words of Waves say more
		if (why.message) {
			failure.message = why.message;
			failure.description = why.code ? `Waves answered with the code "${why.code}"` : null;
		}
		if (options.itemIndex !== undefined) failure.context.itemIndex = options.itemIndex;
		throw failure;
	}
}

/** All pages of a list, or the first `limit` rows. */
export async function wavesList(
	this: IExecuteFunctions,
	path: string,
	qs: IDataObject,
	limit: number | undefined,
	itemIndex: number,
): Promise<IDataObject[]> {
	const rows: IDataObject[] = [];
	const perPage = limit ? Math.min(100, limit) : 100;
	for (let page = 1; ; page++) {
		const r = await wavesRequest.call(
			this,
			'GET',
			path,
			undefined,
			{ ...qs, per_page: perPage, page },
			{ itemIndex },
		);
		const data = (r.data as IDataObject[]) ?? [];
		rows.push(...data);
		const last = Number((r.meta as IDataObject | undefined)?.last_page ?? 1);
		if (!data.length || page >= last || (limit && rows.length >= limit)) break;
	}
	return limit ? rows.slice(0, limit) : rows;
}

/** Leaves out what was not filled in. */
export function clean(values: IDataObject): IDataObject {
	return Object.fromEntries(
		Object.entries(values).filter(
			([, v]) => v !== '' && v !== undefined && v !== null && !Number.isNaN(v),
		),
	);
}

/** "vip, new" or ["vip", "new"] */
export function list(value: unknown): string[] {
	const parts = Array.isArray(value) ? value.map(String) : String(value ?? '').split(',');
	return parts.map((x) => x.trim()).filter(Boolean);
}

/** A time with its zone. A time without one is read in the time zone of the workflow. */
export function withZone(value: unknown, timeZone: string): string {
	if (value instanceof Date) return value.toISOString();
	const text = String(value ?? '').trim();
	if (!text || /(Z|[+-]\d{2}:?\d{2})$/i.test(text.replace(/^\d{4}-\d{2}-\d{2}/, ''))) return text;
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(text);
	if (!m) return text;
	const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
	const offsetAt = (at: number) => {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
			hour: 'numeric',
			minute: 'numeric',
			second: 'numeric',
		}).formatToParts(new Date(at));
		const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
		return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - at;
	};
	// twice, because the clock may change between the two moments
	const offset = offsetAt(wall - offsetAt(wall));
	const minutes = Math.round(Math.abs(offset) / 60000);
	const two = (n: number) => String(n).padStart(2, '0');
	const zone = `${offset < 0 ? '-' : '+'}${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
	return `${new Date(wall).toISOString().slice(0, 19)}${zone}`;
}

/** The calendar day (2027-01-31) of a moment, as people in the time zone of the workflow see it. */
export function dayIn(value: unknown, timeZone: string): string {
	const text = withZone(value, timeZone);
	if (!/T.*(Z|[+-]\d{2}:?\d{2})$/i.test(text) || Number.isNaN(Date.parse(text)))
		return text.slice(0, 10);
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).format(new Date(text));
}
