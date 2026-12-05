const DIRECT = { source: 'direct', medium: '', campaign: '' };
export const VISITOR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function clean(value, limit) {
  if (typeof value !== 'string') return '';
  const name = value.trim().toLowerCase();
  return name.length <= limit && /^[a-z0-9][a-z0-9_. -]*$/.test(name) && !/\d{10,}/.test(name) ? name : '';
}

export function trafficCampaign(input) {
  return {
    source: clean(input?.source, 40) || DIRECT.source,
    medium: clean(input?.medium, 40),
    campaign: clean(input?.campaign, 80),
  };
}

export function trafficFromQuery(query) {
  const source = query.get('utm_source');
  const medium = query.get('utm_medium');
  const campaign = query.get('utm_campaign');
  const googleAd = ['gclid', 'gbraid', 'wbraid'].some(key => query.has(key));
  if (!source && !medium && !campaign && !googleAd) return null;
  return trafficCampaign({
    source: source || (googleAd ? 'google' : 'tagged'),
    medium: medium || (googleAd ? 'cpc' : ''),
    campaign,
  });
}

export function getBrowserCampaign() {
  if (typeof window === 'undefined' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return null;
  const campaign = trafficFromQuery(new URLSearchParams(window.location.search));
  try {
    if (campaign) window.sessionStorage.setItem('pk_campaign', JSON.stringify(campaign));
    return campaign || trafficCampaign(JSON.parse(window.sessionStorage.getItem('pk_campaign') || 'null'));
  } catch {
    return campaign || DIRECT;
  }
}
