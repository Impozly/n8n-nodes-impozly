import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';

const SANE_DEFAULT_SETTINGS = JSON.stringify(
	{
		mode: 'Booklet',
		paperSizeName: 'Letter',
		landscape: false,
		autoRotateToFit: true,
		addCropMarks: true,
	},
	null,
	2,
);

const SANE_DEFAULT_FILES = JSON.stringify(
	[{ url: 'https://example.com/source.pdf', copies: 1, rotationDeg: 0 }],
	null,
	2,
);

export class Impozly implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Impozly',
		name: 'impozly',
		icon: { light: 'file:impozly.svg', dark: 'file:impozly.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
		description: 'Impose PDFs with the Impozly imposition API',
		defaults: {
			name: 'Impozly',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'impozlyApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: '={{$credentials.baseUrl}}',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Imposition',
						value: 'imposition',
						description: 'Synchronous single-file imposition',
					},
					{
						name: 'Gang-Up',
						value: 'gangUp',
						description: 'Asynchronous multi-file gang-up jobs',
					},
				],
				default: 'imposition',
			},

			// ---------------- Imposition: Impose ----------------
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['imposition'],
					},
				},
				options: [
					{
						name: 'Impose',
						value: 'impose',
						description: 'Impose a PDF by source URL and get the output back',
						action: 'Impose a PDF',
						routing: {
							request: {
								method: 'POST',
								url: '/api/v1/impose',
							},
						},
					},
				],
				default: 'impose',
			},
			{
				displayName: 'Source File URL',
				name: 'sourceUrl',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['imposition'],
						operation: ['impose'],
					},
				},
				default: '',
				placeholder: 'https://example.com/input.pdf',
				description:
					'Public URL of the PDF to impose; Impozly downloads it server-side (no private hosts — SSRF rules apply)',
				routing: {
					send: {
						type: 'body',
						property: 'sourceUrl',
					},
				},
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				displayOptions: {
					show: {
						resource: ['imposition'],
						operation: ['impose'],
					},
				},
				default: {},
				options: [
					{
						displayName: 'Job Name',
						name: 'imposeJobName',
						type: 'string',
						default: '',
						placeholder: 'ACME-cards-0426',
						description:
							'Max 80 chars, filename-safe. Names the delivered file {jobName}-imposed.pdf/.zip, the queued job display, and the slug/barcode file-name base.',
						routing: {
							send: {
								type: 'body',
								property: 'jobName',
								value: '={{ $value || undefined }}',
							},
						},
					},
				],
			},
			{
				displayName: 'Settings JSON',
				name: 'settingsJson',
				type: 'json',
				required: true,
				typeOptions: {
					alwaysOpenEditWindow: true,
				},
				default: SANE_DEFAULT_SETTINGS,
				displayOptions: {
					show: {
						resource: ['imposition'],
						operation: ['impose'],
					},
				},
				description:
					'ImpositionSettingsDto JSON: mode, paperSizeName, rows, columns, gutters, margins, marks, nesting, barcodes, etc. Passed through verbatim.',
				routing: {
					send: {
						type: 'body',
						property: 'settings',
						value: '={{ typeof $value === "string" ? JSON.parse($value) : $value }}',
					},
				},
			},
			{
				displayName: 'Response Format',
				name: 'responseFormat',
				type: 'options',
				required: true,
				displayOptions: {
					show: {
						resource: ['imposition'],
						operation: ['impose'],
					},
				},
				options: [
					{
						name: 'Binary',
						value: 'binary',
						description: 'Stream the imposed PDF/ZIP back as a binary file',
					},
					{
						name: 'JSON',
						value: 'json',
						description:
							'Return job metadata with a single-use download URL (10-minute retention)',
					},
				],
				default: 'binary',
				routing: {
					send: {
						type: 'body',
						property: 'responseFormat',
					},
					output: {
						postReceive: [
							{
								type: 'binaryData',
								enabled: '={{ $parameter["responseFormat"] === "binary" }}',
								properties: {
									destinationProperty: 'data',
								},
							},
						],
					},
				},
			},

			// ---------------- Gang-Up operations ----------------
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['gangUp'],
					},
				},
				options: [
					{
						name: 'Create Job',
						value: 'createJob',
						description: 'Enqueue an async gang-up job from file URLs',
						action: 'Create a gang up job',
						routing: {
							request: {
								method: 'POST',
								url: '/api/v1/gangup/jobs',
							},
						},
					},
					{
						name: 'Get Job Status',
						value: 'getStatus',
						description: 'Poll a gang-up job by key',
						action: 'Get gang up job status',
						routing: {
							request: {
								method: 'GET',
								url: '=/api/v1/gangup/jobs/{{ $parameter["jobKey"] }}',
							},
						},
					},
					{
						name: 'Download Output',
						value: 'download',
						description: 'Download a completed job output (single-use)',
						action: 'Download gang up job output',
						routing: {
							request: {
								method: 'GET',
								url: '=/api/v1/gangup/jobs/{{ $parameter["jobKey"] }}/download',
								headers: {
									Accept: 'application/pdf, application/zip',
								},
							},
							output: {
								postReceive: [
									{
										type: 'binaryData',
										properties: {
											destinationProperty: 'data',
										},
									},
								],
							},
						},
					},
					{
						name: 'Cancel Job',
						value: 'cancel',
						description: 'Request cancellation of a queued or running job',
						action: 'Cancel a gang up job',
						routing: {
							request: {
								method: 'DELETE',
								url: '=/api/v1/gangup/jobs/{{ $parameter["jobKey"] }}',
							},
						},
					},
				],
				default: 'createJob',
			},
			{
				displayName: 'Files JSON',
				name: 'filesJson',
				type: 'json',
				required: true,
				typeOptions: {
					alwaysOpenEditWindow: true,
				},
				default: SANE_DEFAULT_FILES,
				displayOptions: {
					show: {
						resource: ['gangUp'],
						operation: ['createJob'],
					},
				},
				description: 'JSON array of files: [{ "URL": "...", "copies": 1, "rotationDeg": 0 }]. Impozly fetches each URL server-side. 1–50 files, copies 1–500, rotation multiple of 90.',
				routing: {
					send: {
						type: 'body',
						property: 'files',
						value: '={{ typeof $value === "string" ? JSON.parse($value) : $value }}',
					},
				},
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				displayOptions: {
					show: {
						resource: ['gangUp'],
						operation: ['createJob'],
					},
				},
				default: {},
				options: [
					{
						displayName: 'Job Name',
						name: 'gangJobName',
						type: 'string',
						default: '',
						placeholder: 'ACME-cards-0426',
						description:
							'Max 80 chars, filename-safe. Names the delivered file {jobName}-imposed.pdf/.zip, the queued job display, and the slug/barcode file-name base.',
						routing: {
							send: {
								type: 'body',
								property: 'jobName',
								value: '={{ $value || undefined }}',
							},
						},
					},
					{
						displayName: 'Callback URL',
						name: 'callbackUrl',
						type: 'string',
						default: '',
						placeholder: 'https://your-n8n/webhook/gangup-done',
						description: 'Webhook POSTed when the job completes or fails; body matches the status response',
						routing: {
							send: {
								type: 'body',
								property: 'callbackUrl',
								value: '={{ $value || undefined }}',
							},
						},
					},
					{
						displayName: 'Callback Secret',
						name: 'callbackSecret',
						type: 'string',
						default: '',
						typeOptions: {
							password: true,
						},
						description: 'HMAC secret; callbacks carry X-Impozly-Signature: sha256=&lt;hex&gt;. Only sent when Callback URL is set.',
						routing: {
							send: {
								type: 'body',
								property: 'callbackSecret',
								value: '={{ $value || undefined }}',
							},
						},
					},
				],
			},
			{
				displayName: 'Settings JSON',
				name: 'gangSettingsJson',
				type: 'json',
				required: true,
				typeOptions: {
					alwaysOpenEditWindow: true,
				},
				default: SANE_DEFAULT_SETTINGS,
				displayOptions: {
					show: {
						resource: ['gangUp'],
						operation: ['createJob'],
					},
				},
				description: 'ImpositionSettingsDto JSON for the gang-up job (same shape as the impose operation)',
				routing: {
					send: {
						type: 'body',
						property: 'settings',
						value: '={{ typeof $value === "string" ? JSON.parse($value) : $value }}',
					},
				},
			},
			{
				displayName: 'Job Key',
				name: 'jobKey',
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						resource: ['gangUp'],
						operation: ['getStatus', 'download', 'cancel'],
					},
				},
				default: '',
				description: 'Job key from the create response, or from a prior status check',
			},
		],
	};
}
