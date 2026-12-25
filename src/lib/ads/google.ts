import type {
  GoogleAdsData,
  GoogleAdsDimension,
} from '@/components/hooks/queries/useGoogleAdsQuery';
import { createToken } from '@/lib/jwt';
import { type AdsConnection, AdsError, type AdsReportQuery, createRow } from './connections';

const API_URL = 'https://googleads.googleapis.com/v26';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/adwords';
const TIMEOUT = 20_000;

const METRICS =
  'metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions, metrics.conversions_value, metrics.all_conversions, metrics.all_conversions_value';
// Cost, clicks and impressions do not exist per conversion action.
const CONVERSION_METRICS =
  'metrics.conversions, metrics.conversions_value, metrics.all_conversions, metrics.all_conversions_value';

interface Report {
  from: string;
  fields: string;
  metrics?: string;
  /** Leaves out entities that did not serve; segmented reports already do. */
  served?: boolean;
  orderBy?: string;
  toRow: (result: any) => Parameters<typeof createRow>[0];
}

const REPORTS: Record<GoogleAdsDimension, Report> = {
  date: {
    from: 'customer',
    fields: 'segments.date',
    orderBy: 'segments.date',
    toRow: ({ segments }) => ({ key: segments.date, name: segments.date }),
  },
  campaign: {
    from: 'campaign',
    fields: 'campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type',
    served: true,
    toRow: ({ campaign }) => ({
      key: campaign.id,
      name: campaign.name,
      status: campaign.status,
      type: campaign.advertisingChannelType,
    }),
  },
  ad_group: {
    from: 'ad_group',
    fields: 'ad_group.id, ad_group.name, ad_group.status, campaign.id, campaign.name',
    served: true,
    toRow: ({ adGroup, campaign }) => ({
      key: adGroup.id,
      name: adGroup.name,
      status: adGroup.status,
      parent: campaign.name,
      parentKey: campaign.id,
    }),
  },
  keyword: {
    from: 'keyword_view',
    fields:
      'ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, ad_group.id, ad_group.name',
    served: true,
    toRow: ({ adGroupCriterion, adGroup }) => ({
      // The same keyword has the same criterion ID in every ad group.
      key: `${adGroup.id}~${adGroupCriterion.criterionId}`,
      name: adGroupCriterion.keyword.text,
      matchType: adGroupCriterion.keyword.matchType,
      status: adGroupCriterion.status,
      parent: adGroup.name,
      parentKey: adGroup.id,
    }),
  },
  search_term: {
    from: 'search_term_view',
    fields:
      'search_term_view.resource_name, search_term_view.search_term, ad_group.id, ad_group.name',
    served: true,
    toRow: ({ searchTermView, adGroup }) => ({
      key: searchTermView.resourceName,
      name: searchTermView.searchTerm,
      parent: adGroup.name,
      parentKey: adGroup.id,
    }),
  },
  landing_page: {
    from: 'landing_page_view',
    fields: 'landing_page_view.resource_name, landing_page_view.unexpanded_final_url',
    served: true,
    toRow: ({ landingPageView }) => ({
      key: landingPageView.resourceName,
      name: landingPageView.unexpandedFinalUrl,
    }),
  },
  device: {
    from: 'customer',
    fields: 'segments.device',
    toRow: ({ segments }) => ({ key: segments.device, name: segments.device }),
  },
  network: {
    from: 'customer',
    fields: 'segments.ad_network_type',
    toRow: ({ segments }) => ({ key: segments.adNetworkType, name: segments.adNetworkType }),
  },
  conversion_action: {
    from: 'customer',
    fields:
      'segments.conversion_action, segments.conversion_action_name, segments.conversion_action_category',
    metrics: CONVERSION_METRICS,
    orderBy: 'metrics.all_conversions DESC',
    toRow: ({ segments }) => ({
      key: segments.conversionAction,
      name: segments.conversionActionName,
      parent: segments.conversionActionCategory,
    }),
  },
};

export function buildGaql({
  startDate,
  endDate,
  dimension,
  limit,
  campaignId,
  adGroupId,
}: AdsReportQuery) {
  const {
    from,
    fields,
    metrics = METRICS,
    served,
    orderBy = 'metrics.cost_micros DESC',
  } = REPORTS[dimension];
  const where = [
    `segments.date BETWEEN '${startDate}' AND '${endDate}'`,
    served && 'metrics.impressions > 0',
    campaignId && `campaign.id = ${campaignId}`,
    adGroupId && `ad_group.id = ${adGroupId}`,
  ].filter(Boolean);

  return `SELECT ${fields}, customer.currency_code, ${metrics} FROM ${from} WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ${limit}`;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }

  let account: { client_email: string; private_key: string };

  try {
    account = JSON.parse(process.env.GOOGLE_ADS_SERVICE_ACCOUNT || '');
  } catch {
    throw new AdsError('configuration', 'GOOGLE_ADS_SERVICE_ACCOUNT is not set to a JSON key', 500);
  }

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: createToken({ scope: SCOPE }, account.private_key, {
        algorithm: 'RS256',
        issuer: account.client_email,
        audience: TOKEN_URL,
        expiresIn: 3600,
      }),
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.access_token) {
    throw new AdsError(
      'authentication',
      `Google rejected the service account: ${data?.error_description ?? data?.error ?? res.status}`,
    );
  }

  // Renewed a minute early so a token cannot expire on its way to Google.
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  return cachedToken.value;
}

function toAdsError(status: number, body: any) {
  // searchStream wraps its errors in an array, like its results.
  const error = (Array.isArray(body) ? body.find(batch => batch.error) : body)?.error;
  const detail = error?.details?.flatMap((item: any) => item.errors ?? [])[0];
  const reasons = Object.values(detail?.errorCode ?? {});
  const code = reasons.includes('REQUESTED_METRICS_FOR_MANAGER')
    ? 'manager_account'
    : status === 401
      ? 'authentication'
      : status === 403
        ? 'permission'
        : 'upstream';

  return new AdsError(
    code,
    `Google Ads: ${detail?.message ?? error?.message ?? (status === 200 ? 'incomplete response' : status)}`,
  );
}

export async function getGoogleAdsReport(
  { accountId, loginCustomerId }: AdsConnection,
  query: AdsReportQuery,
): Promise<GoogleAdsData> {
  const res = await fetch(`${API_URL}/customers/${accountId}/googleAds:searchStream`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await getAccessToken()}`,
      'Content-Type': 'application/json',
      ...(loginCustomerId && { 'login-customer-id': loginCustomerId }),
    },
    body: JSON.stringify({ query: buildGaql(query) }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const body = await res.json().catch(() => null);

  // A stream can break off or report an error after its 200; neither may read as "no spend".
  if (!res.ok || !Array.isArray(body) || body.some(batch => batch.error)) {
    throw toAdsError(res.status, body);
  }

  const results: any[] = body.flatMap((batch: any) => batch.results ?? []);

  return {
    dimension: query.dimension,
    currencyCode: results[0]?.customer?.currencyCode ?? null,
    // Google leaves out zero values and sends 64-bit integers as strings.
    rows: results.map(({ metrics = {}, ...result }) =>
      createRow({
        ...REPORTS[query.dimension].toRow(result),
        cost: Number(metrics.costMicros ?? 0) / 1_000_000,
        clicks: Number(metrics.clicks ?? 0),
        impressions: Number(metrics.impressions ?? 0),
        conversions: metrics.conversions ?? 0,
        conversionsValue: metrics.conversionsValue ?? 0,
        allConversions: metrics.allConversions ?? 0,
        allConversionsValue: metrics.allConversionsValue ?? 0,
      }),
    ),
  };
}
