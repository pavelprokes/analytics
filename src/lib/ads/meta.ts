import type {
  GoogleAdsData,
  GoogleAdsDimension,
} from '@/components/hooks/queries/useGoogleAdsQuery';
import { type AdsConnection, AdsError, type AdsReportQuery, createRow } from './connections';

const API_URL = 'https://graph.facebook.com/v27.0';
const TIMEOUT = 20_000;
const PAGE_SIZE = 500;

/**
 * Meta reports every interaction as an "action", likes and link clicks included, and the same
 * purchase under several names. These are the totals per event that count as a conversion, as
 * listed in Meta's Ads Action Stats reference; omni_ spans website, app, offline and on-Facebook.
 */
const CONVERSION_ACTIONS = new Set([
  'lead',
  'omni_purchase',
  'omni_complete_registration',
  'contact_total',
  'schedule_total',
  'submit_application_total',
  'start_trial_total',
  'subscribe_total',
]);

/** Custom pixel events and custom conversions: listed, but not counted as conversions. */
const isCustomConversion = (type: string) =>
  type === 'offsite_conversion.fb_pixel_custom' || type.startsWith('offsite_conversion.custom.');

interface Report {
  params: Record<string, string>;
  fields?: string;
  toRow: (item: any) => Parameters<typeof createRow>[0];
}

/** Keywords, search terms and landing pages have no Meta counterpart. */
const REPORTS: Partial<Record<GoogleAdsDimension, Report>> = {
  date: {
    params: { time_increment: '1' },
    toRow: item => ({ key: item.date_start, name: item.date_start }),
  },
  campaign: {
    params: { level: 'campaign' },
    fields: 'campaign_id,campaign_name',
    toRow: item => ({ key: item.campaign_id, name: item.campaign_name }),
  },
  // An ad set is Meta's ad group.
  ad_group: {
    params: { level: 'adset' },
    fields: 'adset_id,adset_name,campaign_id,campaign_name',
    toRow: item => ({
      key: item.adset_id,
      name: item.adset_name,
      parent: item.campaign_name,
      parentKey: item.campaign_id,
    }),
  },
  device: {
    params: { breakdowns: 'device_platform' },
    toRow: item => ({ key: item.device_platform, name: item.device_platform }),
  },
  network: {
    params: { breakdowns: 'publisher_platform' },
    toRow: item => ({ key: item.publisher_platform, name: item.publisher_platform }),
  },
  conversion_action: { params: {}, toRow: () => ({}) },
};

type Action = { action_type: string; value: string };

function sumActions(actions: Action[] = [], includeCustom = false) {
  return actions.reduce(
    (sum, { action_type, value }) =>
      CONVERSION_ACTIONS.has(action_type) || (includeCustom && isCustomConversion(action_type))
        ? sum + Number(value)
        : sum,
    0,
  );
}

function toConversionRows({ actions = [], action_values = [] }: any) {
  const values = new Map(action_values.map((item: Action) => [item.action_type, item.value]));

  return actions
    .filter(
      ({ action_type }: Action) =>
        CONVERSION_ACTIONS.has(action_type) || isCustomConversion(action_type),
    )
    .map(({ action_type, value }: Action) => {
      const isConversion = CONVERSION_ACTIONS.has(action_type);
      const count = Number(value);
      const amount = Number(values.get(action_type) ?? 0);

      return createRow({
        key: action_type,
        name: action_type,
        conversions: isConversion ? count : 0,
        conversionsValue: isConversion ? amount : 0,
        allConversions: count,
        allConversionsValue: amount,
      });
    });
}

async function fetchInsights(accountId: string, params: Record<string, string>, limit: number) {
  const token = process.env.META_ADS_ACCESS_TOKEN;

  if (!token) {
    throw new AdsError('configuration', 'META_ADS_ACCESS_TOKEN is not set', 500);
  }

  const items: any[] = [];
  let after: string | undefined;

  do {
    const search = new URLSearchParams({
      ...params,
      limit: String(Math.min(PAGE_SIZE, limit)),
      ...(after && { after }),
    });
    const res = await fetch(`${API_URL}/act_${accountId}/insights?${search}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const body = await res.json().catch(() => null);

    // An unreadable body must not read as "no spend".
    if (!res.ok || !body?.data) {
      const { code, message } = body?.error ?? {};

      throw new AdsError(
        code === 190 ? 'authentication' : code === 10 || code === 200 ? 'permission' : 'upstream',
        `Meta: ${message ?? (res.ok ? 'incomplete response' : res.status)}`,
      );
    }

    items.push(...body.data);
    // Meta's ready-made `next` link carries the token, so only its cursor is used.
    after = body.paging?.next && body.paging.cursors?.after;
  } while (after && items.length < limit);

  return items.slice(0, limit);
}

export async function getMetaAdsReport(
  { accountId }: AdsConnection,
  { startDate, endDate, dimension, limit, campaignId }: AdsReportQuery,
): Promise<GoogleAdsData> {
  const report = REPORTS[dimension];

  if (!report) {
    return { dimension, currencyCode: null, rows: [] };
  }

  const fields = 'account_currency,spend,inline_link_clicks,impressions,actions,action_values';
  const items = await fetchInsights(
    accountId,
    {
      level: 'account',
      ...report.params,
      fields: report.fields ? `${report.fields},${fields}` : fields,
      time_range: JSON.stringify({ since: startDate, until: endDate }),
      ...(dimension !== 'date' && { sort: 'spend_descending' }),
      ...(campaignId && {
        filtering: JSON.stringify([{ field: 'campaign.id', operator: 'IN', value: [campaignId] }]),
      }),
    },
    limit,
  );

  return {
    dimension,
    currencyCode: items[0]?.account_currency ?? null,
    rows:
      dimension === 'conversion_action'
        ? items.flatMap(toConversionRows)
        : items.map(item =>
            createRow({
              ...report.toRow(item),
              cost: Number(item.spend ?? 0),
              // Clicks through to a link. Meta's plain "clicks" also counts likes and profile taps.
              clicks: Number(item.inline_link_clicks ?? 0),
              impressions: Number(item.impressions ?? 0),
              conversions: sumActions(item.actions),
              conversionsValue: sumActions(item.action_values),
              allConversions: sumActions(item.actions, true),
              allConversionsValue: sumActions(item.action_values, true),
            }),
          ),
  };
}
