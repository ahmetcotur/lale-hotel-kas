import { assetUrl } from './routes.js';

export const homeHeroName = 'kas-kiyi-drone';
export const homeHeroSizes = '100vw';
export const homeHeroSrcSet = [800, 1280, 1920]
  .map(width => assetUrl('/assets/photos/kas-kiyi-drone-fast-' + width + '.webp') + ' ' + width + 'w')
  .join(', ');
