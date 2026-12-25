import type { INodeProperties } from 'n8n-workflow';
import { show } from './shared';

const at = (...operation: string[]) => show(['conversation'], operation);

export const conversationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['conversation'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many conversations',
				description: 'Get many conversations',
			},
			{
				name: 'Get Messages',
				value: 'getMessages',
				action: 'Get the messages of a conversation',
				description: 'Get the messages of a conversation, oldest first',
			},
			{
				name: 'Hand Over',
				value: 'handover',
				action: 'Hand over a conversation',
				description: 'Pass the conversation to the team or to another AI agent',
			},
			{
				name: 'Reply as Agent',
				value: 'reply',
				action: 'Reply as an AI agent',
				description: 'Send a reply in the conversation as an AI agent',
			},
			{
				name: 'Resolve',
				value: 'resolve',
				action: 'Resolve a conversation',
				description: 'Close the conversation and its ticket',
			},
		],
		default: 'reply',
	},
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: at('reply', 'handover', 'resolve', 'getMessages'),
		description: 'The trigger node gives it as conversation_id',
	},
	{
		displayName: 'Agent Name or ID',
		name: 'agentId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getAgents' },
		default: '',
		required: true,
		displayOptions: at('reply'),
		description:
			'The AI agent that replies. ,. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		displayOptions: at('reply'),
		description:
			'What the agent says. Waves refuses the reply when a person has taken over the conversation.',
	},
	{
		displayName: 'Hand Over To',
		name: 'handOverTo',
		type: 'options',
		options: [
			{ name: 'Another Agent', value: 'agent' },
			{ name: 'The Team', value: 'team' },
		],
		default: 'team',
		displayOptions: at('handover'),
	},
	{
		displayName: 'New Agent Name or ID',
		name: 'targetAgentId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getAgents' },
		default: '',
		required: true,
		displayOptions: show(['conversation'], ['handover'], { handOverTo: ['agent'] }),
		description:
			'The AI agent that takes the conversation. ,. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Additional Fields',
		name: 'handoverFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: at('handover'),
		options: [
			{
				displayName: 'From Agent Name or ID',
				name: 'agent_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAgents' },
				default: '',
				description:
					'The AI agent that hands over. ,. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Reason',
				name: 'reason',
				type: 'string',
				default: '',
				description: 'The team sees it in the conversation',
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'resolveFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: at('resolve'),
		options: [
			{
				displayName: 'Agent Name or ID',
				name: 'agent_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAgents' },
				default: '',
				description:
					'The AI agent that resolves. ,. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Outcome',
				name: 'outcome',
				type: 'string',
				default: '',
				placeholder: 'e.g. Order found and delivered',
				description: 'What came of the conversation',
			},
		],
	},
	{
		displayName: 'Limit',
		name: 'messageLimit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 200 },
		default: 50,
		displayOptions: at('getMessages'),
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'conversationFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: at('getAll'),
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
