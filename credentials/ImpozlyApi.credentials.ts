import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

/**
 * Impozly API key credential.
 * Auth scheme: X-Api-Key header (Studio plan required for API access).
 */
export class ImpozlyApi implements ICredentialType {
	name = 'impozlyApi';

	displayName = 'Impozly API';

	icon: Icon = { light: 'file:../nodes/Impozly/impozly.svg', dark: 'file:../nodes/Impozly/impozly.dark.svg' };

	documentationUrl = 'https://impozly.com';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://impozly.com',
			placeholder: 'https://your-impozly-host',
			description: 'Root URL of the Impozly instance (no trailing slash)',
			required: true,
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			default: '',
			typeOptions: {
				password: true,
			},
			description: 'Impozly API key (Studio plan); sent as X-Api-Key header',
			required: true,
		},
	];

	// Authenticate via X-Api-Key header on every request.
	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'X-Api-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	// Credential test — list jobs returns 200 with valid auth, 401/403 without.
	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/v1/gangup/jobs',
			method: 'GET',
		},
	};
}
