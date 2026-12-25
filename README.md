# n8n-nodes-waves-by-qwiks

This is an n8n community node. It lets you use [Waves by Qwiks](https://waves.qwiks.co) in your n8n workflows.

Waves by Qwiks is an omnichannel inbox and CRM for WhatsApp, Instagram, Messenger, email and SMS, with AI agents, notifications, deals and bookings.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger](#trigger) · [Examples](#examples) · [Compatibility](#compatibility) · [Support](#support)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and enter the package name `n8n-nodes-waves-by-qwiks`.

## Credentials

You need a Waves workspace whose plan includes API access.

1. In Waves, open **Settings > Developers** and create an API key.
2. Choose the permissions the workflow needs (see the table).
3. Copy the key. Waves shows it once.
4. In n8n, create a **Waves by Qwiks API** credential, paste the key and save. n8n checks the key at once.

Leave **Site URL** as `https://waves.qwiks.co` unless your workspace runs on its own domain.

| To use | The key needs |
| --- | --- |
| Agent, and the trigger node | `agents:read` |
| Booking | `bookings:read`, `bookings:write` |
| Contact | `contacts:read`, `contacts:write` |
| Conversation: get | `conversations:read` |
| Conversation: reply, hand over, resolve | `agents:act` |
| Deal | `deals:read`, `deals:write` |
| Message | `messages:send` |
| Notification, Reminder | `notifications:send` |
| Task | `tasks:write` |
| Template | `templates:read` |
| Ticket | `tickets:read` |

The trigger node also needs the read permission of what the event is about, for example `deals:read` for **Deal Updated**.

A test key (`wvs_test_…`) checks everything and sends nothing. Use it while you build a workflow.

## Operations

| Resource | Operations |
| --- | --- |
| Agent | Get many |
| Booking | Create, get, get free times, get many, update |
| Contact | Create or update, get, get many, opt in, opt out, update |
| Conversation | Get many, get messages, hand over, reply as agent, resolve |
| Deal | Create, get, get many, update |
| Message | Get, send (text, media or WhatsApp template) |
| Notification | Cancel, get, get many, send |
| Reminder | Cancel, get many, move, set |
| Task | Create, update |
| Template | Get many |
| Ticket | Get, get many |

Good to know:

- **Notification or Message?** A notification is prepared in Waves (text, languages, blanks). The workflow only gives the recipient and the values, for example a booking number. A message is written in the workflow.
- On WhatsApp, free text only arrives within 24 hours after the last message of the customer. After that, send a notification or a template.
- A time without a time zone is read in the time zone of the workflow.
- Every write carries an idempotency key, so a request that is repeated inside the same run is not done twice.
- When Waves answers "Too many requests", switch on **Retry On Fail** in the node settings, or process the items in smaller batches.

## Trigger

**Waves by Qwiks Trigger** starts a workflow when something happens in Waves:

agent could not reply, agent handed over, appointment booked, contact created, contact opted out, contact updated, conversation updated, deal updated, message received, message sent, message status, notification answered, notification failed, payment paid, task created, template status changed, ticket opened, ticket resolved.

The node creates its webhook in Waves when you activate the workflow and removes it when you deactivate it. It checks the signature of every delivery and starts the workflow once for each delivery, also when Waves sends it again.

Your n8n must be reachable at a public `https` address. Waves does not send to `localhost`.

## Examples

### Booking reminder from your own system

1. **Webhook**: your booking system calls n8n with the booking.
2. **Waves by Qwiks**: Resource **Reminder**, Operation **Set**. Choose the notification, use the booking number as **Reference**, the start of the booking as **Date**, and `3d, 3h` under **Remind Before**.
3. When the booking moves, use **Move** with the same reference. When it is cancelled, use **Cancel**.

### New lead from a form

1. **n8n Form Trigger** or any other form.
2. **Waves by Qwiks**: Contact > **Create or Update** with the phone number and a tag.
3. **Waves by Qwiks**: Deal > **Create** with the contact ID `{{ $json.id }}`.

### Answer with your own system

1. **Waves by Qwiks Trigger** with **Message Received**.
2. Look up the order in your own system.
3. **Waves by Qwiks**: Conversation > **Reply as Agent** with the conversation ID `{{ $('Waves by Qwiks Trigger').item.json.conversation_id }}`.

## Compatibility

Made for Waves 1.0.65 and later. Tested with n8n 2.50.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Waves by Qwiks](https://waves.qwiks.co)
- The API reference of your workspace is in Waves under **Settings > Developers**.

## Support

Email [support@qwiks.co](mailto:support@qwiks.co) or open an issue in this repository. Never post an API key in an issue.

## License

[MIT](LICENSE.md)
