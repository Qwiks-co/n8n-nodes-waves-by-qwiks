import type { INodeProperties } from 'n8n-workflow';
import { show } from './shared';

const task = (...operation: string[]) => show(['task'], operation);
const ticket = (...operation: string[]) => show(['ticket'], operation);

export const agentProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['agent'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many agents',
				description: 'Get many AI agents',
			},
		],
		default: 'getAll',
	},
];

export const templateProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['template'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many templates',
				description: 'Get many approved WhatsApp templates',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Filters',
		name: 'templateFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['template'], ['getAll']),
		options: [
			{
				displayName: 'Category',
				name: 'category',
				type: 'options',
				options: [
					{ name: 'Authentication', value: 'AUTHENTICATION' },
					{ name: 'Marketing', value: 'MARKETING' },
					{ name: 'Utility', value: 'UTILITY' },
				],
				default: 'UTILITY',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				placeholder: 'e.g. ar',
			},
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
		],
	},
];

export const taskProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['task'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a task',
				description: 'Create a task for the team',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a task',
				description: 'Mark a task as done or change its notes',
			},
		],
		default: 'create',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: task('create'),
	},
	{
		displayName: 'Additional Fields',
		name: 'taskFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: task('create'),
		options: [
			{ displayName: 'Assign To (Member ID)', name: 'assign_to', type: 'string', default: '' },
			{ displayName: 'Contact ID', name: 'contact_id', type: 'string', default: '' },
			{ displayName: 'Conversation ID', name: 'conversation_id', type: 'string', default: '' },
			{
				displayName: 'Due In (Hours)',
				name: 'due_in_hours',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 720 },
				default: 24,
			},
			{
				displayName: 'Notes',
				name: 'notes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Priority',
				name: 'priority',
				type: 'options',
				options: [
					{ name: 'High', value: 'high' },
					{ name: 'Low', value: 'low' },
					{ name: 'Normal', value: 'normal' },
				],
				default: 'normal',
			},
		],
	},
	{
		displayName: 'Task ID',
		name: 'taskId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: task('update'),
	},
	{
		displayName: 'Update Fields',
		name: 'taskUpdate',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: task('update'),
		options: [
			{
				displayName: 'Notes',
				name: 'notes',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Done', value: 'done' },
					{ name: 'Open', value: 'open' },
				],
				default: 'done',
			},
		],
	},
];

export const ticketProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['ticket'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a ticket',
				description: 'Get a ticket by its number',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many tickets',
				description: 'Get many tickets, newest first',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Ticket Number',
		name: 'ticketNumber',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. T-2027-00042',
		displayOptions: ticket('get'),
	},
	{
		displayName: 'Limit',
		name: 'ticketLimit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		displayOptions: ticket('getAll'),
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'ticketFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: ticket('getAll'),
		options: [
			{ displayName: 'Contact ID', name: 'contact_id', type: 'string', default: '' },
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Open', value: 'open' },
					{ name: 'Pending', value: 'pending' },
					{ name: 'Resolved', value: 'resolved' },
				],
				default: 'open',
			},
		],
	},
];
