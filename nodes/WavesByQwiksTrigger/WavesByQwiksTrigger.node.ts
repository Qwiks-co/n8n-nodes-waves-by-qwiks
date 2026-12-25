import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';
import { wavesRequest } from '../WavesByQwiks/request';

/** Waves signs "time.body" with the secret of the subscription. Five minutes of difference are allowed. */
export function signatureIsRight(
	secret: string,
	header: string,
	raw: Buffer,
	now = Date.now(),
): boolean {
	const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=', 2)));
	const at = Number(parts.t);
	if (!secret || !parts.v1 || !at || Math.abs(now / 1000 - at) > 300) return false;
	const expected = Buffer.from(
		createHmac('sha256', secret).update(`${at}.`).update(raw).digest('hex'),
	);
	const given = Buffer.from(String(parts.v1));
	return expected.length === given.length && timingSafeEqual(expected, given);
}

export class WavesByQwiksTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Waves by Qwiks Trigger',
		name: 'wavesByQwiksTrigger',
		icon: { light: 'file:../../icons/waves.svg', dark: 'file:../../icons/waves.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when something happens in Waves',
		defaults: { name: 'Waves by Qwiks Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'wavesByQwiksApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				responseData: 'ok',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['message.received'],
				description:
					'What starts the workflow. The API key needs the read permission of what it is about.',
				options: [
					{
						name: 'Agent Could Not Reply',
						value: 'agent.unavailable',
						description: 'The AI agent is paused, at its limit or has no working AI key',
					},
					{ name: 'Agent Handed Over', value: 'agent.handover' },
					{ name: 'Appointment Booked', value: 'appointment.booked' },
					{ name: 'Contact Created', value: 'contact.created' },
					{ name: 'Contact Opted Out', value: 'contact.opted_out' },
					{ name: 'Contact Updated', value: 'contact.updated' },
					{ name: 'Conversation Updated', value: 'conversation.updated' },
					{ name: 'Deal Updated', value: 'deal.updated' },
					{ name: 'Message Received', value: 'message.received' },
					{ name: 'Message Sent', value: 'message.sent' },
					{ name: 'Message Status', value: 'message.status' },
					{
						name: 'Notification Answered',
						value: 'notification.answered',
						description: 'A customer pressed a button of a notification',
					},
					{ name: 'Notification Failed', value: 'notification.failed' },
					{ name: 'Payment Paid', value: 'payment.paid' },
					{ name: 'Task Created', value: 'task.created' },
					{ name: 'Template Status Changed', value: 'template.status' },
					{ name: 'Ticket Opened', value: 'ticket.opened' },
					{ name: 'Ticket Resolved', value: 'ticket.resolved' },
				],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Only for Agent IDs',
						name: 'agentIds',
						type: 'string',
						default: '',
						placeholder: 'e.g. 12, 15',
						description: 'Events about other AI agents are left out. Empty means all agents.',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const store = this.getWorkflowStaticData('node');
				if (!store.webhookId) return false;
				const wanted = [...(this.getNodeParameter('events') as string[])].sort().join();
				try {
					const found = await wavesRequest.call(this, 'GET', `/webhooks/${store.webhookId}`);
					const has = [...((found.events as string[]) ?? [])].sort().join();
					if (found.is_active && store.secret && has === wanted) return true;
					await wavesRequest.call(this, 'DELETE', `/webhooks/${store.webhookId}`);
				} catch (error) {
					// gone at Waves: subscribe again. Anything else is a real problem that the user has to see.
					if (String((error as NodeApiError).httpCode) !== '404') {
						throw new NodeApiError(this.getNode(), error as JsonObject);
					}
				}
				delete store.webhookId;
				delete store.secret;
				return false;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const made = await wavesRequest.call(this, 'POST', '/webhooks', {
					url: this.getNodeWebhookUrl('default') as string,
					events: this.getNodeParameter('events') as string[],
				});
				const store = this.getWorkflowStaticData('node');
				store.webhookId = made.id;
				store.secret = made.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const store = this.getWorkflowStaticData('node');
				if (store.webhookId) {
					try {
						await wavesRequest.call(this, 'DELETE', `/webhooks/${store.webhookId}`);
					} catch (error) {
						// already gone at Waves, or the key no longer works: the workflow must still be able to stop
						this.logger.warn(`Waves did not remove the webhook: ${(error as Error).message}`);
					}
				}
				delete store.webhookId;
				delete store.secret;
				delete store.seen;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const store = this.getWorkflowStaticData('node');
		const raw = req.rawBody;
		if (
			!raw ||
			!signatureIsRight(
				String(store.secret ?? ''),
				String(req.headers['waves-signature'] ?? ''),
				raw,
			)
		) {
			this.getResponseObject().status(401).send('invalid signature');
			return { noWebhookResponse: true };
		}

		const body = this.getBodyData();
		const deliveryId = String(req.headers['waves-delivery'] ?? body.id ?? '');
		if (deliveryId) {
			// Waves tries again when it got no answer in time: one delivery starts the workflow once
			const seen = Array.isArray(store.seen) ? (store.seen as string[]) : [];
			if (seen.includes(deliveryId)) return { webhookResponse: 'duplicate' };
			store.seen = [...seen, deliveryId].slice(-200);
		}

		const data = (body.data ?? {}) as IDataObject;
		const only = String(this.getNodeParameter('options.agentIds', '') ?? '')
			.split(',')
			.map((x) => Number(x.trim()))
			.filter(Boolean);
		const agent = Number(
			data.agent_id ??
				(data.task as IDataObject | undefined)?.agent_id ??
				(data.agent as IDataObject | undefined)?.id ??
				0,
		);
		if (only.length && agent && !only.includes(agent)) return { webhookResponse: 'ignored' };

		return {
			workflowData: [
				this.helpers.returnJsonArray([
					{
						event: body.event,
						delivery_id: deliveryId || null,
						workspace_id: body.workspace_id,
						created_at: body.created_at,
						...data,
					} as IDataObject,
				]),
			],
		};
	}
}
