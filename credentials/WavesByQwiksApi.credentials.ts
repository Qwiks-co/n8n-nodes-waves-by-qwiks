import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class WavesByQwiksApi implements ICredentialType {
	name = 'wavesByQwiksApi';

	displayName = 'Waves by Qwiks API';

	icon: Icon = { light: 'file:../icons/waves.svg', dark: 'file:../icons/waves.dark.svg' };

	documentationUrl = 'https://github.com/qwiks-co/n8n-nodes-waves-by-qwiks#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Site URL',
			name: 'siteUrl',
			type: 'string',
			default: 'https://waves.qwiks.co',
			placeholder: 'https://waves.qwiks.co',
			description: 'The address where you sign in to Waves, without a path',
			required: true,
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Create it in Waves under Settings > Developers',
			required: true,
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.siteUrl.replace(/\\/+$/, "")}}/api/v1',
			url: '/me',
			method: 'GET',
		},
	};
}
