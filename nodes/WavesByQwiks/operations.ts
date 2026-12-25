import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { clean, dayIn, list, wavesList, wavesRequest, withZone } from './request';

type Rows = IDataObject | IDataObject[];

/** Runs one operation for one item and gives back the rows Waves answered. */
export async function runOperation(this: IExecuteFunctions, i: number): Promise<Rows> {
	const resource = this.getNodeParameter('resource', i) as string;
	const operation = this.getNodeParameter('operation', i) as string;
	const zone = this.getTimezone();

	const text = (name: string) => String(this.getNodeParameter(name, i, '') ?? '').trim();
	const fields = (name: string) =>
		clean({ ...(this.getNodeParameter(name, i, {}) as IDataObject) });
	const fail = (message: string): never => {
		throw new NodeOperationError(this.getNode(), message, { itemIndex: i });
	};
	const need = (name: string, label: string) =>
		encodeURIComponent(text(name) || fail(`${label} is empty`));
	const time = (value: unknown) => withZone(value, zone);
	const day = (value: unknown) => dayIn(value, zone);
	const json = (value: unknown, label: string): IDataObject => {
		if (typeof value !== 'string') return value as IDataObject;
		try {
			return JSON.parse(value) as IDataObject;
		} catch {
			return fail(`${label} is not valid JSON`);
		}
	};
	const blanks = () => {
		const rows = (this.getNodeParameter('values.value', i, []) as IDataObject[]) ?? [];
		return Object.fromEntries(
			rows.filter((r) => r.name).map((r) => [String(r.name).trim(), r.value]),
		);
	};
	const withValues = (body: IDataObject) => {
		const values = blanks();
		return Object.keys(values).length ? { ...body, values } : body;
	};

	const idempotencyKey = `n8n-${this.getExecutionId()}-${this.getNode().id}-${this.getWorkflowDataProxy(i).$runIndex}-${i}`;
	const get = async (path: string, qs?: IDataObject) =>
		await wavesRequest.call(this, 'GET', path, undefined, qs, { itemIndex: i });
	const post = async (path: string, body: IDataObject = {}) =>
		await wavesRequest.call(this, 'POST', path, body, undefined, { itemIndex: i, idempotencyKey });
	const patch = async (path: string, body: IDataObject) => {
		if (!Object.keys(body).length) fail('Add at least one field to change');
		return await wavesRequest.call(this, 'PATCH', path, body, undefined, { itemIndex: i });
	};
	const many = async (path: string, qs: IDataObject = {}) => {
		const all = this.getNodeParameter('returnAll', i, false) as boolean;
		return await wavesList.call(
			this,
			path,
			qs,
			all ? undefined : (this.getNodeParameter('limit', i, 50) as number),
			i,
		);
	};
	const data = (answer: IDataObject): Rows =>
		(answer.data as Rows | undefined) ?? (answer.task as IDataObject | undefined) ?? answer;

	switch (`${resource}.${operation}`) {
		case 'agent.getAll':
			return data(await get('/agents'));

		case 'booking.create': {
			const more = fields('bookingFields');
			if (more.booking_page_id) delete more.duration_minutes;
			const customer =
				text('bookFor') === 'phone' ? { to: text('phone') } : { contact_id: text('contactId') };
			return data(
				await post(
					'/bookings',
					clean({ ...customer, start_time: time(text('startTime')), ...more }),
				),
			);
		}
		case 'booking.get':
			return data(await get(`/bookings/${need('bookingId', 'Booking ID')}`));
		case 'booking.getAll': {
			const qs = fields('bookingFilters');
			for (const k of ['from', 'to']) if (qs[k]) qs[k] = time(qs[k]);
			return await many('/bookings', qs);
		}
		case 'booking.getTimes': {
			const answer = await get(`/bookings/pages/${need('pageId', 'Booking Page')}/times`, {
				date: day(text('day')),
			});
			return ((answer.data as string[]) ?? []).map((start_time) => ({
				start_time,
				duration_minutes: answer.duration_minutes,
			}));
		}
		case 'booking.update': {
			const body = fields('bookingUpdate');
			if (body.start_time) body.start_time = time(body.start_time);
			return data(await patch(`/bookings/${need('bookingId', 'Booking ID')}`, body));
		}

		case 'contact.get':
			return data(await get(`/contacts/${need('contactId', 'Contact ID')}`));
		case 'contact.getAll':
			return await many('/contacts', fields('contactFilters'));
		case 'contact.optIn':
			return data(
				await post(`/contacts/${need('contactId', 'Contact ID')}/opt-in`, {
					channel: text('channel'),
				}),
			);
		case 'contact.optOut':
			return data(
				await post(`/contacts/${need('contactId', 'Contact ID')}/opt-out`, {
					channel: text('channel'),
				}),
			);
		case 'contact.update':
		case 'contact.upsert': {
			const body = fields('contactFields');
			for (const k of ['add_tags', 'remove_tags']) if (body[k]) body[k] = list(body[k]);
			if (body.properties) {
				body.properties = json(body.properties, 'Properties');
				if (!Object.keys(body.properties as IDataObject).length) delete body.properties;
			}
			if (operation === 'update')
				return data(await patch(`/contacts/${need('contactId', 'Contact ID')}`, body));
			return data(await post('/contacts', body));
		}

		case 'conversation.getAll':
			return await many('/conversations', fields('conversationFilters'));
		case 'conversation.getMessages':
			return data(
				await get(`/conversations/${need('conversationId', 'Conversation ID')}/messages`, {
					limit: this.getNodeParameter('messageLimit', i, 50) as number,
				}),
			);
		case 'conversation.handover': {
			const to = text('handOverTo');
			return data(
				await post(
					`/conversations/${need('conversationId', 'Conversation ID')}/handover`,
					clean({
						to,
						...(to === 'agent' ? { target_agent_id: text('targetAgentId') } : {}),
						...fields('handoverFields'),
					}),
				),
			);
		}
		case 'conversation.reply':
			return data(
				await post(`/conversations/${need('conversationId', 'Conversation ID')}/reply`, {
					agent_id: text('agentId'),
					text: this.getNodeParameter('text', i) as string,
				}),
			);
		case 'conversation.resolve':
			return data(
				await post(
					`/conversations/${need('conversationId', 'Conversation ID')}/resolve`,
					fields('resolveFields'),
				),
			);

		case 'deal.create':
		case 'deal.update': {
			const body = fields('dealFields');
			if (body.expected_close_date) body.expected_close_date = day(body.expected_close_date);
			if (body.stage_id) {
				// the list gives "pipeline:stage"; an expression may give the stage alone
				const [pipeline, stage] = String(body.stage_id).split(':');
				if (stage) Object.assign(body, { pipeline_id: pipeline, stage_id: stage });
			}
			if (operation === 'update')
				return data(await patch(`/deals/${need('dealId', 'Deal ID')}`, body));
			return data(
				await post('/deals', { ...body, title: text('title') || fail('Title is empty') }),
			);
		}
		case 'deal.get':
			return data(await get(`/deals/${need('dealId', 'Deal ID')}`));
		case 'deal.getAll': {
			const qs = fields('dealFilters');
			if (qs.updated_since) qs.updated_since = time(qs.updated_since);
			return await many('/deals', qs);
		}

		case 'message.get':
			return data(await get(`/messages/${need('messageId', 'Message ID')}`));
		case 'message.send': {
			const more = fields('messageFields');
			if (more.template) {
				more.template = json(more.template, 'WhatsApp Template');
				if (!(more.template as IDataObject).name) fail('WhatsApp Template has no name');
			}
			const body = clean({
				channel_connection_id: text('channelId'),
				...(text('sendTo') === 'address'
					? { to: text('address') }
					: { contact_id: text('contactId') }),
				text: this.getNodeParameter('text', i, '') as string,
				...more,
			});
			if (!body.text && !body.media_url && !body.template)
				fail('Add a text, a media URL or a WhatsApp template');
			return data(await post('/messages', body));
		}

		case 'notification.send': {
			const more = fields('notificationFields');
			if (more.send_at) more.send_at = time(more.send_at);
			return data(
				await post(
					'/notifications',
					withValues({
						notification: text('notification'),
						[text('recipientType')]: text('recipient') || fail('Recipient is empty'),
						...more,
					}),
				),
			);
		}
		case 'notification.get':
			return data(await get(`/notifications/${need('notificationId', 'Notification ID')}`));
		case 'notification.cancel':
			return data(await post(`/notifications/${need('notificationId', 'Notification ID')}/cancel`));
		case 'notification.getAll':
			return await many('/notifications', fields('notificationFilters'));

		case 'reminder.set': {
			const more = fields('reminderFields');
			if (more.remind) more.remind = list(more.remind);
			return data(
				await post(
					'/reminders',
					withValues({
						notification: text('notification'),
						reference: text('reference'),
						date: time(text('date')),
						[text('recipientType')]: text('recipient') || fail('Recipient is empty'),
						...more,
					}),
				),
			);
		}
		case 'reminder.move':
			return data(
				await post(
					'/reminders/move',
					withValues(
						clean({
							reference: text('reference'),
							date: time(text('date')),
							notification: text('onlyNotification'),
						}),
					),
				),
			);
		case 'reminder.cancel':
			return data(
				await post(
					'/reminders/cancel',
					clean({ reference: text('reference'), notification: text('onlyNotification') }),
				),
			);
		case 'reminder.getAll':
			return await many('/reminders', fields('reminderFilters'));

		case 'task.create':
			return data(
				await post('/tasks', {
					title: text('title') || fail('Title is empty'),
					...fields('taskFields'),
				}),
			);
		case 'task.update':
			return data(await patch(`/tasks/${need('taskId', 'Task ID')}`, fields('taskUpdate')));

		case 'template.getAll':
			return await many('/templates', fields('templateFilters'));

		case 'ticket.get':
			return data(await get(`/tickets/${need('ticketNumber', 'Ticket Number')}`));
		case 'ticket.getAll':
			return data(
				await get('/tickets', {
					limit: this.getNodeParameter('ticketLimit', i, 50) as number,
					...fields('ticketFilters'),
				}),
			);

		default:
			return fail(`The operation "${operation}" is not available for "${resource}"`);
	}
}
