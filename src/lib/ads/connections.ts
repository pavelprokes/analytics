import { z } from 'zod';
import type {
  GoogleAdsDimension,
  GoogleAdsRow,
} from '@/components/hooks/queries/useGoogleAdsQuery';
import { serverError } from '@/lib/response';

/** Digits only, so IDs copied as 123-456-7890 or act_123 work and never reach a query raw. */
const accountId = z
  .string()
  .transform(value => value.replace(/^act_|[-\s]/g, ''))
  .pipe(z.string().regex(/^\d+$/));

const connectionsSchema = z.array(
  z.object({
    websiteId: z.uuid(),
    provider: z.enum(['google_ads', 'meta_ads']),
    accountId,
    name: z.string().optional(),
    /** The Google Ads manager account to go through, when access is granted there. */
    loginCustomerId: accountId.optional(),
  }),
);

export type AdsConnection = z.infer<typeof connectionsSchema>[number] & { id: string };

export interface AdsReportQuery {
  startDate: string;
  endDate: string;
  dimension: GoogleAdsDimension;
  limit: number;
  campaignId?: string;
  adGroupId?: string;
}

export class AdsError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}

/**
 * The ad accounts of a website, from ADS_CONNECTIONS. They live in the environment rather than
 * in a table so the fork adds no migration of its own next to the upstream ones.
 */
export function getAdsConnections(websiteId: string): AdsConnection[] {
  let connections: z.infer<typeof connectionsSchema>;

  try {
    connections = connectionsSchema.parse(JSON.parse(process.env.ADS_CONNECTIONS || '[]'));
  } catch (e) {
    const reason = e instanceof z.ZodError ? z.prettifyError(e) : 'it is not valid JSON';
    throw new AdsError('configuration', `ADS_CONNECTIONS cannot be read: ${reason}`, 500);
  }

  return connections
    .filter(connection => connection.websiteId === websiteId)
    .map(connection => ({ ...connection, id: `${connection.provider}-${connection.accountId}` }));
}

export function createRow(values: Partial<GoogleAdsRow>): GoogleAdsRow {
  return {
    key: '',
    name: '',
    parent: null,
    parentKey: null,
    matchType: null,
    status: null,
    type: null,
    cost: 0,
    clicks: 0,
    impressions: 0,
    conversions: 0,
    conversionsValue: 0,
    allConversions: 0,
    allConversionsValue: 0,
    ...values,
  };
}

export function adsErrorResponse(e: unknown) {
  if (!(e instanceof AdsError)) {
    return serverError(e);
  }

  const { code, message, status } = e;

  return Response.json({ error: { code, message, status } }, { status });
}
