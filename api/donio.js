export default async function handler(req, res) {
  // Allow your GitHub Pages domain
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');

  const DONIO_URL = 'https://donio.sk/pomozte-nam-do-korey';

  try {
    const response = await fetch(DONIO_URL, {
      headers: {
        // Mimic a real browser as closely as possible
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'sk-SK,sk;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`Donio returned status ${response.status}`);
    }

    const html = await response.text();

    // Check if Cloudflare blocked us
    if (html.includes('Just a moment') || html.includes('cf-browser-verification')) {
      throw new Error('Cloudflare challenge detected');
    }

    // Donio is a Next.js SSR app. The stats are embedded as JSON
    // inside <script> tags that push to self.__next_f array.
    // We look for the statistics object in the serialized React payload.
    const stats = extractDonioStats(html);

    if (!stats) {
      throw new Error('Could not parse stats from page');
    }

    return res.status(200).json({
      success: true,
      source: 'live',
      ...stats,
    });

  } catch (error) {
    console.error('Donio scrape failed:', error.message);

    // Return hardcoded fallback so the frontend never breaks
    return res.status(200).json({
      success: false,
      source: 'fallback',
      raised: 279,
      goal: 15000,
      donors: 16,
      percent: 1.86,
      error: error.message,
    });
  }
}

function extractDonioStats(html) {
  try {
    // The Next.js SSR payload embeds a large JSON blob via __next_f.push calls.
    // We find the statistics object which looks like:
    // "statistics":{"donationsCount":16,"targetAmountInCents":1500000,"currentAmountInCents":27900,...}
    const statsMatch = html.match(/"statistics":\{"donationsCount":(\d+),"subprojectsCount":\d+,"targetAmountInCents":(\d+),"currentAmountInCents":(\d+)/);

    if (statsMatch) {
      const donors = parseInt(statsMatch[1], 10);
      const goalCents = parseInt(statsMatch[2], 10);
      const raisedCents = parseInt(statsMatch[3], 10);

      const raised = Math.round(raisedCents / 100);
      const goal = Math.round(goalCents / 100);
      const percent = goal > 0 ? Math.round((raised / goal) * 100 * 100) / 100 : 0;

      return { raised, goal, donors, percent };
    }

    // Fallback: try to find currentAmountInCents anywhere in the payload
    const amountMatch = html.match(/"currentAmountInCents":(\d+)/);
    const targetMatch = html.match(/"targetAmountInCents":(\d+)/);
    const donorsMatch = html.match(/"donationsCount":(\d+)/);

    if (amountMatch && targetMatch) {
      const raised = Math.round(parseInt(amountMatch[1], 10) / 100);
      const goal = Math.round(parseInt(targetMatch[1], 10) / 100);
      const donors = donorsMatch ? parseInt(donorsMatch[1], 10) : 0;
      const percent = goal > 0 ? Math.round((raised / goal) * 100 * 100) / 100 : 0;
      return { raised, goal, donors, percent };
    }

    return null;
  } catch (e) {
    return null;
  }
}
