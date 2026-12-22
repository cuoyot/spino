// Static campaign names group translations without collecting visitor identifiers.
export const listing = 'https://play.google.com/store/apps/details?id=com.miguecoll.spino';
export const appleListing = 'https://apps.apple.com/app/id6828008840';
export const arcadeListing = listing + '.sightreadergame';

function playLink(listingUrl, campaign) {
  const url = new URL(listingUrl);
  url.searchParams.set('referrer', new URLSearchParams({
    utm_source: 'spinoapp.com', utm_medium: 'referral', utm_campaign: campaign,
  }).toString());
  return url.href;
}

export function storeLinks(source) {
  const campaign = 'spino_' + source;
  return {
    playStore: playLink(listing, campaign),
    // Keep the provider token from SPino's App Store Connect campaign link.
    appStore: `https://apps.apple.com/app/apple-store/id6828008840?pt=129697450&ct=${campaign}&mt=8`,
  };
}

export const {playStore, appStore} = storeLinks('web');
export const arcadePlayStore = playLink(arcadeListing, 'spino_web');
