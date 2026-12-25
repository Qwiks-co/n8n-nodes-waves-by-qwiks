const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHmac } = require('node:crypto');
const { context } = require('./context');
const { WavesByQwiks } = require('../dist/nodes/WavesByQwiks/WavesByQwiks.node.js');
const {
	WavesByQwiksTrigger,
} = require('../dist/nodes/WavesByQwiksTrigger/WavesByQwiksTrigger.node.js');
const { withZone, dayIn } = require('../dist/nodes/WavesByQwiks/request.js');

let server;
let credentials;
let calls = [];
let answer = () => [200, { data: { id: 1 } }];

before(async () => {
	server = http.createServer((req, res) => {
		let body = '';
		req.on('data', (c) => (body += c));
		req.on('end', () => {
			const url = new URL(req.url, 'http://x');
			const call = {
				is: `${req.method} ${url.pathname.replace('/api/v1', '')}`,
				qs: Object.fromEntries(url.searchParams),
				body: body ? JSON.parse(body) : undefined,
				key: req.headers['idempotency-key'],
			};
			calls.push(call);
			const [status, data] = answer(call);
			res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
		});
	});
	await new Promise((r) => server.listen(0, '127.0.0.1', r));
	credentials = { siteUrl: `http://127.0.0.1:${server.address().port}/`, apiKey: 'k' };
});
after(() => server.close());
beforeEach(() => {
	calls = [];
	answer = () => [200, { data: { id: 1 } }];
});

const run = async (items, options) =>
	(await new WavesByQwiks().execute.call(context(credentials, [items].flat(), options)))[0];

test('a message goes to a phone number', async () => {
	const rows = await run({
		resource: 'message',
		operation: 'send',
		channelId: 3,
		sendTo: 'address',
		address: '+971501234567',
		text: 'Hello',
	});
	assert.deepEqual(rows, [{ json: { id: 1 }, pairedItem: { item: 0 } }]);
	assert.equal(calls[0].is, 'POST /messages');
	assert.deepEqual(calls[0].body, {
		channel_connection_id: '3',
		to: '+971501234567',
		text: 'Hello',
	});
});

test('an empty message is refused before it is sent', async () => {
	await assert.rejects(
		run({ resource: 'message', operation: 'send', channelId: 3, sendTo: 'contact', contactId: 4 }),
		/Add a text/,
	);
	assert.equal(calls.length, 0);
});

test('every item, run and execution has its own key, and the same call keeps its key', async () => {
	const item = { resource: 'task', operation: 'create', title: 'Call back' };
	await run([item, item]);
	await run(item, { runIndex: 1 });
	await run(item, { executionId: '8' });
	await run(item);
	const keys = calls.map((c) => c.key);
	assert.equal(new Set(keys.slice(0, 4)).size, 4);
	assert.equal(keys[4], keys[0]);
	assert.ok(keys.every((k) => k.length <= 120));
});

test('Return All reads every page and Limit stops', async () => {
	answer = (c) => [
		200,
		{
			data: Array.from({ length: Number(c.qs.per_page) }, (_, n) => ({ id: n })),
			meta: { last_page: 3 },
		},
	];
	assert.equal(
		(await run({ resource: 'contact', operation: 'getAll', returnAll: true })).length,
		300,
	);
	assert.equal(calls.length, 3);
	calls = [];
	assert.equal((await run({ resource: 'contact', operation: 'getAll', limit: 5 })).length, 5);
	assert.equal(calls.length, 1);
});

test('the words of Waves are shown when it refuses', async () => {
	answer = () => [409, { error: { code: 'time_taken', message: 'This time is not free.' } }];
	const item = {
		resource: 'booking',
		operation: 'create',
		bookFor: 'contact',
		contactId: 4,
		startTime: '2027-01-31T10:00:00',
	};
	await assert.rejects(
		run(item),
		(e) => e.message === 'This time is not free.' && /time_taken/.test(e.description),
	);
	const rows = await run([item, item], { continueOnFail: true });
	assert.deepEqual(
		rows.map((r) => [r.json.error, r.pairedItem.item]),
		[
			['This time is not free.', 0],
			['This time is not free.', 1],
		],
	);
});

test('a stage of the list also gives its pipeline', async () => {
	await run({
		resource: 'deal',
		operation: 'create',
		title: 'Fit-out',
		dealFields: { stage_id: '2:9', expected_close_date: '2027-01-31T00:00:00' },
	});
	assert.deepEqual(calls[0].body, {
		title: 'Fit-out',
		stage_id: '9',
		pipeline_id: '2',
		expected_close_date: '2027-01-31',
	});
	await run({ resource: 'deal', operation: 'update', dealId: 5, dealFields: { stage_id: 9 } });
	assert.deepEqual([calls[1].is, calls[1].body], ['PATCH /deals/5', { stage_id: 9 }]);
});

test('reminders carry values, zone and times', async () => {
	await run({
		resource: 'reminder',
		operation: 'set',
		notification: 'trip_reminder',
		reference: 'BK-1',
		date: '2027-01-31T10:00:00',
		recipientType: 'to',
		recipient: '+971501234567',
		values: { value: [{ name: 'trip', value: 'Al Ain' }] },
		reminderFields: { remind: '3d, 3h' },
	});
	assert.deepEqual(calls[0].body, {
		notification: 'trip_reminder',
		reference: 'BK-1',
		date: '2027-01-31T10:00:00+04:00',
		to: '+971501234567',
		remind: ['3d', '3h'],
		values: { trip: 'Al Ain' },
	});
});

test('times without a zone are read in the zone of the workflow', () => {
	assert.equal(withZone('2027-01-31T10:00:00', 'Asia/Kolkata'), '2027-01-31T10:00:00+05:30');
	assert.equal(withZone('2027-07-01 10:00', 'Europe/London'), '2027-07-01T10:00:00+01:00');
	assert.equal(withZone('2027-01-31T10:00:00Z', 'Asia/Dubai'), '2027-01-31T10:00:00Z');
	assert.equal(withZone('2027-01-31T10:00:00.000+04:00', 'UTC'), '2027-01-31T10:00:00.000+04:00');
	assert.equal(dayIn('2027-01-30T22:00:00Z', 'Asia/Dubai'), '2027-01-31');
	assert.equal(dayIn('2027-01-31', 'America/New_York'), '2027-01-31');
});

test('nothing to change is said plainly', async () => {
	await assert.rejects(
		run({ resource: 'task', operation: 'update', taskId: 3 }),
		/at least one field/,
	);
});

test('IDs cannot leave their address', async () => {
	await run({ resource: 'contact', operation: 'get', contactId: '../deals/1' });
	assert.equal(calls[0].is, 'GET /contacts/..%2Fdeals%2F1');
});

const trigger = new WavesByQwiksTrigger();
const hooks = trigger.webhookMethods.default;

test('the trigger subscribes, keeps its secret and removes itself', async () => {
	const store = {};
	const ctx = context(credentials, [{ events: ['deal.updated'] }], { trigger: true, store });
	answer = () => [201, { id: 12, secret: 's' }];
	assert.equal(await hooks.checkExists.call(ctx), false);
	await hooks.create.call(ctx);
	assert.deepEqual(store, { webhookId: 12, secret: 's' });
	assert.deepEqual(calls[0].body, {
		url: 'https://flows.example.com/webhook/1',
		events: ['deal.updated'],
	});
	answer = () => [200, { id: 12, is_active: true, events: ['deal.updated'] }];
	assert.equal(await hooks.checkExists.call(ctx), true);
	answer = () => [500, {}];
	await assert.rejects(hooks.checkExists.call(ctx));
	assert.equal(store.webhookId, 12);
	answer = () => [404, { error: { code: 'not_found', message: 'Not found' } }];
	assert.equal(await hooks.checkExists.call(ctx), false);
	assert.deepEqual(store, {});
	Object.assign(store, { webhookId: 12, secret: 's' });
	assert.equal(await hooks.delete.call(ctx), true);
	assert.deepEqual(store, {});
});

function delivery(
	body,
	{ secret = 's', id = 'd1', age = 0, store = { secret: 's' }, options = {}, header } = {},
) {
	const raw = Buffer.from(JSON.stringify(body));
	const t = Math.floor(Date.now() / 1000) - age;
	const v1 = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
	const sent = {};
	const ctx = context(credentials, [{ options }], {
		trigger: true,
		store,
		more: {
			getRequestObject: () => ({
				rawBody: raw,
				headers: { 'waves-signature': header ?? `t=${t},v1=${v1}`, 'waves-delivery': id },
			}),
			getResponseObject: () => ({
				status(s) {
					sent.status = s;
					return this;
				},
				send(b) {
					sent.body = b;
				},
			}),
			getBodyData: () => body,
		},
	});
	return trigger.webhook.call(ctx).then((r) => ({ ...r, sent }));
}
const event = {
	id: 'e1',
	event: 'message.received',
	workspace_id: 1,
	created_at: 'now',
	data: { conversation_id: 3, agent_id: 12 },
};

test('a signed delivery starts the workflow once', async () => {
	const store = { secret: 's' };
	const first = await delivery(event, { store });
	assert.deepEqual(first.workflowData[0][0].json, {
		event: 'message.received',
		delivery_id: 'd1',
		workspace_id: 1,
		created_at: 'now',
		conversation_id: 3,
		agent_id: 12,
	});
	assert.equal((await delivery(event, { store })).workflowData, undefined);
	assert.ok((await delivery(event, { store, id: 'd2' })).workflowData);
});

test('wrong, old and missing signatures are refused', async () => {
	for (const o of [
		{ secret: 'other' },
		{ age: 400 },
		{ header: '' },
		{ header: 't=1,v1=' },
		{ store: {} },
	]) {
		const r = await delivery(event, o);
		assert.equal(r.sent.status, 401);
		assert.equal(r.workflowData, undefined);
	}
});

test('events of other agents are left out', async () => {
	assert.equal((await delivery(event, { options: { agentIds: '4, 5' } })).workflowData, undefined);
	assert.ok((await delivery(event, { options: { agentIds: '4, 12' } })).workflowData);
});
