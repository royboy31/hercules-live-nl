/**
 * Hercules Edge Router
 *
 * Routes traffic between Astro (static) and WordPress (dynamic) origins
 * on the same domain for seamless cookie/session sharing.
 */

import { PRODUCT_SLUG_REDIRECTS, COLLECTION_SLUG_REDIRECTS, POST_SLUG_REDIRECTS } from './slug-redirects';

interface Env {
  ASTRO_ORIGIN: string;
  WORDPRESS_ORIGIN: string;
  PRODUCT_SYNC_WORKER_URL: string;
  ORIGIN_RESOLVE_HOST?: string;
}

// Paths that should NEVER be cached (dynamic/personalized)
const NO_CACHE_PATHS = [
  '/cart',
  '/checkout',
  '/winkelwagen',
  '/afrekenen',
  '/bestelling-ontvangen',
  '/thank-you',
  '/bedankt',
  '/mijn-account',
  '/offerte-generator',
  '/wp-admin',
  '/wp-login.php',
  '/wp-json',
  '/wc-api',
];

// Paths that should go to WordPress
const WORDPRESS_PATHS = [
  // Shop & Cart & Checkout (Dutch slugs - NL site)
  '/cart',
  '/checkout',
  '/winkelwagen',
  '/afrekenen',              // WooCommerce checkout page (NL)
  '/bestelling-ontvangen',   // order received page (NL)
  '/thank-you',
  '/bedankt',

  // Account (Dutch slug only - /my-account redirects to /mijn-account)
  '/mijn-account',

  // WordPress Core
  '/wp-admin',
  '/wp-json',
  '/wc-api',
  '/wp-login.php',
  '/wp-cron.php',
  '/?wc-ajax',
  '/wp-content/uploads',
  '/wp-content/plugins',
  '/wp-content/themes',
  '/wp-content/cache',
  '/wp-includes',

  // Product purchase (WordPress for add-to-cart functionality)
  '/buy',  // Astro links here for actual purchase - routes to WordPress /products/

  // Quote page (served by WordPress)
  '/offerte-generator',
];

// Paths that should always go to Astro - Dutch
const ASTRO_PATHS = [
  '/',
  '/winkel',             // Shop index page (Astro)
  '/collections',
  '/blogs/news',
  '/products',           // Product detail pages (Astro version)
  '/verlanglijst',       // Wishlist page (localStorage-based, no WordPress)
];

// 301s onto the Dutch URL structure, matched on the path without its trailing slash:
// English and French page slugs the site inherited, and the Shopify NL store's pages that
// have ranking history. Product and collection handles from Shopify that kept their name
// need no entry; the ones that changed are listed here.
const PAGE_REDIRECTS: Record<string, string> = {
  // English
  '/quote-generator': '/offerte-generator/',
  '/about': '/over-ons/',
  '/about-us': '/over-ons/',
  '/contact-us': '/contact/',
  '/wishlist': '/verlanglijst/',
  '/deliveries-and-returns': '/levering-en-retour/',
  '/delivery-and-returns': '/levering-en-retour/',
  '/payment-methods': '/betaalmethoden/',
  '/legal-notice': '/juridische-informatie/',
  '/terms-of-service': '/algemene-voorwaarden/',
  '/terms-and-conditions': '/algemene-voorwaarden/',
  '/privacy-policy': '/privacy-en-cookiebeleid/',
  '/my-account': '/mijn-account/',
  '/collections/football-scarves': '/collections/voetbalsjaals-bedrukken/',
  '/collections/fan-items': '/collections/supportersartikelen/',
  '/collections/basketball': '/collections/basketbal/',
  '/collections/teamwear': '/collections/sportshirts-bedrukken/',
  // French (inherited from the FR site this one was cloned from)
  '/panier': '/winkelwagen/',
  '/paiement': '/afrekenen/',
  '/mon-compte': '/mijn-account/',
  '/generateur-de-devis': '/offerte-generator/',
  '/merci': '/bedankt/',
  '/a-propos': '/over-ons/',
  '/notre-equipe': '/ons-team/',
  '/contactez-nous': '/contact/',
  '/boutique': '/winkel/',
  '/boutique-2': '/winkel/',
  '/boutique-new': '/winkel/',
  '/liste-de-souhaits': '/verlanglijst/',
  '/conditions-generales-de-vente': '/algemene-voorwaarden/',
  '/conditions-generales-dutilisation': '/algemene-voorwaarden/',
  '/politique-de-confidentialite': '/privacy-en-cookiebeleid/',
  '/politique-de-confidentialite-et-de-cookies': '/privacy-en-cookiebeleid/',
  '/mentions-legales': '/juridische-informatie/',
  '/moyens-de-paiement': '/betaalmethoden/',
  '/livraisons-et-retours': '/levering-en-retour/',
  '/pages/livraisons-et-retours': '/levering-en-retour/',
  // Shopify NL store. Everything below was verified against the live storefront on
  // 2026-10-09: its sitemap (77 URLs), a link crawl, and the Wayback CDX index for URLs
  // Google may still hold after a page was deleted. 58 of 59 product handles, all 6
  // collection handles and 1 of 5 article handles carried over unchanged, so only the
  // exceptions are listed here - the rest resolve on their own.
  '/pages/contact': '/contact/',
  '/pages/over-ons': '/over-ons/',
  '/pages/betaalmogelijkheden': '/betaalmethoden/',
  '/blogs/mutsen': '/blogs/news/',
  '/collections/all': '/winkel/',
  '/collections': '/winkel/',
  '/search': '/winkel/',
  '/products/sporttas-1': '/products/sporttas-op-maat/',

  // The five Shopify policy pages. All answered 200 and none is disallowed in the store's
  // robots.txt, so all five are crawlable and have to land somewhere. Dutch h1s read
  // Wettelijke kennisgeving / Privacybeleid / Verzendbeleid / Algemene voorwaarden /
  // Terugbetalingsbeleid; shipping and refund both belong to one page here.
  '/policies/legal-notice': '/juridische-informatie/',
  '/policies/privacy-policy': '/privacy-en-cookiebeleid/',
  '/policies/shipping-policy': '/levering-en-retour/',
  '/policies/terms-of-service': '/algemene-voorwaarden/',
  '/policies/refund-policy': '/levering-en-retour/',
  '/policies': '/juridische-informatie/',

  // The four Shopify articles with no Dutch counterpart, matched on what each one argues
  // rather than on its handle. The last two are commercial-intent posts ("how to get a
  // scarf printed", "scarf with your logo for the trade fair") and the closest thing we
  // publish is the product page they were written to sell, not another article.
  '/blogs/news/eigen-sjaal-ontwerpen-gebruik-deze-5-tips': '/blogs/news/een-gebreide-sjaal-ontwerpen-wat-u-moet-weten/',
  '/blogs/news/gepersonaliseerde-sjaals-om-je-eigen-club-te-promoten': '/blogs/news/hoe-kom-ik-aan-sjaals-op-maat-voor-mijn-voetbalclub/',
  '/blogs/news/sjaal-laten-bedrukken-zo-werkt-het': '/collections/sjaals-bedrukken/',
  '/blogs/news/sjaal-met-eigen-logo-voor-de-beurs': '/products/bedrukte-business-sjaals/',

  // Products Shopify dropped before the migration: they are in the Wayback index but 404 on
  // the live store today, so most have aged out of the index already. Cheap to catch anyway.
  '/products/bedrukte-douchegel': '/collections/geschenken/',
  '/products/deluxe-vaan': '/products/groot-vaantje-op-maat/',
  '/products/geweven-vaantjes': '/collections/vaantjes-bedrukken/',
  '/products/mini-sjaals': '/collections/sjaals-bedrukken/',
  '/products/sjaals-met-muts-en-zakken': '/collections/sjaals-bedrukken/',

  // Shopify customer endpoints. robots.txt disallows them so they should not be indexed,
  // but they are linked from old order e-mails.
  '/account': '/mijn-account/',
  '/account/login': '/mijn-account/',
  '/account/register': '/mijn-account/',
};

// Obsolete Shopify-era / product-recommendation / attribute params that only spawn duplicate
// crawl URLs. Allowlist by design: a param not named here is passed through untouched, so
// search (?s=), pagination, sorting, nonces and payment-gateway returns keep working.
//
// utm_* is deliberately NOT stripped. Analytics reads campaign tags off the landing URL, so
// redirecting them away loses attribution for that visit. Cloudflare already normalises utm_*
// (and gclid/fbclid/mc_eid) out of the cache key upstream of this Worker, so those URLs are
// deduplicated before we ever see them and the page's canonical tag handles the rest.
const STRIP_PARAMS = new Set([
  'variant',
  'country',
  'currency',
  'pr_prod_strat',
  'pr_rec_id',
  'pr_rec_pid',
  'pr_ref_pid',
  'pr_seq',
]);

function shouldStripParam(key: string): boolean {
  // filter.* and sort_by are Shopify's collection faceting. Its own robots.txt disallows the
  // multi-filter and sort_by forms, so they carry no ranking to preserve, and nothing here
  // reads them - left on they would just mint duplicate URLs for every collection.
  return (
    STRIP_PARAMS.has(key) ||
    key.startsWith('attribute_pa_') ||
    key.startsWith('filter.') ||
    key === 'sort_by'
  );
}

// A last segment with a file extension means an asset, whose query is load-bearing
// (cache-busters like /images/badge.svg?v=20260224 must survive verbatim).
function hasFileExtension(pathname: string): boolean {
  const lastSegment = pathname.split('/').pop() || '';
  return /\.[a-z0-9]+$/i.test(lastSegment);
}

function shouldBypassCache(pathname: string, search: string): boolean {
  // WC AJAX should never be cached
  if (search.includes('wc-ajax')) {
    return true;
  }

  // Check no-cache paths
  for (const path of NO_CACHE_PATHS) {
    if (pathname === path || pathname.startsWith(path + '/')) {
      return true;
    }
  }

  return false;
}

function shouldRouteToWordPress(pathname: string, search: string): boolean {
  // Check for WooCommerce AJAX calls
  if (search.includes('wc-ajax')) {
    return true;
  }

  // Check WordPress paths
  for (const wpPath of WORDPRESS_PATHS) {
    if (pathname === wpPath || pathname.startsWith(wpPath + '/') || pathname.startsWith(wpPath + '?')) {
      return true;
    }
  }

  // Check for WordPress file extensions
  if (pathname.endsWith('.php')) {
    return true;
  }

  return false;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, search } = url;

    // The temporary hostname on the FR zone hands over to the real staging host on the .nl zone:
    // one 301, path + query preserved. Keep this until the nl. route and A record are removed.
    if (url.hostname === 'nl.hercules-merchandising.fr') {
      return Response.redirect(`https://staging.hercules-merchandise.nl${pathname}${search}`, 301);
    }

    // www -> apex, one 301, path and query untouched. The Shopify store canonicalises to
    // www, so that is the form Google has indexed and the form old links carry, but this
    // site is built for the bare apex: its sitemap and every canonical tag say
    // hercules-merchandise.nl, and FR, DE and UK all run there too. The rules below then
    // run against the apex, so a legacy Shopify path costs one extra hop and no more.
    if (url.hostname === 'www.hercules-merchandise.nl') {
      return Response.redirect(`https://hercules-merchandise.nl${pathname}${search}`, 301);
    }

    // Staging: block all search engine indexing
    if (url.hostname.startsWith('staging.')) {
      if (pathname === '/robots.txt') {
        return new Response('User-Agent: *\nDisallow: /\n', {
          headers: { 'Content-Type': 'text/plain' },
        });
      }
    }

    // 301s onto the Dutch URL structure (see PAGE_REDIRECTS)
    const redirectTarget = PAGE_REDIRECTS[pathname.replace(/\/+$/, '') || '/'];
    if (redirectTarget) {
      return Response.redirect(new URL(redirectTarget + search, url.origin).toString(), 301);
    }

    // Shopify Atom feeds: /blogs/news.atom, /blogs/mutsen.atom, /collections/<handle>.atom.
    // Nothing here speaks Atom, so send each one to its own HTML page rather than to a
    // generic 404 - and run the result back through PAGE_REDIRECTS, because /blogs/mutsen
    // is itself a redirect (that blog no longer exists).
    if (pathname.endsWith('.atom')) {
      const base = pathname.slice(0, -'.atom'.length);
      const mapped = PAGE_REDIRECTS[base] || `${base}/`;
      return Response.redirect(new URL(mapped + search, url.origin).toString(), 301);
    }

    // Shopify also served every product under /collections/<handle>/products/<slug>. The
    // live store 301s those to the canonical /products/<slug> itself, so Google should be
    // holding the short form - but a crawler that learned the long one from an old page
    // would otherwise land on a 404, and the Worker is the only thing that still sees it.
    const nestedProduct = pathname.match(/^\/collections\/[^/]+\/products\/([^/]+)\/?$/);
    if (nestedProduct) {
      const handle = nestedProduct[1];
      const target =
        PAGE_REDIRECTS[`/products/${handle}`] ||
        (PRODUCT_SLUG_REDIRECTS[handle] ? `/products/${PRODUCT_SLUG_REDIRECTS[handle]}/` : `/products/${handle}/`);
      return Response.redirect(new URL(target + search, url.origin).toString(), 301);
    }

    // French product/collection slugs (see slug-redirects.ts) -> the Dutch slug
    const slugMatch = pathname.match(/^\/(products|collections)\/([^/]+)\/?$/);
    if (slugMatch) {
      const table = slugMatch[1] === 'products' ? PRODUCT_SLUG_REDIRECTS : COLLECTION_SLUG_REDIRECTS;
      const nlSlug = table[slugMatch[2]];
      if (nlSlug) {
        return Response.redirect(new URL(`/${slugMatch[1]}/${nlSlug}/${search}`, url.origin).toString(), 301);
      }
    }

    // French blog post slugs (see slug-redirects.ts) -> the Dutch slug
    const postMatch = pathname.match(/^\/blogs\/news\/([^/]+)\/?$/);
    if (postMatch) {
      const nlPostSlug = POST_SLUG_REDIRECTS[postMatch[1]];
      if (nlPostSlug) {
        return Response.redirect(new URL(`/blogs/news/${nlPostSlug}/${search}`, url.origin).toString(), 301);
      }
    }

    // Debug endpoint to check what cookies Edge Router receives
    if (pathname === '/_edge-debug') {
      const cookieHeader = request.headers.get('Cookie') || '';
      return new Response(JSON.stringify({
        cookies_received: cookieHeader,
        headers: Object.fromEntries(request.headers.entries()),
      }, null, 2), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      });
    }

    // ============================================
    // PRODUCT IMAGE PROXY — serve Worker images from same origin to eliminate
    // cross-origin overhead (DNS + TCP + TLS) for LCP on collection/product pages
    // ============================================
    if (pathname.startsWith('/product-image/')) {
      // /product-image/{slug} → Worker /image/{slug}
      // /product-image/{slug}/{index} → Worker /image/{slug}/{index}
      // /product-image/{slug}?size=thumb → Worker /image/{slug}?size=thumb
      const imagePath = pathname.replace('/product-image/', '/image/');
      const workerUrl = `${env.PRODUCT_SYNC_WORKER_URL}${imagePath}${search}`;

      const cache = caches.default;
      const cacheKey = new Request(url.toString(), request);
      const cachedResponse = await cache.match(cacheKey);

      if (cachedResponse) {
        return cachedResponse;
      }

      const imageResponse = await fetch(workerUrl, {
        headers: { 'Accept': request.headers.get('Accept') || 'image/webp,image/*,*/*' },
      });

      if (!imageResponse.ok) {
        return new Response('Image not found', { status: 404 });
      }

      const response = new Response(imageResponse.body, {
        headers: {
          'Content-Type': imageResponse.headers.get('Content-Type') || 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*',
          'X-Edge-Router': 'hercules',
          'X-Image-Proxy': 'true',
        },
      });

      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }

    // ============================================
    // THIRD-PARTY SCRIPT PROXY - Cache with proper headers
    // ============================================
    if (pathname.startsWith('/cached-scripts/')) {
      const SCRIPT_MAP: Record<string, { url: string; maxAge: number; contentType: string }> = {
        '/cached-scripts/clarity.js': {
          url: 'https://www.clarity.ms/tag/pc87sb9mdj',
          maxAge: 604800, // 7 days
          contentType: 'application/javascript',
        },
        '/cached-scripts/trustindex-loader.js': {
          url: 'https://cdn.trustindex.io/loader.js?cb5ae3e497fe7730a8269155c1e',
          maxAge: 86400, // 1 day
          contentType: 'application/javascript',
        },
        '/cached-scripts/clickcease-stat.js': {
          url: 'https://www.clickcease.com/monitor/stat.js',
          maxAge: 86400, // 1 day
          contentType: 'application/javascript',
        },
        '/cached-scripts/cf-beacon.js': {
          url: 'https://static.cloudflareinsights.com/beacon.min.js/vcd15cbe7772f49c399c6a5babf22c1241717689176015',
          maxAge: 604800, // 7 days
          contentType: 'application/javascript',
        },
      };

      const scriptConfig = SCRIPT_MAP[pathname];
      if (scriptConfig) {
        // Check Cloudflare cache first
        const cache = caches.default;
        const cacheKey = new Request(url.toString(), request);
        let cachedResponse = await cache.match(cacheKey);

        if (cachedResponse) {
          return cachedResponse;
        }

        // Fetch from origin
        const originResponse = await fetch(scriptConfig.url, {
          headers: { 'User-Agent': request.headers.get('User-Agent') || '' },
        });

        if (!originResponse.ok) {
          return new Response('Script not available', { status: 502 });
        }

        const scriptBody = await originResponse.text();
        const response = new Response(scriptBody, {
          headers: {
            'Content-Type': scriptConfig.contentType,
            'Cache-Control': `public, max-age=${scriptConfig.maxAge}, stale-while-revalidate=${scriptConfig.maxAge * 2}`,
            'Access-Control-Allow-Origin': '*',
            'X-Proxied-From': scriptConfig.url,
          },
        });

        // Store in Cloudflare edge cache
        ctx.waitUntil(cache.put(cacheKey, response.clone()));

        return response;
      }
    }

    // ============================================
    // 301 REDIRECTS - Old/alternate URLs to FR URL structure
    // ============================================

    // Sitemap: send legacy/alternate sitemap paths straight to the canonical index.
    // Astro's `redirects` config can't do this on its own — trailingSlash:'always'
    // turns /sitemap.xml into 308 -> /sitemap.xml/ -> an HTML meta-refresh page,
    // and crawlers shouldn't have to follow a meta-refresh to find a sitemap.
    // Exact matches only, so /sitemap-index.xml and /sitemap-0.xml pass through.
    if (pathname === '/sitemap.xml' || pathname === '/sitemap.xml/' ||
        pathname === '/sitemap_index.xml' || pathname === '/sitemap_index.xml/') {
      return Response.redirect(new URL('/sitemap-index.xml', url.origin).toString(), 301);
    }

    // /blog, /blogs -> /blogs/news/ (FR blog)
    if (pathname === '/blog' || pathname === '/blog/' || pathname === '/blogs' || pathname === '/blogs/') {
      return Response.redirect(new URL('/blogs/news/', url.origin).toString(), 301);
    }

    // /blogs/fr -> /blogs/news/ (old blog path)
    if (pathname === '/blogs/fr' || pathname === '/blogs/fr/') {
      return Response.redirect(new URL('/blogs/news/', url.origin).toString(), 301);
    }
    if (pathname.startsWith('/blogs/fr/')) {
      const slug = pathname.replace('/blogs/fr/', '').replace(/\/+$/, '');
      return Response.redirect(new URL(`/blogs/news/${slug}/`, url.origin).toString(), 301);
    }

    // /product-category/* -> /collections/* (WooCommerce default category URL)
    if (pathname === '/product-category' || pathname === '/product-category/') {
      return Response.redirect(new URL('/collections/', url.origin).toString(), 301);
    }
    if (pathname.startsWith('/product-category/')) {
      const slug = pathname.replace('/product-category/', '').replace(/\/+$/, '');
      return Response.redirect(new URL(`/collections/${slug}/`, url.origin).toString(), 301);
    }

    // /product/* -> /products/* (WooCommerce default product URL - singular)
    if (pathname.startsWith('/product/') && !pathname.startsWith('/product-category/')) {
      const slug = pathname.replace('/product/', '').replace(/\/+$/, '');
      return Response.redirect(new URL(`/products/${slug}/`, url.origin).toString(), 301);
    }

    // /category/* -> /collections/*
    if (pathname === '/category' || pathname === '/category/') {
      return Response.redirect(new URL('/collections/', url.origin).toString(), 301);
    }
    if (pathname.startsWith('/category/')) {
      const slug = pathname.replace('/category/', '').replace(/\/+$/, '');
      return Response.redirect(new URL(`/collections/${slug}/`, url.origin).toString(), 301);
    }

    // Old page/collection slugs: see PAGE_REDIRECTS, handled at the top
    if (pathname === '/blogs/news/category/blogs' || pathname === '/blogs/news/category/blogs/') {
      return Response.redirect(new URL('/blogs/news/', url.origin).toString(), 301);
    }

    // Handle CORS preflight for API requests
    if (request.method === 'OPTIONS' && pathname.startsWith('/wp-json/')) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': url.origin,
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-WP-Nonce',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    // ============================================
    // CANONICALIZE - drop obsolete params so crawlers see one URL per page
    // ============================================
    // Sits after the 301s above on purpose: /product/x?variant=1 is already rewritten to
    // /products/x/ by those, so stripping first would only add a second hop.
    // Guarded three ways, because this runs in front of WooCommerce:
    //   - GET/HEAD only        — never rewrite a form POST out from under Woo
    //   - not WordPress-routed — cart/checkout/account/wc-ajax/wp-*/buy keep their query
    //   - not an asset         — ?v= cache-busters on .svg/.js/... must survive
    // Only allowlisted params are removed; anything unrecognised is left alone.
    if (
      (request.method === 'GET' || request.method === 'HEAD') &&
      !shouldRouteToWordPress(pathname, search) &&
      !hasFileExtension(pathname)
    ) {
      const cleanParams = new URLSearchParams(url.search);
      let didStrip = false;

      for (const key of [...cleanParams.keys()]) {
        if (shouldStripParam(key)) {
          cleanParams.delete(key);
          didStrip = true;
        }
      }

      if (didStrip) {
        // Land on the canonical trailing-slash form in the same hop, so a stripped URL
        // doesn't then bounce through Astro's trailingSlash:'always' 308.
        const canonicalPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
        const target = new URL(canonicalPath, url.origin);
        target.search = cleanParams.toString();
        return Response.redirect(target.toString(), 301);
      }
    }

    // Determine which origin to use
    const isWordPress = shouldRouteToWordPress(pathname, search);
    const bypassCache = shouldBypassCache(pathname, search);
    const origin = isWordPress ? env.WORDPRESS_ORIGIN : env.ASTRO_ORIGIN;

    // Check if this is a product page and if the product is missive-only (hidden from website)
    const productMatch = pathname.match(/^\/products\/([^/]+)\/?$/);
    if (productMatch && !isWordPress) {
      const productSlug = productMatch[1];
      try {
        // Use exclude_missive=true - returns 404 for missive-only products
        const checkUrl = `${env.PRODUCT_SYNC_WORKER_URL}/product/${productSlug}?exclude_missive=true`;
        const checkResp = await fetch(checkUrl);
        if (!checkResp.ok) {
          // Product is missive-only or not found - return 404
          return new Response('<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0;url=/404/"><title>Pagina niet gevonden</title></head><body><p>Product niet gevonden</p></body></html>', {
            status: 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
          });
        }
      } catch (e) {
        // On error, allow request to proceed (fail open)
        console.error('Missive-only check failed:', e);
      }
    }

    // Rewrite /buy/ to /products/ for WordPress (product purchase flow)
    let targetPath = pathname;
    if (isWordPress && pathname.startsWith('/buy/')) {
      targetPath = pathname.replace('/buy/', '/products/');
    }

    // Build target URL
    const targetUrl = new URL(targetPath + search, origin);

    // Clone headers and adjust Host
    const headers = new Headers(request.headers);
    const targetHost = new URL(origin).host;
    headers.set('Host', targetHost);

    // Forward the original host for WordPress to use in redirects
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', url.protocol.replace(':', ''));

    // APO strips cookies - send them via custom header as backup
    // WordPress mu-plugin will read from X-Edge-Cookies if Cookie header is missing WC session
    const originalCookies = request.headers.get('Cookie') || '';
    if (originalCookies && isWordPress) {
      headers.set('X-Edge-Cookies', originalCookies);
    }

    // Create the proxied request
    // Note: GET/HEAD requests cannot have a body in the Workers runtime.
    // Some clients (e.g. Exact Online) send GET with Content-Length: 0, which
    // causes a TypeError if we pass request.body through.
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const proxyRequest = new Request(targetUrl.toString(), {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual', // Handle redirects ourselves
    });

    // Debug: Log what cookies we're sending to the origin
    const cookiesSent = headers.get('Cookie') || 'NONE';

    try {
      // For WordPress requests, bypass Cloudflare's edge to preserve cookies
      // APO strips WooCommerce session cookies - direct to origin bypasses this
      //
      // Cookie-sensitive WordPress pages (NO_CACHE_PATHS: wp-login, cart, checkout,
      // account...) must NOT include resolveOverride: it is an Enterprise-only cf
      // option, and bundling it invalidates the whole cf object on this plan — the
      // subrequest then re-enters Cloudflare's cache layer, which treats GET HTML as
      // cacheable and STRIPS Set-Cookie (broke the Google sign-in state cookie:
      // "Session mismatch ... problem setting cookies" on every fresh browser).
      const fetchOptions: RequestInit = isWordPress && bypassCache ? {
        cf: {
          cacheTtl: 0,
          cacheEverything: false,
        } as any,
      } : isWordPress && env.ORIGIN_RESOLVE_HOST ? {
        cf: {
          // Resolve directly to origin server IP to bypass Cloudflare's APO cookie stripping.
          // Only when ORIGIN_RESOLVE_HOST is set in wrangler.toml (unset on NL: no FR hostname here).
          resolveOverride: env.ORIGIN_RESOLVE_HOST,
          cacheTtl: 0,
          cacheEverything: false,
        } as any,
      } : (bypassCache ? {
        cf: {
          cacheTtl: 0,
          cacheEverything: false,
        } as any,
      } : {});

      let response = await fetch(proxyRequest, fetchOptions);

      // Handle redirects - rewrite to keep on same domain
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('Location');
        if (location) {
          const redirectUrl = new URL(location, targetUrl);

          // Check if redirect is to our WordPress origin
          const wpOriginHost = new URL(env.WORDPRESS_ORIGIN).host;
          const wpOriginUrlHost = wpOriginHost;
          const astroOriginHost = new URL(env.ASTRO_ORIGIN).host;

          if (redirectUrl.host === wpOriginHost || redirectUrl.host === wpOriginUrlHost) {
            // Rewrite WordPress redirects to our domain
            redirectUrl.host = url.host;
            redirectUrl.protocol = url.protocol;
          } else if (redirectUrl.host === astroOriginHost) {
            // Rewrite Astro/Pages redirects to our domain
            redirectUrl.host = url.host;
            redirectUrl.protocol = url.protocol;
          }

          // Create new response with rewritten location and cookies
          const newHeaders = new Headers();

          // Copy all non-Set-Cookie headers (except Location which we handle separately)
          for (const [key, value] of response.headers.entries()) {
            if (key.toLowerCase() !== 'set-cookie' && key.toLowerCase() !== 'location') {
              newHeaders.set(key, value);
            }
          }

          // Set the rewritten location
          newHeaders.set('Location', redirectUrl.toString());

          // Handle Set-Cookie headers specially - getSetCookie() returns all cookies
          const setCookies = response.headers.getSetCookie();
          for (const cookie of setCookies) {
            let newCookie = cookie.replace(/;\s*domain=[^;]+/gi, '');
            newCookie = newCookie.replace(new RegExp(wpOriginHost, 'g'), url.host);
            newHeaders.append('Set-Cookie', newCookie);
          }

          // Security headers for redirects
          newHeaders.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
          newHeaders.set('X-Frame-Options', 'SAMEORIGIN');
          newHeaders.set('X-Content-Type-Options', 'nosniff');

          // Debug headers for redirects
          newHeaders.set('X-Edge-Router', 'hercules');
          newHeaders.set('X-Routed-To', isWordPress ? 'wordpress' : 'astro');

          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: newHeaders,
          });
        }
      }

      // Rewrite WordPress origin URLs and cookies
      const wpHost = new URL(env.WORDPRESS_ORIGIN).host;
      const wpOriginUrlHost = wpHost;
      const ourOrigin = url.origin;
      const ourHost = url.host;

      // Create new headers and rewrite Set-Cookie domains
      const newHeaders = new Headers();

      // First, copy all non-Set-Cookie headers
      for (const [key, value] of response.headers.entries()) {
        if (key.toLowerCase() !== 'set-cookie') {
          newHeaders.set(key, value);
        }
      }

      // Handle Set-Cookie headers specially - getSetCookie() returns all cookies
      // This is necessary because headers.entries() may not return all Set-Cookie headers
      const setCookies = response.headers.getSetCookie();
      for (const cookie of setCookies) {
        // Rewrite cookie domain from WordPress to our domain
        let newCookie = cookie;
        // Remove domain restriction so cookie works on Edge Router domain
        newCookie = newCookie.replace(/;\s*domain=[^;]+/gi, '');
        // Also rewrite any WordPress URLs in the cookie path
        newCookie = newCookie.replace(new RegExp(wpHost, 'g'), ourHost);
        newHeaders.append('Set-Cookie', newCookie);
      }

      // Add CORS headers for session/API requests to allow credentials
      if (pathname.startsWith('/wp-json/')) {
        newHeaders.set('Access-Control-Allow-Origin', ourOrigin);
        newHeaders.set('Access-Control-Allow-Credentials', 'true');
        newHeaders.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        newHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-WP-Nonce');
      }

      // For non-redirect responses, we may need to rewrite content
      // that contains absolute URLs to WordPress origin
      const contentType = response.headers.get('Content-Type') || '';

      // Skip rewriting for hashed static assets — they use relative paths only,
      // never contain domain URLs, and must stream to avoid blocking load event
      const isStaticAsset =
        pathname.startsWith('/_astro/') ||
        pathname.startsWith('/images/') ||
        pathname.startsWith('/fonts/');

      // Rewrite URLs in HTML, JSON, CSS, and JavaScript files (but not static assets)
      const shouldRewriteContent = !isStaticAsset && (
        contentType.includes('text/html') ||
        contentType.includes('application/json') ||
        contentType.includes('text/css') ||
        contentType.includes('application/javascript') ||
        contentType.includes('text/javascript'));

      if (shouldRewriteContent) {
        let body = await response.text();

        // Replace all URL formats for WordPress host:
        // 1. Full HTTPS URLs: https://staging.hercules-merchandising.fr
        body = body.replaceAll(`https://${wpHost}`, ourOrigin);

        // 2. Full HTTP URLs: http://staging.hercules-merchandising.fr
        body = body.replaceAll(`http://${wpHost}`, ourOrigin);

        // 3. Protocol-relative URLs: //staging.hercules-merchandising.fr
        body = body.replaceAll(`//${wpHost}`, `//${ourHost}`);

        // 4. Escaped URLs in JSON: https:\/\/staging.hercules-merchandising.fr
        body = body.replaceAll(`https:\\/\\/${wpHost}`, `https:\\/\\/${ourHost}`);
        body = body.replaceAll(`http:\\/\\/${wpHost}`, `https:\\/\\/${ourHost}`);

        // Also rewrite origin-staging URLs if different from wpHost
        if (wpOriginUrlHost !== wpHost) {
          body = body.replaceAll(`https://${wpOriginUrlHost}`, ourOrigin);
          body = body.replaceAll(`http://${wpOriginUrlHost}`, ourOrigin);
          body = body.replaceAll(`//${wpOriginUrlHost}`, `//${ourHost}`);
        }

        // Also rewrite Astro/Pages URLs to our domain
        const astroHost = new URL(env.ASTRO_ORIGIN).host;
        body = body.replaceAll(`https://${astroHost}`, ourOrigin);
        body = body.replaceAll(`http://${astroHost}`, ourOrigin);
        body = body.replaceAll(`//${astroHost}`, `//${ourHost}`);

        // Staging: drop the live GTM container from proxied WordPress HTML, so a staging
        // visit never reaches the live GA4/Ads (2026-12-03). Only blocks delimited by the
        // standard GTM comments and containing a GTM id are removed; Astro pages gate their
        // own loader on PUBLIC_IS_STAGING.
        if (url.hostname.startsWith('staging.') && contentType.includes('text/html')) {
          body = body.replace(
            /<!-- Google Tag Manager( \(noscript\))? -->[\s\S]*?<!-- End Google Tag Manager( \(noscript\))? -->/gi,
            (block) => (/GTM-[A-Z0-9]+/.test(block) ? '<!-- GTM removed on staging -->' : block)
          );
        }

        // Staging: inject noindex meta tag into HTML to prevent indexing
        if (url.hostname.startsWith('staging.') && contentType.includes('text/html')) {
          body = body.replace(
            /<meta\s+name="robots"\s+content="[^"]*">/i,
            '<meta name="robots" content="noindex, nofollow">'
          );
        }

        newHeaders.delete('Content-Length'); // Length may have changed

        // Set appropriate caching headers
        if (bypassCache) {
          // Dynamic pages should never be cached
          newHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
          newHeaders.set('Pragma', 'no-cache');
        } else if (!isWordPress) {
          // Astro static assets (/_astro/*) have content hashes - preserve their 1-year cache
          // Only set short cache for HTML pages
          if (!pathname.startsWith('/_astro/')) {
            newHeaders.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600'); // 5 min fresh + 1hr stale-while-revalidate
          }
          // Note: /_astro/* files keep their original Cache-Control from Cloudflare Pages
        }
        // Note: For cacheable WordPress pages, preserve their original Cache-Control

        // Security headers for WCAG/PageSpeed compliance
        newHeaders.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
        newHeaders.set('X-Frame-Options', 'SAMEORIGIN');
        newHeaders.set('X-Content-Type-Options', 'nosniff');
        newHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');
        newHeaders.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

        // Debug headers to confirm Edge Router is processing requests
        newHeaders.set('X-Edge-Router', 'hercules');
        newHeaders.set('X-Routed-To', isWordPress ? 'wordpress' : 'astro');
        newHeaders.set('X-Cookies-Sent', cookiesSent.substring(0, 200)); // First 200 chars

        return new Response(body, {
          status: response.status,
          statusText: response.statusText,
          headers: newHeaders,
        });
      }

      // For non-rewritten content, still apply cache headers if needed
      if (bypassCache) {
        newHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        newHeaders.set('Pragma', 'no-cache');
      }

      // Security headers for WCAG/PageSpeed compliance
      newHeaders.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      newHeaders.set('X-Frame-Options', 'SAMEORIGIN');
      newHeaders.set('X-Content-Type-Options', 'nosniff');
      newHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');
      newHeaders.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

      // Staging: block search engine indexing via HTTP header
      if (url.hostname.startsWith('staging.')) {
        newHeaders.set('X-Robots-Tag', 'noindex, nofollow');
      }

      // Debug headers to confirm Edge Router is processing requests
      newHeaders.set('X-Edge-Router', 'hercules');
      newHeaders.set('X-Routed-To', isWordPress ? 'wordpress' : 'astro');
      newHeaders.set('X-Cookies-Sent', cookiesSent.substring(0, 200)); // First 200 chars

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders,
      });
    } catch (error) {
      console.error('Edge router error:', error);
      return new Response(`Edge Router Error: ${error}`, { status: 502 });
    }
  },
};
