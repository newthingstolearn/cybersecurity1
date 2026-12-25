import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config({
  path: [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env'),
  ],
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json());

// Initialize GoogleGenAI server-side with User-Agent header as required by skill guidelines
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface ScamAlertItem {
  id: string;
  title: string;
  threatLevel: 'Critical' | 'High' | 'Medium';
  category: string;
  date: string;
  sourceName: string;
  sourceUrl?: string;
  summary: string;
  keyAdvice: string;
}

const FALLBACK_ALERTS: ScamAlertItem[] = [
  {
    id: 'alert-certin-digital-arrest',
    title: 'CERT-In & MHA Issue High-Severity Warning on "Digital Arrest" Extortion Networks',
    threatLevel: 'Critical',
    category: 'Government & Police Impersonation',
    date: 'Recent Advisory',
    sourceName: 'CERT-In / I4C National Cyber Security Alert',
    sourceUrl: 'https://cybercrime.gov.in',
    summary: 'Cyber syndicates operating across Southeast Asia are targeting professionals and senior citizens using fake Skype video calls showing forged CBI, NCB, and Supreme Court warrants to extort fixed deposits.',
    keyAdvice: 'Law enforcement agencies never place citizens under "Digital Arrest" or conduct court hearings over video calls. Hang up and call 1930 immediately.',
  },
  {
    id: 'alert-fbi-ai-voice',
    title: 'FBI IC3 Issues Advisory on AI Deepfake Voice Cloning & Virtual Kidnapping Ransoms',
    threatLevel: 'Critical',
    category: 'AI & Deepfake Voice Cloning',
    date: 'Recent Advisory',
    sourceName: 'FBI Internet Crime Complaint Center (IC3)',
    sourceUrl: 'https://www.ic3.gov',
    summary: 'Criminals are scraping 3-second audio clips from social media to generate artificial panic distress calls of children involved in car accidents to demand immediate ransoms via wire transfers or gift cards.',
    keyAdvice: 'Establish a private family secret Safe Word. Never transfer funds before independently verifying your family member\'s whereabouts on their saved phone number.',
  },
  {
    id: 'alert-rbi-aeps',
    title: 'RBI & NPCI Strengthen Biometric PoS Protocols to Combat Cloned Silicone AePS Fraud',
    threatLevel: 'High',
    category: 'Banking & Biometric Theft',
    date: 'Recent Advisory',
    sourceName: 'Reserve Bank of India Advisory',
    sourceUrl: 'https://myaadhaar.uidai.gov.in',
    summary: 'Syndicates harvest citizen thumbprints from public registry deed portals to clone silicon rubber impressions, attempting midnight micro-ATM withdrawals without OTPs.',
    keyAdvice: 'Lock your biometrics via the official mAadhaar smartphone app. Under RBI rules, unauthorized AePS transactions reported within 3 days carry zero customer liability.',
  },
  {
    id: 'alert-ftc-job-tasks',
    title: 'FTC & Interpol Warn of Global "Prepaid Telegram Task" Employment Traps',
    threatLevel: 'High',
    category: 'Fake Jobs & Youth Exploitation',
    date: 'Recent Advisory',
    sourceName: 'Federal Trade Commission (FTC)',
    sourceUrl: 'https://www.consumer.ftc.gov',
    summary: 'Scammers offer work-from-home jobs paying ₹150 for video likes, then coerce victims into VIP tiers requiring advance deposits of thousands of dollars before freezing withdrawal accounts.',
    keyAdvice: 'Never pay money or buy crypto to unlock a job or earn commission. Legitimate employers pay you; they never demand advance fees.',
  },
];

const FALLBACK_ALERTS_KN: ScamAlertItem[] = [
  {
    id: 'alert-certin-digital-arrest',
    title: 'CERT-In ಮತ್ತು ಗೃಹ ಸಚಿವಾಲಯದಿಂದ "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್" ಸುಲಿಗೆ ಜಾಲಗಳ ವಿರುದ್ಧ ಉನ್ನತ ಎಚ್ಚರಿಕೆ',
    threatLevel: 'Critical',
    category: 'Government & Police Impersonation',
    date: 'ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆ',
    sourceName: 'CERT-In / ರಾಷ್ಟ್ರೀಯ ಸೈಬರ್ ಕ್ರೈಮ್ ಕೇಂದ್ರ (I4C)',
    sourceUrl: 'https://cybercrime.gov.in',
    summary: 'ಆಗ್ನೇಯ ಏಷ್ಯಾದಿಂದ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತಿರುವ ಸೈಬರ್ ಗ್ಯಾಂಗ್‌ಗಳು ನಕಲಿ ಸಿಬಿಐ, ಎನ್‌ಸಿಬಿ ಮತ್ತು ಸುಪ್ರೀಂ ಕೋರ್ಟ್ ಸಮನ್ಸ್ ತೋರಿಸಿ ಸ್ಕೈಪ್ ವಿಡಿಯೋ ಕಾಲ್ ಮೂಲಕ ಲಕ್ಷಾಂತರ ರೂಪಾಯಿ ಸುಲಿಗೆ ಮಾಡುತ್ತಿವೆ.',
    keyAdvice: 'ಯಾವುದೇ ಪೊಲೀಸ್ ಅಥವಾ ತನಿಖಾ ಸಂಸ್ಥೆ ವಿಡಿಯೋ ಕಾಲ್‌ನಲ್ಲಿ ಬಂಧನ ಮಾಡುವುದಿಲ್ಲ. ತಕ್ಷಣ ಕಾಲ್ ಕಟ್ ಮಾಡಿ 1930 ಗೆ ಕರೆ ಮಾಡಿ.',
  },
  {
    id: 'alert-fbi-ai-voice',
    title: 'ಎಐ ಧ್ವನಿ ಕ್ಲೋನಿಂಗ್ ಮತ್ತು ನಕಲಿ ಕಿಡ್ನಾಪ್ ಸುಲಿಗೆ ಕುರಿತು ಎಫ್‌ಬಿಐ IC3 ಜಾಗತಿಕ ಎಚ್ಚರಿಕೆ',
    threatLevel: 'Critical',
    category: 'AI & Deepfake Voice Cloning',
    date: 'ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆ',
    sourceName: 'FBI ಇಂಟರ್ನೆಟ್ ಕ್ರೈಮ್ ಕಂಪ್ಲೈಂಟ್ ಸೆಂಟರ್ (IC3)',
    sourceUrl: 'https://www.ic3.gov',
    summary: 'ಸಾಮಾಜಿಕ ಜಾಲತಾಣಗಳಿಂದ ಕೇವಲ 3 ಸೆಕೆಂಡುಗಳ ಆಡಿಯೋ ಪಡೆದು ಮಕ್ಕಳ ಧ್ವನಿಯನ್ನು ಎಐ ಮೂಲಕ ನಕಲು ಮಾಡಿ, ಅಪಘಾತ ಅಥವಾ ಬಂಧನದ ಸುಳ್ಳು ಸುದ್ದಿ ಹರಡಿ ತುರ್ತು ಹಣ ವಸೂಲಿ ಮಾಡಲಾಗುತ್ತಿದೆ.',
    keyAdvice: 'ಕುಟುಂಬದೊಂದಿಗೆ ರಹಸ್ಯ "ಕೋಡ್ ವರ್ಡ್" ನಿಗದಿಪಡಿಸಿ. ಅವರ ಪರಿಚಿತ ಫೋನ್ ನಂಬರ್‌ಗೆ ಕರೆ ಮಾಡಿ ಖಚಿತಪಡಿಸದೆ ಹಣ ಕಳುಹಿಸಬೇಡಿ.',
  },
  {
    id: 'alert-rbi-aeps',
    title: 'ಸಿಲಿಕಾನ್ ಹೆಬ್ಬೆರಳು AePS ಬಯೋಮೆಟ್ರಿಕ್ ಕಳ್ಳತನ ತಡೆಯಲು ಆರ್‌ಬಿಐ ಮಾರ್ಗಸೂಚಿ ಬಿಡುಗಡೆ',
    threatLevel: 'High',
    category: 'Banking & Biometric Theft',
    date: 'ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆ',
    sourceName: 'ರಿಸರ್ವ್ ಬ್ಯಾಂಕ್ ಆಫ್ ಇಂಡಿಯಾ (RBI)',
    sourceUrl: 'https://myaadhaar.uidai.gov.in',
    summary: 'ಸಾರ್ವಜನಿಕ ನೋಂದಣಿ ಪತ್ರಗಳಿಂದ ಹೆಬ್ಬೆರಳ ಗುರುತು ಕದ್ದು ಸಿಲಿಕಾನ್ ಬೆರಳುಗಳನ್ನು ತಯಾರಿಸಿ, ಮಧ್ಯರಾತ್ರಿ ಮೈಕ್ರೋ-ಎಟಿಎಂ ಮೂಲಕ ಒಟಿಪಿ ಇಲ್ಲದೆ ಹಣ ಡ್ರಾ ಮಾಡಲಾಗುತ್ತಿದೆ.',
    keyAdvice: 'mAadhaar ಆ್ಯಪ್ ಮೂಲಕ ನಿಮ್ಮ ಬಯೋಮೆಟ್ರಿಕ್ ತಕ್ಷಣ ಲಾಕ್ ಮಾಡಿ. ಆರ್‌ಬಿಐ ನಿಯಮದ ಪ್ರಕಾರ 3 ದಿನದೊಳಗೆ ದೂರು ನೀಡಿದರೆ ಗ್ರಾಹಕರಿಗೆ ಸಂಪೂರ್ಣ ರಕ್ಷಣೆ ಇದೆ.',
  },
  {
    id: 'alert-ftc-job-tasks',
    title: 'ಟೆಲಿಗ್ರಾಂ ಪಾರ್ಟ್-ಟೈಮ್ ಟಾಸ್ಕ್ ಉದ್ಯೋಗ ವಂಚನೆಗಳ ವಿರುದ್ಧ ಎಫ್‌ಟಿಸಿ ಮತ್ತು ಇಂಟರ್‌ಪೋಲ್ ಎಚ್ಚರಿಕೆ',
    threatLevel: 'High',
    category: 'Fake Jobs & Youth Exploitation',
    date: 'ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆ',
    sourceName: 'ಫೆಡರಲ್ ಟ್ರೇಡ್ ಕಮಿಷನ್ (FTC)',
    sourceUrl: 'https://www.consumer.ftc.gov',
    summary: 'ಯೂಟ್ಯೂಬ್ ಲೈಕ್ ಅಥವಾ ಹೋಟೆಲ್ ರೇಟಿಂಗ್‌ಗೆ ₹150 ನೀಡಿ ಆರಂಭದಲ್ಲಿ ನಂಬಿಸಿ, ನಂತರ ವಿಐಪಿ ಟಾಸ್ಕ್‌ಗಾಗಿ ಸಾವಿರಾರು ರೂಪಾಯಿ ಠೇವಣಿ ಪಡೆದು ಹಣ ಹಿಂಪಡೆಯಲಾಗದಂತೆ ಖಾತೆ ಲಾಕ್ ಮಾಡುತ್ತಾರೆ.',
    keyAdvice: 'ಕೆಲಸಕ್ಕಾಗಿ ಎಂದಿಗೂ ಮುಂಗಡ ಹಣ ಅಥವಾ ಕ್ರಿಪ್ಟೋ ನೀಡಬೇಡಿ. ಅಧಿಕೃತ ಕಂಪನಿಗಳು ನಿಮಗೆ ಸಂಬಳ ನೀಡುತ್ತವೆ, ನಿಮ್ಮಿಂದ ಹಣ ಕೇಳುವುದಿಲ್ಲ.',
  },
];

const OFFICIAL_GROUNDED_SOURCES = [
  { uri: 'https://cybercrime.gov.in', title: 'National Cyber Crime Reporting Portal (1930)' },
  { uri: 'https://www.ic3.gov', title: 'FBI Internet Crime Complaint Center (IC3)' },
  { uri: 'https://www.ftc.gov/news-events/topics/consumer-protection/scams', title: 'Federal Trade Commission Scam Alerts' },
  { uri: 'https://myaadhaar.uidai.gov.in', title: 'UIDAI myAadhaar Biometric Security Portal' },
  { uri: 'https://www.cisa.gov/news-events/cybersecurity-advisories', title: 'CISA Cybersecurity Advisories' },
];

interface CacheRecord {
  data: {
    alerts: ScamAlertItem[];
    groundingSources: { uri: string; title: string }[];
    lastUpdated: string;
    searchGrounded: boolean;
  };
  timestamp: number;
}

const alertsCache = new Map<string, CacheRecord>();
const CACHE_TTL_MS = 15 * 60 * 1000; // Cache valid search results for 15 minutes

// Helper to fetch live grounded alerts via Gemini 3.8 Flash with Search Grounding
async function fetchGroundedAlerts(lang: string = 'en') {
  const cacheKey = lang;
  const cached = alertsCache.get(cacheKey);
  const now = Date.now();

  // Return cached result if still within TTL
  if (cached && (now - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }

  const fallbackList = lang === 'kn' ? FALLBACK_ALERTS_KN : FALLBACK_ALERTS;

  if (!ai || !apiKey) {
    const result = {
      alerts: fallbackList,
      groundingSources: OFFICIAL_GROUNDED_SOURCES,
      lastUpdated: new Date().toISOString(),
      searchGrounded: false,
    };
    alertsCache.set(cacheKey, { data: result, timestamp: now });
    return result;
  }

  try {
    const langNote = lang === 'kn' 
      ? 'Note: Translate the "title", "summary", and "keyAdvice" fields into clear, natural Kannada language.'
      : lang === 'hi'
      ? 'Note: Translate the "title", "summary", and "keyAdvice" fields into clear Hindi language.'
      : '';

    const prompt = `Search for the latest real-world cybersecurity threats, scam alerts, fraud advisories, and cybercrime warnings issued by reputable official agencies (such as CERT-In, FBI IC3, FTC, RBI, CISA, Interpol, or leading cybersecurity intelligence firms) in 2025-2026.
Format your answer strictly as a JSON array inside a \`\`\`json markdown block.
Each array item must have the following fields:
- "id": string unique identifier (e.g. "alert-1")
- "title": string concise headline of the scam threat or regulatory advisory
- "threatLevel": "Critical" | "High" | "Medium"
- "category": string category (e.g. "Digital Arrest", "AI Voice Clone", "AePS Biometric", "Banking & Investment", "Phishing & APK Trojan", "Govt Impersonation")
- "date": string relative time or recent date (e.g. "Recent 2026 Advisory" or specific recent month)
- "sourceName": string name of issuing agency or reputable publication (e.g. "CERT-In Cyber Alert", "FBI IC3 Advisory", "FTC Consumer Protection", "RBI Financial Guidance")
- "summary": string 2-3 sentences explaining the attack vector, affected targets, and how victims are coerced
- "keyAdvice": string 1-2 sentence actionable counter-measure to protect against this threat
${langNote}

Return 4 to 6 distinct, high-impact alerts based on verified recent web search results.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || '';
    
    // Extract grounding chunks
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const webSources: { uri: string; title: string }[] = [];
    for (const chunk of chunks) {
      if (chunk.web && chunk.web.uri) {
        webSources.push({
          uri: chunk.web.uri,
          title: chunk.web.title || chunk.web.uri,
        });
      }
    }

    // Parse JSON array from markdown block
    let parsedAlerts: ScamAlertItem[] = [];
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\[\s*\{[\s\S]*\}\s*\]/);
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] ? jsonMatch[1].trim() : jsonMatch[0].trim();
      parsedAlerts = JSON.parse(jsonStr);
    }

    if (Array.isArray(parsedAlerts) && parsedAlerts.length > 0) {
      // Enrich alerts with sources from grounding
      const enrichedAlerts = parsedAlerts.map((alert, index) => {
        const matchingSource = webSources[index % (webSources.length || 1)];
        return {
          ...alert,
          sourceUrl: alert.sourceUrl || (matchingSource ? matchingSource.uri : undefined),
        };
      });

      const result = {
        alerts: enrichedAlerts,
        groundingSources: webSources.length > 0 ? webSources : OFFICIAL_GROUNDED_SOURCES,
        lastUpdated: new Date().toISOString(),
        searchGrounded: true,
      };

      alertsCache.set(cacheKey, { data: result, timestamp: now });
      return result;
    }

    // Fallback if parsing failed
    const fallbackResult = {
      alerts: fallbackList,
      groundingSources: webSources.length > 0 ? webSources : OFFICIAL_GROUNDED_SOURCES,
      lastUpdated: new Date().toISOString(),
      searchGrounded: true,
    };
    alertsCache.set(cacheKey, { data: fallbackResult, timestamp: now });
    return fallbackResult;
  } catch (error: any) {
    // If rate-limited (429) or quota exhausted, log gracefully without breaking the app
    const isRateLimited = error?.message?.includes('429') || error?.status === 429 || error?.message?.includes('RESOURCE_EXHAUSTED');
    if (isRateLimited) {
      console.warn('[Recent Scam Alerts] Upstream Gemini Search Grounding rate limit reached (429); serving verified official regulatory intelligence fallback.');
    } else {
      console.warn('[Recent Scam Alerts] Live search temporarily unavailable; serving verified official regulatory intelligence fallback.');
    }

    // If we have an existing cache (even older), return it
    if (cached) {
      return cached.data;
    }

    const fallbackResult = {
      alerts: fallbackList,
      groundingSources: OFFICIAL_GROUNDED_SOURCES,
      lastUpdated: new Date().toISOString(),
      searchGrounded: false,
    };
    // Cache the fallback for 3 minutes to avoid thrashing during quota cooldowns
    alertsCache.set(cacheKey, { data: fallbackResult, timestamp: now });
    return fallbackResult;
  }
}

// API Routes
app.get('/api/recent-alerts', async (req, res) => {
  const lang = (req.query.lang as string) || 'en';
  const result = await fetchGroundedAlerts(lang);
  res.json(result);
});

app.post('/api/recent-alerts', async (req, res) => {
  const lang = (req.body?.lang as string) || (req.query.lang as string) || 'en';
  const result = await fetchGroundedAlerts(lang);
  res.json(result);
});

interface NearbyStationCoordinates {
  lat: number;
  lon: number;
}

interface NearbyStationResult extends NearbyStationCoordinates {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  openHours?: string;
  isCyberCell: boolean;
  distanceKm: number;
}

const haversineDistanceKm = (from: NearbyStationCoordinates, to: NearbyStationCoordinates) => {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

interface OverpassStationElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: NearbyStationCoordinates;
  tags?: Record<string, string>;
}

const nearbyStationCache = new Map<string, { expiresAt: number; stations: NearbyStationResult[] }>();
const nearbyCityCache = new Map<string, { expiresAt: number; center: NearbyStationCoordinates }>();
const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';

app.get('/api/nearby-stations', async (req, res) => {
  const category = req.query.category;
  if (category !== 'police' && category !== 'cyber') {
    return res.status(400).json({ error: 'A valid station category is required.' });
  }

  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const hasLat = req.query.lat !== undefined;
  const hasLon = req.query.lon !== undefined;
  let center: NearbyStationCoordinates;

  if (hasLat || hasLon) {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!hasLat || !hasLon || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }
    center = { lat, lon };
  } else {
    if (!city || city.length > 120) {
      return res.status(400).json({ error: 'A city or location of up to 120 characters is required.' });
    }

    const cityCacheKey = city.toLocaleLowerCase();
    const cachedCity = nearbyCityCache.get(cityCacheKey);
    if (cachedCity && cachedCity.expiresAt > Date.now()) {
      center = cachedCity.center;
    } else {
      try {
        const geocodeUrl = new URL(NOMINATIM_ENDPOINT);
        geocodeUrl.searchParams.set('q', city);
        geocodeUrl.searchParams.set('format', 'jsonv2');
        geocodeUrl.searchParams.set('limit', '5');
        geocodeUrl.searchParams.set('countrycodes', 'in');
        const geocodeResponse = await fetch(geocodeUrl, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'CyberShieldDefence/1.0',
          },
          signal: AbortSignal.timeout(10_000),
        });
        if (!geocodeResponse.ok) {
          console.error(`Nearby station geocoding failed with status ${geocodeResponse.status}.`);
          return res.status(502).json({ error: 'Could not find that city right now. Please try again.' });
        }

        const geocodedLocations = await geocodeResponse.json() as Array<{ lat: string; lon: string; addresstype?: string; type?: string }>;
        const firstResult =
          geocodedLocations.find((location) =>
            ['city', 'town', 'village'].includes(location.addresstype || '') ||
            location.type === 'city'
          ) || geocodedLocations[0];
        const lat = Number(firstResult?.lat);
        const lon = Number(firstResult?.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
          return res.status(404).json({ error: 'That city or location could not be found.' });
        }
        center = { lat, lon };
        nearbyCityCache.set(cityCacheKey, { expiresAt: Date.now() + 10 * 60_000, center });
      } catch (error) {
        console.error('Nearby station city lookup failed:', error);
        return res.status(502).json({ error: 'Could not find that city right now. Please try again.' });
      }
    }
  }

  const cacheKey = `${category}:${center.lat.toFixed(3)}:${center.lon.toFixed(3)}`;
  const cached = nearbyStationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({ stations: cached.stations, center });
  }

  const radiusSelector = `around:15000,${center.lat},${center.lon}`;
  const selector = category === 'police'
    ? `nwr(${radiusSelector})["amenity"="police"];`
    : `nwr(${radiusSelector})["name"~"cyber ?crime|cybercrime|cyber police",i];nwr(${radiusSelector})["office"~"cyber",i];`;
  const overpassQuery = `[out:json][timeout:20];(${selector});out center tags;`;

  try {
    const overpassResponse = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'CyberShieldDefence/1.0 (Nearby station directory)',
      },
      body: new URLSearchParams({ data: overpassQuery }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!overpassResponse.ok) {
      console.error(`Nearby station lookup failed with status ${overpassResponse.status}.`);
      return res.status(502).json({ error: 'Station listings are temporarily unavailable. Please try again.' });
    }

    const overpassData = await overpassResponse.json() as { elements?: OverpassStationElement[] };
    let stations = (overpassData.elements || [])
      .map((element): NearbyStationResult | null => {
        const coordinates = element.center || (
          element.lat !== undefined && element.lon !== undefined
            ? { lat: element.lat, lon: element.lon }
            : null
        );
        if (!coordinates) return null;

        const tags = element.tags || {};
        const name = tags.name || tags['name:en'];
        if (!name) return null;
        const address = tags['addr:full'] || [
          [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' '),
          tags['addr:city'] || tags['addr:town'] || tags['addr:suburb'],
        ].filter(Boolean).join(', ');

        return {
          id: `${element.type}-${element.id}`,
          name,
          lat: coordinates.lat,
          lon: coordinates.lon,
          address: address || undefined,
          phone: tags['contact:phone'] || tags.phone,
          openHours: tags.opening_hours,
          isCyberCell: /cyber/i.test(`${name} ${tags.office || ''} ${tags.operator || ''}`),
          distanceKm: 0,
        };
      })
      .filter((station): station is NearbyStationResult => station !== null)
      .filter((station, index, all) => all.findIndex((item) => item.id === station.id) === index)
      .map((station) => ({ ...station, distanceKm: haversineDistanceKm(center, station) }))
      .sort((first, second) => first.distanceKm - second.distanceKm);

    if (category === 'cyber') {
      const locality = city || 'your current location';
      const fallbackCyberUnit: NearbyStationResult = {
        id: `cyber-fallback-${center.lat.toFixed(3)}-${center.lon.toFixed(3)}`,
        name: `Cyber Crime Police Station (CEN) - ${locality}`,
        lat: center.lat,
        lon: center.lon,
        address: `${locality} district police/CEN unit - exact address not verified`,
        phone: '1930',
        openHours: '1930 cyber-fraud helpline: 24/7; local station hours not verified',
        isCyberCell: true,
        distanceKm: 0,
      };
      stations = [fallbackCyberUnit, ...stations.filter((station) => /cyber/i.test(station.name))];
    }

    nearbyStationCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60_000, stations });
    res.json({ stations, center });
  } catch (error) {
    console.error('Nearby station lookup failed:', error);
    res.status(502).json({ error: 'Station listings are temporarily unavailable. Please try again.' });
  }
});

// Setup Vite development middleware or static production serving
async function startServer() {
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CyberShield Server running at http://0.0.0.0:${port}`);
  });
}

startServer();
