import { generateKeyPairSync } from 'node:crypto';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { GET as getConnections } from '@/app/api/integrations/ads/connections/route';
import { GET as getReport } from '@/app/api/integrations/google-ads/query/route';

const access = vi.hoisted(() => ({ allowed: true }));

vi.mock('@/lib/auth', () => ({ checkAuth: async () => ({ user: { id: 'user' } }) }));
vi.mock('@/lib/load', () => ({}));
vi.mock('@/queries/prisma', () => ({}));
vi.mock('@/permissions', () => ({ canViewAuthenticatedWebsite: async () => access.allowed }));

const SITE = '11111111-1111-4111-8111-111111111111';
const OTHER_SITE = '22222222-2222-4222-8222-222222222222';
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const fetchMock = vi.fn();

function report(params: Record<string, string> = {}) {
  const search = new URLSearchParams({
    websiteId: SITE,
    startDate: '2026-12-01',
    endDate: '2026-12-07',
    dimension: 'campaign',
    ...params,
  });

  return getReport(new Request(`https://stats.test/api/integrations/google-ads/query?${search}`));
}

/** Answers the token request, then each API call in turn. */
function respond(...responses: [body: unknown, status?: number][]) {
  fetchMock.mockImplementation(async (url: string) => {
    if (String(url).startsWith('https://oauth2.googleapis.com')) {
      return Response.json({ access_token: 'google-token', expires_in: 3600 });
    }

    const [body, status = 200] = responses.shift() ?? [{}];
    return Response.json(body, { status });
  });
}

const apiCalls = () => fetchMock.mock.calls.filter(([url]) => !String(url).includes('oauth2'));

beforeEach(() => {
  fetchMock.mockReset();
  access.allowed = true;
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv(
    'ADS_CONNECTIONS',
    JSON.stringify([
      { websiteId: SITE, provider: 'google_ads', accountId: '123-456-7890' },
      { websiteId: SITE, provider: 'meta_ads', accountId: 'act_555', name: 'Weddings' },
      { websiteId: OTHER_SITE, provider: 'meta_ads', accountId: '999' },
    ]),
  );
  vi.stubEnv(
    'GOOGLE_ADS_SERVICE_ACCOUNT',
    JSON.stringify({ client_email: 'ads@test.iam', private_key: privateKey }),
  );
  vi.stubEnv('META_ADS_ACCESS_TOKEN', 'meta-token');
});

describe('access', () => {
  test('refuses viewers without their own access to the website', async () => {
    access.allowed = false;

    expect((await report()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('lists only the accounts of the requested website', async () => {
    const res = await getConnections(
      new Request(`https://stats.test/api/integrations/ads/connections?websiteId=${SITE}`),
    );

    expect(await res.json()).toEqual([
      {
        id: 'google_ads-1234567890',
        provider: 'google_ads',
        name: 'Google Ads',
        accountId: '1234567890',
      },
      { id: 'meta_ads-555', provider: 'meta_ads', name: 'Weddings', accountId: '555' },
    ]);
  });

  test("does not report on another website's account", async () => {
    const res = await report({ connectionId: 'meta_ads-999' });

    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('not_connected');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    { campaignId: '1 OR campaign.id > 0' },
    { startDate: "2026-12-01' OR '1" },
    { dimension: 'customer' },
    { limit: '100000' },
  ])('rejects parameters that do not belong in a query: %j', async params => {
    expect((await report(params as Record<string, string>)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('explains a configuration that cannot be read', async () => {
    vi.stubEnv('ADS_CONNECTIONS', '[{"websiteId": "nope"}]');

    const { error } = await (await report()).json();

    expect(error.code).toBe('configuration');
    expect(error.message).toContain('websiteId');
  });
});

describe('Google Ads', () => {
  test('reads a campaign report across batches', async () => {
    const campaign = {
      id: '7',
      name: 'Svatby',
      status: 'PAUSED',
      advertisingChannelType: 'SEARCH',
    };
    respond([
      [
        {
          results: [
            {
              customer: { currencyCode: 'CZK' },
              campaign,
              metrics: {
                costMicros: '12500000',
                clicks: '5',
                impressions: '100',
                conversions: 1.5,
              },
            },
          ],
        },
        { results: [{ campaign: { ...campaign, id: '8' } }] },
      ],
    ]);

    const data = await (await report({ campaignId: '7' })).json();

    expect(data.currencyCode).toBe('CZK');
    expect(data.rows).toHaveLength(2);
    expect(data.rows[0]).toMatchObject({
      key: '7',
      status: 'PAUSED',
      type: 'SEARCH',
      cost: 12.5,
      clicks: 5,
      impressions: 100,
      conversions: 1.5,
      conversionsValue: 0,
    });
    expect(data.rows[1]).toMatchObject({ key: '8', cost: 0, clicks: 0 });

    const [url, init] = apiCalls()[0];
    expect(url).toContain('/customers/1234567890/googleAds:searchStream');
    expect(init.headers.Authorization).toBe('Bearer google-token');
    expect(JSON.parse(init.body).query).toContain(
      "FROM campaign WHERE segments.date BETWEEN '2026-12-01' AND '2026-12-07' AND metrics.impressions > 0 AND campaign.id = 7 ORDER BY metrics.cost_micros DESC LIMIT 10",
    );
  });

  test('does not ask for cost per conversion action', async () => {
    respond([[]]);
    await report({ dimension: 'conversion_action' });

    expect(JSON.parse(apiCalls()[0][1].body).query).not.toContain('cost_micros');
  });

  test.each([
    { name: 'breaks off', body: null },
    { name: 'fails midway', body: [{ results: [] }, { error: { message: 'Internal error' } }] },
  ])('does not report zero spend when the stream $name', async ({ body }) => {
    respond([body]);

    expect((await report()).status).toBe(502);
  });

  test("passes on Google's own explanation", async () => {
    respond([
      [
        {
          error: {
            message: 'The caller does not have permission',
            details: [
              {
                errors: [
                  {
                    errorCode: { authorizationError: 'USER_PERMISSION_DENIED' },
                    message: "User doesn't have permission to access customer.",
                  },
                ],
              },
            ],
          },
        },
      ],
      403,
    ]);

    const { error } = await (await report()).json();

    expect(error.code).toBe('permission');
    expect(error.message).toBe("Google Ads: User doesn't have permission to access customer.");
  });
});

describe('Meta', () => {
  const connectionId = 'meta_ads-555';
  const actions = [
    { action_type: 'link_click', value: '40' },
    { action_type: 'lead', value: '3' },
    { action_type: 'offsite_conversion.fb_pixel_lead', value: '3' },
    { action_type: 'offsite_conversion.fb_pixel_custom', value: '9' },
  ];

  test('counts each conversion once and leaves out other interactions', async () => {
    respond([
      {
        data: [
          {
            account_currency: 'CZK',
            campaign_id: '1',
            campaign_name: 'Leady',
            spend: '250.50',
            inline_link_clicks: '40',
            impressions: '9000',
            actions,
            action_values: [{ action_type: 'lead', value: '600' }],
          },
        ],
      },
    ]);

    const data = await (await report({ connectionId })).json();

    expect(data.currencyCode).toBe('CZK');
    expect(data.rows).toEqual([
      expect.objectContaining({
        key: '1',
        name: 'Leady',
        cost: 250.5,
        clicks: 40,
        conversions: 3,
        conversionsValue: 600,
        allConversions: 12,
      }),
    ]);
  });

  test('counts a purchase once, by its total across channels', async () => {
    const purchases = [
      { action_type: 'omni_purchase', value: '5' },
      { action_type: 'purchase', value: '4' },
      { action_type: 'offsite_conversion.fb_pixel_purchase', value: '4' },
    ];
    respond([{ data: [{ campaign_id: '1', actions: purchases }] }]);

    const { rows } = await (await report({ connectionId })).json();

    expect(rows[0].conversions).toBe(5);
  });

  test('lists conversions by action', async () => {
    respond([{ data: [{ actions }] }]);

    const { rows } = await (await report({ connectionId, dimension: 'conversion_action' })).json();

    expect(rows.map((row: any) => [row.name, row.conversions, row.allConversions])).toEqual([
      ['lead', 3, 3],
      ['offsite_conversion.fb_pixel_custom', 0, 9],
    ]);
  });

  test('follows pages by cursor and keeps the token out of the URL', async () => {
    const day = (date_start: string) => ({ date_start, spend: '1' });
    respond(
      [
        {
          data: [day('2026-12-01')],
          paging: { next: 'https://graph.facebook.com/?access_token=x', cursors: { after: 'abc' } },
        },
      ],
      [{ data: [day('2026-12-02')], paging: { cursors: { after: 'def' } } }],
    );

    const { rows } = await (await report({ connectionId, dimension: 'date' })).json();

    expect(rows.map((row: any) => row.key)).toEqual(['2026-12-01', '2026-12-02']);
    expect(apiCalls()).toHaveLength(2);
    expect(apiCalls()[1][0]).toContain('after=abc');
    expect(apiCalls().some(([url]) => /token/.test(url))).toBe(false);
  });

  test('has no keyword report, so asks nothing', async () => {
    const { rows } = await (await report({ connectionId, dimension: 'keyword' })).json();

    expect(rows).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('does not report zero spend for an unreadable answer', async () => {
    respond([null]);

    expect((await report({ connectionId })).status).toBe(502);
  });

  test('reports an expired token', async () => {
    respond([{ error: { code: 190, message: 'Session has expired' } }, 400]);

    const { error } = await (await report({ connectionId })).json();

    expect(error).toMatchObject({ code: 'authentication', message: 'Meta: Session has expired' });
  });
});
