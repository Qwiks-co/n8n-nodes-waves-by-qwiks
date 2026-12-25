import type { INodeProperties } from 'n8n-workflow';

export const show = (
	resource: string[],
	operation: string[],
	more: Record<string, string[]> = {},
) => ({
	show: { resource, operation, ...more },
});

/** "Return All" and "Limit" for the lists that Waves gives in pages. */
export const paging: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: show(
			['booking', 'contact', 'conversation', 'deal', 'notification', 'reminder', 'template'],
			['getAll'],
		),
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: {
			show: {
				resource: [
					'booking',
					'contact',
					'conversation',
					'deal',
					'notification',
					'reminder',
					'template',
				],
				operation: ['getAll'],
				returnAll: [false],
			},
		},
		description: 'Max number of results to return',
	},
];
