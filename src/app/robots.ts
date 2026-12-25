import type { MetadataRoute } from 'next';
import { SITE_ORIGIN } from '@/lib/site-origin';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_ORIGIN;
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/styleguide',
          '/v2',
        ],
      },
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
        disallow: [
          '/api/',
          '/styleguide',
          '/brand',
          '/v2',
        ],
      },
    ],
    sitemap: [
      `${baseUrl}/sitemap.xml`,
    ],
    host: baseUrl,
  };
}
