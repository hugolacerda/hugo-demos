// Tells Bing and the other IndexNow search engines which pages changed, after
// each production deploy (Dec 14, 2026). Google does not take part in IndexNow.
//
// Netlify runs a function with this exact name whenever a deploy of this site
// finishes. Only a production deploy sends anything. A staging or preview
// deploy does the same reading and writes the list it would have sent to the
// function log, so the function can be checked on staging without telling a
// search engine anything.
//
// Which pages: every sitemap.xml address whose <lastmod> falls within the last
// WINDOW_DAYS days. The function cannot see the previous deploy, so the
// sitemap's dates are the record of what changed: bump a page's <lastmod> when
// the page really changes, as the sitemap already does. The window is wide
// because a change can wait on staging for a couple of weeks before it reaches
// main. A page changed in that window is sent again by each later deploy until
// the window passes; pages left alone are never sent. A removed page is not
// covered: take it out of the sitemap and submit its old address by hand in
// Bing Webmaster Tools.
//
// The key is public on purpose: IndexNow proves ownership by finding the same
// key in /<key>.txt at the site root. Before sending, the function reads that
// file from the live site and stops if it is not there yet.
//
// This folder sits inside the published sbv/ folder; _redirects keeps
// /netlify/* from being served as files.

const SITE = 'https://strategicbusinessvaluations.com';
const KEY = '9a07680f7b141aa768d1b787e81f8680';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const WINDOW_DAYS = 30;

// [{ loc, lastmod }] from a sitemap.xml body.
export function sitemapEntries(xml) {
  const out = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = (m[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/) || [])[1];
    const lastmod = (m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/) || [])[1] || '';
    if (loc) out.push({ loc, lastmod });
  }
  return out;
}

// Addresses on this site whose lastmod is within the window ending at "now".
export function changedUrls(entries, now = new Date(), days = WINDOW_DAYS) {
  const cutoff = new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
  return entries
    .filter((e) => e.loc === SITE + '/' || e.loc.startsWith(SITE + '/'))
    .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(e.lastmod) && e.lastmod.slice(0, 10) >= cutoff)
    .map((e) => e.loc);
}

async function text(url) {
  const res = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

export const handler = async (event) => {
  let deploy;
  try {
    deploy = JSON.parse(event.body).payload;
  } catch (e) {
    console.error('deploy-succeeded: unreadable event body');
    return { statusCode: 200 };
  }
  const production = deploy.context === 'production';
  const origin = production ? SITE : deploy.deploy_ssl_url;
  if (!origin) {
    console.error('deploy-succeeded: no address for this deploy; nothing sent');
    return { statusCode: 200 };
  }

  try {
    const urls = changedUrls(sitemapEntries(await text(`${origin}/sitemap.xml`)));
    const keyFile = (await text(`${origin}/${KEY}.txt`)).trim();
    if (keyFile !== KEY) throw new Error('the key file does not hold the key');
    if (!urls.length) {
      console.log(`deploy-succeeded: no page changed in the last ${WINDOW_DAYS} days; nothing sent`);
      return { statusCode: 200 };
    }
    if (!production) {
      console.log(`deploy-succeeded: ${deploy.context} deploy, nothing sent. Production would send ${urls.length}: ${urls.join(' ')}`);
      return { statusCode: 200 };
    }
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(SITE).host,
        key: KEY,
        keyLocation: `${SITE}/${KEY}.txt`,
        urlList: urls,
      }),
    });
    // 200 accepted; 202 accepted, key check still pending. Anything else is a refusal.
    const line = `IndexNow answered ${res.status} for ${urls.length}: ${urls.join(' ')}`;
    if (res.status === 200 || res.status === 202) console.log(`deploy-succeeded: ${line}`);
    else console.error(`deploy-succeeded: ${line} ${(await res.text()).slice(0, 200)}`);
  } catch (e) {
    console.error(`deploy-succeeded: ${String(e)}; nothing sent`);
  }
  return { statusCode: 200 };
};
