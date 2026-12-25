import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { runOperation } from './operations';
import { wavesRequest } from './request';
import { contactProperties } from './resources/contact';
import { conversationProperties } from './resources/conversation';
import { bookingProperties, dealProperties } from './resources/crm';
import { messageProperties } from './resources/message';
import { notificationProperties } from './resources/notification';
import { paging } from './resources/shared';
import {
	agentProperties,
	taskProperties,
	templateProperties,
	ticketProperties,
} from './resources/work';

async function rows(this: ILoadOptionsFunctions, path: string): Promise<IDataObject[]> {
	return ((await wavesRequest.call(this, 'GET', path)).data as IDataObject[]) ?? [];
}

export class WavesByQwiks implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Waves by Qwiks',
		name: 'wavesByQwiks',
		icon: { light: 'file:../../icons/waves.svg', dark: 'file:../../icons/waves.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send messages and work with contacts, chats, deals and bookings in Waves',
		defaults: { name: 'Waves by Qwiks' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'wavesByQwiksApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Agent', value: 'agent' },
					{ name: 'Booking', value: 'booking' },
					{ name: 'Contact', value: 'contact' },
					{ name: 'Conversation', value: 'conversation' },
					{ name: 'Deal', value: 'deal' },
					{ name: 'Message', value: 'message' },
					{ name: 'Notification', value: 'notification' },
					{ name: 'Reminder', value: 'reminder' },
					{ name: 'Task', value: 'task' },
					{ name: 'Template', value: 'template' },
					{ name: 'Ticket', value: 'ticket' },
				],
				default: 'message',
			},
			...agentProperties,
			...bookingProperties,
			...contactProperties,
			...conversationProperties,
			...dealProperties,
			...messageProperties,
			...notificationProperties,
			...taskProperties,
			...templateProperties,
			...ticketProperties,
			...paging,
		],
	};

	methods = {
		loadOptions: {
			async getAgents(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return (await rows.call(this, '/agents')).map((a) => ({
					name: String(a.name || `Agent ${a.id}`),
					value: Number(a.id),
				}));
			},
			async getBookingPages(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return (await rows.call(this, '/bookings/pages')).map((p) => ({
					name: `${p.name} (${p.duration_minutes} min)`,
					value: Number(p.id),
				}));
			},
			async getChannels(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return (await rows.call(this, '/channels')).map((c) => ({
					name: `${c.name || `Channel ${c.id}`} (${String(c.type ?? '').replace(/_/g, ' ')})`,
					value: Number(c.id),
				}));
			},
			async getNotificationTypes(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return (await rows.call(this, '/notification-types'))
					.filter((n) => n.active !== false)
					.map((n) => ({
						name: String(n.name || n.key),
						value: String(n.key),
						description: ((n.values as IDataObject[]) ?? []).length
							? `Values: ${(n.values as IDataObject[]).map((v) => v.name).join(', ')}`
							: undefined,
					}));
			},
			async getStages(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return (await rows.call(this, '/deals/pipelines')).flatMap((p) =>
					((p.stages as IDataObject[]) ?? []).map((s) => ({
						name: `${p.name}: ${s.name}`,
						value: `${p.id}:${s.id}`,
					})),
				);
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const answer = await runOperation.call(this, i);
				for (const json of Array.isArray(answer) ? answer : [answer]) {
					returnData.push({ json, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
