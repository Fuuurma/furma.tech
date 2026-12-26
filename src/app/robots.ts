import type { MetadataRoute } from 'next';
import { getSiteOrigin } from '@/lib/site-origin';

/**
 * Robots.txt for Furma.tech
 * Controls search engine crawling
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteOrigin();
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Disallow admin/internal paths if they exist
        disallow: [
          '/api/',
          '/styleguide',
          '/v2',
        ],
      },
      // Be more restrictive with AI crawlers
      {
        userAgent: [
          'AI2Bot',
          'Ai2Bot-Dolma',
          'aiHitBot',
          'Amazonbot',
          'anthropic-ai',
          'Applebot',
          'Applebot-Extended',
          'Bytespider',
          'CCBot',
          'ChatGPT-User',
          'Claude-Web',
          'ClaudeBot',
          'cohere-ai',
          'Diffbot',
          'FacebookBot',
          'FriendlyCrawler',
          'Google-Extended',
          'GoogleOther',
          'GoogleOther-Image',
          'GoogleOther-Video',
          'GPTBot',
          'iaskspider/2.0',
          'ICC-Crawler',
          'ImagesiftBot',
          'img2dataset',
          'ISSCyberRiskCrawler',
          'Kangaroo Bot',
          'Meta-ExternalAgent',
          'Meta-ExternalFetcher',
          'OAI-SearchBot',
          'omgili',
          'omgilibot',
          'PanguBot',
          'PerplexityBot',
          'PetalBot',
          'Scrapy',
          'Sidetrade indexer bot',
          'Timpibot',
          'VelenPublicWebCrawler',
          'Webzio-Extended',
          'YouBot',
        ],
        // Allow AI bots but with restrictions
        disallow: [
          '/api/',
          '/styleguide',
          '/brand',
          '/v2',
        ],
      },
    ],
    ...(baseUrl === null
      ? {}
      : {
          sitemap: [
            `${baseUrl}/sitemap.xml`,
          ],
          host: baseUrl,
        }),
  };
}
