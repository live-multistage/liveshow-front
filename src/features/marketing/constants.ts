import { config } from '@/config';
import type { OrganizerSegment } from '@/features/organizations/types/organization.types';

export const ORGANIZATION_APPLY_PATH = '/be-partner/apply';

/** `segment` is the kind of event picked on /be-partner; the application form opens with it marked. */
export function organizerCtaHref(isLoggedIn: boolean, segment?: OrganizerSegment): string {
  const apply = segment ? `${ORGANIZATION_APPLY_PATH}?segment=${segment}` : ORGANIZATION_APPLY_PATH;
  if (isLoggedIn) return apply;
  return `/register?redirect=${encodeURIComponent(apply)}`;
}

// The Ads Manager is a separate app (live-show-ads); config.adsManagerUrl
// already carries its base URL (NEXT_PUBLIC_ADS_MANAGER_URL, defaulting to
// https://ads.showon.io in production). Advertiser signup/login live there,
// not in this app, so the /be-advertiser CTAs are plain external links.
export const ADS_SIGNUP_URL = `${config.adsManagerUrl}/signup`;
export const ADS_LOGIN_URL = `${config.adsManagerUrl}/login`;
