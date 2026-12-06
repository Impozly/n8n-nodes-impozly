import type { ICredentialType, INodeProperties } from 'n8n-workflow';

/**
 * Impozly API key credential.
 * Auth scheme: X-Api-Key header (Studio plan required for API access).
 */
export class ImpozlyApi implements ICredentialType {
	name = 'impozlyApi';

	displayName = 'Impozly API';

	icon = { light: 'file:../nodes/Impozly/impozly.svg', dark: 'file:../nodes/Impozly/impozly.dark.svg' } as const;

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
	authenticate = {
		type: 'generic' as const,
		properties: {
			headers: {
				'X-Api-Key': '={{$credentials.apiKey}}',
			},
		},
	};

	// Lightweight credential test — a missing job should return 404 (auth OK),
	// a bad key returns 401/403.
	test = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/api/v1/gangup/jobs/credential-test',
			method: 'GET' as const,
		},
	};
}
