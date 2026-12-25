import { z } from 'zod';
import { AdsError, adsErrorResponse, getAdsConnections } from '@/lib/ads/connections';
import { getGoogleAdsReport } from '@/lib/ads/google';
import { getMetaAdsReport } from '@/lib/ads/meta';
import { parseRequest } from '@/lib/request';
import { json, unauthorized } from '@/lib/response';
import { canViewAuthenticatedWebsite } from '@/permissions';

const id = z.string().regex(/^\d+$/).optional();

const schema = z.object({
  websiteId: z.uuid(),
  connectionId: z.string().optional(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  dimension: z.enum([
    'date',
    'campaign',
    'ad_group',
    'keyword',
    'search_term',
    'landing_page',
    'device',
    'network',
    'conversion_action',
  ]),
  limit: z.coerce.number().int().min(1).max(1000).default(10),
  campaignId: id,
  adGroupId: id,
});

/**
 * Serves the Ads page, which upstream only connects to Umami Cloud. The path is the one the page
 * already calls; the connection decides whether Google or Meta answers.
 */
export async function GET(request: Request) {
  const { auth, query, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  // Not canViewWebsite: a public share link must not reveal ad spend.
  if (!(await canViewAuthenticatedWebsite(auth, query.websiteId))) {
    return unauthorized();
  }

  try {
    const connections = getAdsConnections(query.websiteId);
    const connection = query.connectionId
      ? connections.find(item => item.id === query.connectionId)
      : connections[0];

    if (!connection) {
      throw new AdsError('not_connected', 'No ad account is connected to this website', 404);
    }

    return json(
      await (connection.provider === 'meta_ads'
        ? getMetaAdsReport(connection, query)
        : getGoogleAdsReport(connection, query)),
    );
  } catch (e) {
    return adsErrorResponse(e);
  }
}
