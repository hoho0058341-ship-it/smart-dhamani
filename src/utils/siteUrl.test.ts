import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveSiteBaseUrl, publishedSiteFallback } from './siteUrl';

test('derives base from current origin and subpath', () => {
  assert.equal(
    deriveSiteBaseUrl({
      protocol: 'https:',
      hostname: 'example.github.io',
      origin: 'https://example.github.io',
      pathname: '/smart-dhamani/',
    }),
    'https://example.github.io/smart-dhamani/'
  );
  assert.equal(
    deriveSiteBaseUrl({
      protocol: 'https:',
      hostname: 'dhamani.example.com',
      origin: 'https://dhamani.example.com',
      pathname: '/index.html',
    }),
    'https://dhamani.example.com/'
  );
});

test('native/local origins fall back to the published site', () => {
  const fallback = publishedSiteFallback();
  assert.ok(fallback.endsWith('/smart-dhamani/'));
  assert.equal(
    deriveSiteBaseUrl({
      protocol: 'https:',
      hostname: 'localhost',
      origin: 'https://localhost',
      pathname: '/',
    }),
    fallback
  );
  assert.equal(deriveSiteBaseUrl(null), fallback);
});
