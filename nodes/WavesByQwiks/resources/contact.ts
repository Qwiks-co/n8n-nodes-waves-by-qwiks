import type { INodeProperties } from 'n8n-workflow';
import { show } from './shared';

const at = (...operation: string[]) => show(['contact'], operation);

export const contactProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['contact'] } },
		options: [
			{
				name: 'Create or Update',
				value: 'upsert',
				action: 'Create or update a contact',
				description:
					'Create a new contact, or update the current one if it already exists (upsert)',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a contact',
				description: 'Get a contact by its ID',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many contacts',
				description: 'Get many contacts',
			},
			{
				name: 'Opt In',
				value: 'optIn',
				action: 'Opt a contact in',
				description: 'Allow messages on a channel again, after the customer asked for them',
			},
			{
				name: 'Opt Out',
				value: 'optOut',
				action: 'Opt a contact out',
				description: 'Stop marketing messages on a channel',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a contact',
				description: 'Update a contact by its ID',
			},
		],
		default: 'upsert',
	},
	{
		displayName: 'Contact ID',
		name: 'contactId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: at('get', 'update', 'optIn', 'optOut'),
	},
	{
		displayName: 'Channel',
		name: 'channel',
		type: 'options',
		options: [
			{ name: 'Email', value: 'email' },
			{ name: 'SMS', value: 'sms' },
			{ name: 'WhatsApp', value: 'whatsapp' },
		],
		default: 'whatsapp',
		displayOptions: at('optIn', 'optOut'),
	},
	{
		displayName: 'Fields',
		name: 'contactFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: at('upsert', 'update'),
		description:
			'A contact with the same external ID, phone or email is updated instead of created. Give at least one of them for a new contact.',
		options: [
			{
				displayName: 'Add Tags',
				name: 'add_tags',
				type: 'string',
				default: '',
				placeholder: 'e.g. vip, new',
				description: 'Separate tags with commas. Other tags stay.',
			},
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				default: '',
				placeholder: 'e.g. name@example.com',
			},
			{
				displayName: 'External ID',
				name: 'external_id',
				type: 'string',
				default: '',
				description: 'The ID of this customer in your own system',
			},
			{ displayName: 'First Name', name: 'first_name', type: 'string', default: '' },
			{ displayName: 'Last Name', name: 'last_name', type: 'string', default: '' },
			{
				displayName: 'Phone',
				name: 'phone',
				type: 'string',
				default: '',
				placeholder: 'e.g. +971501234567',
				description: 'With the country code',
			},
			{
				displayName: 'Properties (JSON)',
				name: 'properties',
				type: 'json',
				default: '{}',
				description: 'Contact properties of your workspace, by key',
			},
			{
				displayName: 'Remove Tags',
				name: 'remove_tags',
				type: 'string',
				default: '',
				description: 'Separate tags with commas',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'contactFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: at('getAll'),
		options: [
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				default: '',
				placeholder: 'e.g. name@example.com',
			},
			{ displayName: 'External ID', name: 'external_id', type: 'string', default: '' },
			{ displayName: 'Phone', name: 'phone', type: 'string', default: '' },
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				description: 'Part of the name, phone or email',
			},
		],
	},
];
