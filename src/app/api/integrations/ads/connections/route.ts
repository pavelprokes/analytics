import { z } from 'zod';
import { adsErrorResponse, getAdsConnections } from '@/lib/ads/connections';
import { parseRequest } from '@/lib/request';
import { json, unauthorized } from '@/lib/response';
import { canViewAuthenticatedWebsite } from '@/permissions';

const PROVIDER_NAMES = { google_ads: 'Google Ads', meta_ads: 'Meta Ads' };

export async function GET(request: Request) {
  const { auth, query, error } = await parseRequest(request, z.object({ websiteId: z.uuid() }));

  if (error) {
    return error();
  }

  if (!(await canViewAuthenticatedWebsite(auth, query.websiteId))) {
    return unauthorized();
  }

  try {
    return json(
      getAdsConnections(query.websiteId).map(({ id, provider, name, accountId }) => ({
        id,
        provider,
        name: name ?? PROVIDER_NAMES[provider],
        accountId,
      })),
    );
  } catch (e) {
    return adsErrorResponse(e);
  }
}
