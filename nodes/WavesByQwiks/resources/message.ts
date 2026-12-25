import type { INodeProperties } from 'n8n-workflow';
import { show } from './shared';

const at = (...operation: string[]) => show(['message'], operation);

export const messageProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['message'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a message',
				description: 'Get a message and its delivery status',
			},
			{
				name: 'Send',
				value: 'send',
				action: 'Send a message',
				description: 'Send a text, a file or a WhatsApp template',
			},
		],
		default: 'send',
	},
	{
		displayName: 'Message ID',
		name: 'messageId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: at('get'),
	},
	{
		displayName: 'Channel Name or ID',
		name: 'channelId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getChannels' },
		default: '',
		required: true,
		displayOptions: at('send'),
		description:
			'The number, page or mailbox that sends. ,. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Send To',
		name: 'sendTo',
		type: 'options',
		options: [
			{ name: 'Contact', value: 'contact' },
			{ name: 'Phone or Address', value: 'address' },
		],
		default: 'contact',
		displayOptions: at('send'),
	},
	{
		displayName: 'Contact ID',
		name: 'contactId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: show(['message'], ['send'], { sendTo: ['contact'] }),
	},
	{
		displayName: 'Phone or Address',
		name: 'address',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. +971501234567',
		displayOptions: show(['message'], ['send'], { sendTo: ['address'] }),
		description: 'Phone number with the country code, email address or Telegram chat ID',
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: at('send'),
		description:
			'On WhatsApp a free text only arrives within 24 hours after the last message of the customer. Use a template after that.',
	},
	{
		displayName: 'Additional Fields',
		name: 'messageFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: at('send'),
		options: [
			{
				displayName: 'Media File Name',
				name: 'media_name',
				type: 'string',
				default: '',
				placeholder: 'e.g. ticket.pdf',
				description: 'The file name the customer sees',
			},
			{
				displayName: 'Media Type',
				name: 'media_type',
				type: 'options',
				options: [
					{ name: 'Audio', value: 'audio' },
					{ name: 'Document', value: 'document' },
					{ name: 'Image', value: 'image' },
					{ name: 'Video', value: 'video' },
				],
				default: 'image',
				description: 'Only needed when the link does not end in the file type',
			},
			{
				displayName: 'Media URL',
				name: 'media_url',
				type: 'string',
				default: '',
				description: 'Public https link to an image, video, audio file or document',
			},
			{
				displayName: 'WhatsApp Template (JSON)',
				name: 'template',
				type: 'json',
				default: '{\n  "name": "",\n  "language": "en",\n  "components": []\n}',
				description: 'Name, language and components as in the WhatsApp Cloud API',
			},
		],
	},
];
