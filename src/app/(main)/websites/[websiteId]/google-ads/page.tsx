import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GoogleAdsPage } from './GoogleAdsPage';

export default async function Page({ params }: { params: Promise<{ websiteId: string }> }) {
  // Served by Umami Cloud, or by this instance once ADS_CONNECTIONS is set.
  if (!process.env.cloudMode && !process.env.ADS_CONNECTIONS) {
    notFound();
  }

  const { websiteId } = await params;

  return <GoogleAdsPage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Ads',
};
