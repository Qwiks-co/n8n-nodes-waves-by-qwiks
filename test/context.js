// A small stand-in for the part of n8n the nodes use. It sends real HTTP requests.
const at = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);

async function http(credentials, o) {
	const url = new URL(o.url);
	for (const [k, v] of Object.entries(o.qs ?? {})) url.searchParams.set(k, v);
	const answer = await fetch(url, {
		method: o.method,
		headers: {
			...o.headers,
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiKey}`,
		},
		body: o.body ? JSON.stringify(o.body) : undefined,
	});
	const text = await answer.text();
	const data = text ? JSON.parse(text) : {};
	if (!answer.ok) {
		throw Object.assign(new Error(`Request failed with status code ${answer.status}`), {
			isAxiosError: true,
			response: { status: answer.status, data, headers: {} },
		});
	}
	return data;
}

const node = {
	id: 'node-1',
	name: 'Waves',
	type: 'waves',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

function context(credentials, items, options = {}) {
	const store = options.store ?? {};
	const param = (name, i, fallback) => at(items[i], name) ?? fallback;
	return {
		getNode: () => node,
		getCredentials: async () => credentials,
		getTimezone: () => options.timezone ?? 'Asia/Dubai',
		getExecutionId: () => options.executionId ?? '7',
		getWorkflowDataProxy: () => ({ $runIndex: options.runIndex ?? 0 }),
		getInputData: () => items.map((json) => ({ json })),
		getNodeParameter: options.trigger ? (name, fallback) => param(name, 0, fallback) : param,
		getWorkflowStaticData: () => store,
		getNodeWebhookUrl: () => 'https://flows.example.com/webhook/1',
		continueOnFail: () => options.continueOnFail ?? false,
		logger: { warn() {} },
		helpers: {
			httpRequestWithAuthentication(_name, o) {
				return http(credentials, o);
			},
			returnJsonArray: (rows) => rows.map((json) => ({ json })),
		},
		...options.more,
	};
}

module.exports = { context };
