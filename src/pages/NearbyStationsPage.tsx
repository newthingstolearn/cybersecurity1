import React from 'react';
import { ArrowUpRight, Clock3, LocateFixed, MapPin, Navigation, Phone } from 'lucide-react';
import { LanguageCode } from '../types';

interface Props {
  language?: LanguageCode;
}

interface Coordinates {
  lat: number;
  lon: number;
}

interface PoliceStation extends Coordinates {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  openHours?: string;
  isCyberCell: boolean;
  distanceKm: number;
}

interface NearbyStationsResponse {
  stations: PoliceStation[];
  center: Coordinates;
  error?: string;
}

type SearchCategory = 'police' | 'cyber';

const BELAGAVI_LOCATION: Coordinates = { lat: 15.8497, lon: 74.4977 };

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: Coordinates;
  tags?: Record<string, string>;
}

const haversineDistanceKm = (from: Coordinates, to: Coordinates) => {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to.lat - from.lat);
  const lonDelta = radians(to.lon - from.lon);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const BELAGAVI_STATION_FALLBACK: PoliceStation[] = [
  { id: 'fallback-apmc', name: 'APMC Police Station', lat: 15.8839399, lon: 74.5086564, address: 'Bauxite Road, Sangameshwar Nagar, Ambedkar Nagar, Belagavi', phone: '0831 240 5232', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-khade-bazar', name: 'Khade Bazar Police Station', lat: 15.8574546, lon: 74.5137166, address: 'Narvekar Galli, Khade Bazar, Raviwar Peth, Belagavi', phone: '0831 240 5232', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-camp', name: 'Camp Police Station', lat: 15.8548335, lon: 74.5042006, address: 'High St, Camp, Belagavi, Karnataka', phone: '0831 240 5234', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-shahapur', name: 'Shahapur Police Station', lat: 15.8396242, lon: 74.5096425, address: 'Shahapur, Belagavi', phone: '(91)-831-2405244', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-rural', name: 'Belgaum Rural Police Station', lat: 15.8326557, lon: 74.5122929, address: 'GSS Gogte College Rd, Vadagoan, Belagavi', phone: '0831 240 5252', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-tilakwadi', name: 'Tilakwadi Police Station', lat: 15.8359392, lon: 74.5015214, address: 'Guruwar Peth, Tilakwadi, Belagavi', phone: '080 2294 3346', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-udyambag', name: 'Udyambag Police Station', lat: 15.8149752, lon: 74.4912244, address: 'Udyambag, Belagavi, Karnataka', phone: '0831 240 5238', isCyberCell: false, distanceKm: 0 },
  { id: 'fallback-marihal', name: 'Marihal Police Station', lat: 15.8814487, lon: 74.6641596, address: 'Sulebhavi Cross, Bagalkot-Belgaum Rd, Marihal, Belagavi', phone: '0831 2405239', isCyberCell: false, distanceKm: 0 },
];

const isBelagaviCenter = (center: Coordinates) =>
  Math.abs(center.lat - BELAGAVI_LOCATION.lat) < 0.1 &&
  Math.abs(center.lon - BELAGAVI_LOCATION.lon) < 0.1;

const belagaviFallback = (center: Coordinates) =>
  BELAGAVI_STATION_FALLBACK
    .map((station) => ({ ...station, distanceKm: haversineDistanceKm(center, station) }))
    .sort((first, second) => first.distanceKm - second.distanceKm);

const fetchStaticNearbyStations = async (
  category: SearchCategory,
  center: Coordinates,
  signal: AbortSignal,
) => {
  const radius = 15000;
  const selector = category === 'police'
    ? `nwr(around:${radius},${center.lat},${center.lon})["amenity"="police"];`
    : `nwr(around:${radius},${center.lat},${center.lon})["name"~"cyber ?crime|cybercrime|cyber police",i];nwr(around:${radius},${center.lat},${center.lon})["office"~"cyber",i];`;
  const overpassEndpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  let overpassResponse: Response | undefined;
  let overpassError: unknown;
  for (const endpoint of overpassEndpoints) {
    try {
      overpassResponse = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          data: `[out:json][timeout:20];(${selector});out center tags;`,
        }),
        signal,
      });
      if (overpassResponse.ok) {
        const responseText = await overpassResponse.clone().text();
        if (responseText.trimStart().startsWith('{')) break;
        overpassError = new Error('Overpass returned a non-JSON response');
      } else {
        overpassError = new Error(`Overpass returned ${overpassResponse.status}`);
      }
    } catch (error) {
      overpassError = error;
    }
  }
  if (!overpassResponse?.ok) {
    if (category === 'police' && isBelagaviCenter(center)) return belagaviFallback(center);
    if (overpassError instanceof Error) throw overpassError;
    throw new Error('Station listings are temporarily unavailable. Please try again.');
  }

  let overpassData: { elements?: OverpassElement[] };
  try {
    overpassData = await overpassResponse.json() as { elements?: OverpassElement[] };
  } catch {
    if (category === 'police' && isBelagaviCenter(center)) return belagaviFallback(center);
    throw new Error('Station listings are temporarily unavailable. Please try again.');
  }
  let stations = (overpassData.elements || []).map((element): PoliceStation | null => {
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
      distanceKm: haversineDistanceKm(center, coordinates),
    };
  }).filter((station): station is PoliceStation => station !== null)
    .filter((station, index, all) => all.findIndex((item) => item.id === station.id) === index)
    .sort((first, second) => first.distanceKm - second.distanceKm);

  if (category === 'cyber') {
    const fallbackCyberUnit: PoliceStation = {
      id: `cyber-fallback-${center.lat.toFixed(3)}-${center.lon.toFixed(3)}`,
      name: 'Cyber Crime Police Station (CEN) - District Police',
      lat: center.lat,
      lon: center.lon,
      address: 'District police/CEN unit - exact address not verified',
      phone: '1930',
      openHours: '1930 cyber-fraud helpline: 24/7; local station hours not verified',
      isCyberCell: true,
      distanceKm: 0,
    };
    stations = [fallbackCyberUnit, ...stations.filter((station) => /cyber/i.test(station.name))];
  }

  return stations;
};

export const NearbyStationsPage: React.FC<Props> = ({ language = 'en' }) => {
  const isHindi = language === 'hi';
  const isKannada = language === 'kn';
  const [location, setLocation] = React.useState<Coordinates>(BELAGAVI_LOCATION);
  const [searchCity, setSearchCity] = React.useState('Belagavi, Karnataka');
  const [searchedCity, setSearchedCity] = React.useState('Belagavi, Karnataka');
  const [searchCategory, setSearchCategory] = React.useState<SearchCategory>('police');
  const [isLiveLocation, setIsLiveLocation] = React.useState(false);
  const [isLocating, setIsLocating] = React.useState(false);
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const [stations, setStations] = React.useState<PoliceStation[]>([]);
  const [isLoadingStations, setIsLoadingStations] = React.useState(false);
  const [stationsError, setStationsError] = React.useState<string | null>(null);
  const locationRequestId = React.useRef(0);

  const requestLocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError(
        isHindi ? 'यह ब्राउज़र लोकेशन की सुविधा नहीं देता। बेलगावी, कर्नाटक का मैप दिखाया जा रहा है।' :
          isKannada ? 'ಈ ಬ್ರೌಸರ್ ಸ್ಥಳ ಸೇವೆಯನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ಬೆಳಗಾವಿ, ಕರ್ನಾಟಕದ ನಕ್ಷೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.' :
            'Location is not supported by this browser. Showing Belagavi, Karnataka.'
      );
      return;
    }

    setIsLocating(true);
    setLocationError(null);
    const requestId = ++locationRequestId.current;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== locationRequestId.current) return;
        setLocation({ lat: coords.latitude, lon: coords.longitude });
        setIsLiveLocation(true);
        setIsLocating(false);
      },
      (geolocationError) => {
        if (requestId !== locationRequestId.current) return;
        const message = geolocationError.code === geolocationError.PERMISSION_DENIED
          ? (isHindi ? 'लोकेशन अनुमति नहीं मिली। ब्राउज़र सेटिंग में अनुमति दें और फिर कोशिश करें।' :
            isKannada ? 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' :
              'Location permission was denied. Showing Belagavi, Karnataka; allow location access to search near you.')
          : (isHindi ? 'आपकी लोकेशन नहीं मिल सकी। कृपया फिर कोशिश करें।' :
            isKannada ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' :
              'Could not get your location. Showing Belagavi, Karnataka; try again to search near you.');
        setLocationError(message);
        setIsLocating(false);
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 5_000 }
    );
  }, [isHindi, isKannada]);

  React.useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  React.useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ category: searchCategory });
    if (isLiveLocation) {
      params.set('lat', String(location.lat));
      params.set('lon', String(location.lon));
    } else {
      params.set('city', searchedCity);
    }

    setIsLoadingStations(true);
    setStationsError(null);
    setStations([]);

    const loadStations = async () => {
      try {
        if (window.location.hostname.endsWith('github.io')) {
          let center = location;
          if (!isLiveLocation) {
            const normalizedCity = searchedCity.trim().toLocaleLowerCase();
            if (/^(belagavi|belgaum)(,|\s|$)/.test(normalizedCity)) {
              center = BELAGAVI_LOCATION;
            } else {
            const geocodeUrl = new URL('https://nominatim.openstreetmap.org/search');
            geocodeUrl.searchParams.set('q', `${searchedCity}, India`);
            geocodeUrl.searchParams.set('format', 'jsonv2');
            geocodeUrl.searchParams.set('limit', '5');
            geocodeUrl.searchParams.set('countrycodes', 'in');
            const geocodeResponse = await fetch(geocodeUrl, {
              signal: controller.signal,
            });
            if (!geocodeResponse.ok) throw new Error('Could not find that city right now. Please try again.');
            const results = await geocodeResponse.json() as Array<{ lat: string; lon: string; addresstype?: string; type?: string }>;
            const locationResult =
              results.find((result) =>
                ['city', 'town', 'village'].includes(result.addresstype || '') ||
                result.type === 'city'
              ) || results[0];
            const lat = Number(locationResult?.lat);
            const lon = Number(locationResult?.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('That city or location could not be found.');
            center = { lat, lon };
            }
          }
          setStations(await fetchStaticNearbyStations(searchCategory, center, controller.signal));
        } else {
          const response = await fetch(`/api/nearby-stations?${params}`, { signal: controller.signal });
          const result = await response.json() as NearbyStationsResponse;
          if (!response.ok) throw new Error(result.error || 'Station listings are temporarily unavailable.');
          setStations(result.stations);
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        setStationsError(error instanceof Error
          ? error.message
          : 'Station listings are temporarily unavailable. Please try again.');
        setStations([]);
      } finally {
        if (!controller.signal.aborted) setIsLoadingStations(false);
      }
    };

    void loadStations();

    return () => controller.abort();
  }, [isLiveLocation, location.lat, location.lon, searchCategory, searchedCity]);

  const searchCityOnMap = (event: React.FormEvent) => {
    event.preventDefault();
    const city = searchCity.trim();
    if (!city) {
      setLocationError(isHindi
        ? 'शहर या स्थान का नाम डालें।'
        : isKannada
          ? 'ನಗರ ಅಥವಾ ಸ್ಥಳದ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.'
          : 'Enter a city or location name.');
      return;
    }

    locationRequestId.current += 1;
    setIsLocating(false);
    setIsLoadingStations(true);
    setStationsError(null);
    setStations([]);
    setLocationError(null);
    setSearchedCity(city);
    setIsLiveLocation(false);
  };

  const placeType = searchCategory === 'cyber'
    ? 'cyber crime police stations'
    : 'police stations';
  const policeSearchQuery = isLiveLocation
    ? placeType
    : `${placeType} in ${searchedCity}`;
  const googleSearchUrl = isLiveLocation
    ? `https://www.google.com/maps/search/${encodeURIComponent(placeType)}/@${location.lat},${location.lon},13z`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(policeSearchQuery)}`;
  const googleEmbedUrl = isLiveLocation
    ? `https://www.google.com/maps?q=${encodeURIComponent(placeType)}&ll=${location.lat},${location.lon}&z=13&output=embed`
    : `https://www.google.com/maps?q=${encodeURIComponent(policeSearchQuery)}&output=embed`;

  const title = isHindi ? 'नज़दीकी पुलिस स्टेशन और साइबर सेल' :
    isKannada ? 'ಹತ್ತಿರದ ಪೊಲೀಸ್ ಠಾಣೆಗಳು ಮತ್ತು ಸೈಬರ್ ಸೆಲ್‌ಗಳು' :
      'Nearby Police Stations & Cyber Cells';

  return (
    <div className="space-y-6 py-6 sm:py-8">
      <section className="rounded-3xl border border-[#E3DACB] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E3DACB] bg-[#F0EBDF] px-3 py-1 text-xs font-bold text-[#8B3E27]">
          <MapPin className="h-4 w-4" />
          <span>{isHindi ? 'नज़दीकी स्टेशन और साइबर सेल' : isKannada ? 'ಸಮೀಪದ ಠಾಣೆಗಳು ಮತ್ತು ಸೈಬರ್ ಸೆಲ್‌ಗಳು' : 'Nearby stations and cyber cells'}</span>
        </div>
        <h1 className="text-3xl font-black tracking-tight text-[#141413] sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#6B665C] sm:text-base">
          {isHindi
            ? 'शहर चुनें और नज़दीकी पुलिस स्टेशन या साइबर क्राइम सेल के नाम, पते और रास्ते देखें।'
            : isKannada
              ? 'ನಗರವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಸಮೀಪದ ಪೊಲೀಸ್ ಠಾಣೆ ಅಥವಾ ಸೈಬರ್ ಕ್ರೈಮ್ ಸೆಲ್‌ಗಳ ಹೆಸರು, ವಿಳಾಸ ಮತ್ತು ಮಾರ್ಗಗಳನ್ನು ನೋಡಿ.'
              : 'Choose a city to see nearby police station or cybercrime cell names, addresses, and directions.'}
        </p>
        <form onSubmit={searchCityOnMap} className="mt-6 rounded-2xl border border-[#E3DACB] bg-[#FCFBF8] p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.55fr)_auto] sm:items-end">
            <label htmlFor="police-city-search" className="text-xs font-bold text-[#6B665C]">
              {isHindi ? 'शहर या स्थान' : isKannada ? 'ನಗರ ಅಥವಾ ಸ್ಥಳ' : 'City or location'}
              <input
                id="police-city-search"
                type="search"
                value={searchCity}
                onChange={(event) => setSearchCity(event.target.value)}
                placeholder={isHindi ? 'शहर या स्थान डालें' : isKannada ? 'ನಗರ ಅಥವಾ ಸ್ಥಳ ನಮೂದಿಸಿ' : 'e.g. Belagavi, Karnataka'}
                className="mt-1 block w-full rounded-xl border border-[#CFC5B6] bg-white px-4 py-3 text-sm font-normal text-[#141413] outline-none focus:border-[#C6613F] focus:ring-2 focus:ring-[#C6613F]/20"
              />
            </label>
            <label htmlFor="police-search-category" className="text-xs font-bold text-[#6B665C]">
              {isHindi ? 'खोज का प्रकार' : isKannada ? 'ಹುಡುಕಾಟದ ಪ್ರಕಾರ' : 'Search for'}
              <select
                id="police-search-category"
                value={searchCategory}
                onChange={(event) => setSearchCategory(event.target.value === 'cyber' ? 'cyber' : 'police')}
                className="mt-1 block w-full rounded-xl border border-[#CFC5B6] bg-white px-3 py-3 text-sm font-normal text-[#141413] outline-none focus:border-[#C6613F] focus:ring-2 focus:ring-[#C6613F]/20"
              >
                <option value="police">{isHindi ? 'पुलिस स्टेशन' : isKannada ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police stations'}</option>
                <option value="cyber">{isHindi ? 'साइबर क्राइम सेल' : isKannada ? 'ಸೈಬರ್ ಕ್ರೈಮ್ ಸೆಲ್' : 'Cybercrime cells'}</option>
              </select>
            </label>
            <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-sm font-bold text-white hover:bg-[#333]">
              <MapPin className="h-4 w-4" />
              {isHindi ? 'खोजें' : isKannada ? 'ಹುಡುಕಿ' : 'Search'}
            </button>
          </div>
          <button
            type="button"
            onClick={requestLocation}
            disabled={isLocating}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#8B3E27] hover:bg-[#F0EBDF] disabled:cursor-wait disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" />
            {isLocating
              ? (isHindi ? 'लोकेशन प्राप्त हो रही है…' : isKannada ? 'ಸ್ಥಳ ಪಡೆಯಲಾಗುತ್ತಿದೆ…' : 'Getting your location…')
              : (isHindi ? 'मेरी लोकेशन का उपयोग करें' : isKannada ? 'ನನ್ನ ಸ್ಥಳ ಬಳಸಿ' : 'Use my location')}
          </button>
        </form>

        {locationError && <p role="alert" className="mt-3 text-sm font-semibold text-[#8B3E27]">{locationError}</p>}
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="rounded-2xl border border-[#E3DACB] bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-[#141413]">
              {searchCategory === 'cyber'
                ? (isHindi ? 'साइबर क्राइम सेल' : isKannada ? 'ಸೈಬರ್ ಕ್ರೈಮ್ ಸೆಲ್‌ಗಳು' : 'Cybercrime cells')
                : (isHindi ? 'पुलिस स्टेशन' : isKannada ? 'ಪೊಲೀಸ್ ಠಾಣೆಗಳು' : 'Police stations')}
            </h2>
            {!isLoadingStations && !stationsError && (
              <span className="rounded-full bg-[#F0EBDF] px-3 py-1 text-xs font-bold text-[#6B665C]">
                {stations.length} {isHindi ? 'मिले' : isKannada ? 'ಕಂಡುಬಂದಿವೆ' : 'found'}
              </span>
            )}
          </div>

          {isLoadingStations && (
            <p role="status" className="rounded-xl bg-[#FCFBF8] p-4 text-sm text-[#6B665C]">
              {isHindi ? 'नाम खोजे जा रहे हैं…' : isKannada ? 'ಹೆಸರುಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ…' : 'Finding station names…'}
            </p>
          )}
          {stationsError && (
            <p role="alert" className="rounded-xl border border-[#E3DACB] bg-[#FCFBF8] p-4 text-sm text-[#8B3E27]">
              {stationsError}
            </p>
          )}
          {!isLoadingStations && !stationsError && stations.length === 0 && (
            <p className="rounded-xl bg-[#FCFBF8] p-4 text-sm text-[#6B665C]">
              {isHindi ? 'इस स्थान के आसपास सूचीबद्ध जगहें नहीं मिलीं। दूसरा शहर आज़माएँ।' :
                isKannada ? 'ಈ ಸ್ಥಳದ ಸುತ್ತಮುತ್ತ ಯಾವುದೇ ಸ್ಥಳಗಳು ಪಟ್ಟಿ ಆಗಿಲ್ಲ. ಬೇರೆ ನಗರವನ್ನು ಪ್ರಯತ್ನಿಸಿ.' :
                  'No matching places were listed near this location. Try another city or search on Google Maps.'}
            </p>
          )}

          <div className="max-h-[620px] space-y-3 overflow-y-auto pr-1">
            {stations.map((station) => {
              const phone = station.phone?.replace(/[^\d+]/g, '');
              const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${station.lat},${station.lon}`;

              return (
                <article key={station.id} className="rounded-xl border border-[#E3DACB] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#141413]">{station.name}</h3>
                      <span className="mt-1 inline-flex rounded-full bg-[#F0EBDF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8B3E27]">
                        {station.isCyberCell
                          ? (isHindi ? 'साइबर क्राइम सेल' : isKannada ? 'ಸೈಬರ್ ಕ್ರೈಮ್ ಸೆಲ್' : 'Cybercrime cell')
                          : (isHindi ? 'पुलिस स्टेशन' : isKannada ? 'ಪೊಲೀಸ್ ಠಾಣೆ' : 'Police station')}
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-[#6B665C]">
                        <span className="font-bold">{isHindi ? 'पता:' : isKannada ? 'ವಿಳಾಸ:' : 'Address:'}</span>{' '}
                        {station.address || (isHindi ? 'सूची में पता उपलब्ध नहीं है' : isKannada ? 'ಪಟ್ಟಿ ವಿವರಗಳಲ್ಲಿ ವಿಳಾಸ ಲಭ್ಯವಿಲ್ಲ' : 'Address not listed')}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#F0EBDF] px-2.5 py-1 text-xs font-semibold text-[#6B665C]">
                      {station.distanceKm < 1
                        ? `${Math.round(station.distanceKm * 1000)} m`
                        : `${station.distanceKm.toFixed(1)} km`}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-[#6B665C]">
                    <p className="flex items-start gap-2">
                      <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6613F]" />
                      <span>
                        <span className="font-bold">{isHindi ? 'फोन:' : isKannada ? 'ಫೋನ್:' : 'Phone:'}</span>{' '}
                        {station.phone || (isHindi ? 'सूची में नंबर उपलब्ध नहीं है' : isKannada ? 'ಪಟ್ಟಿ ವಿವರಗಳಲ್ಲಿ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ' : 'Phone number not listed')}
                      </span>
                    </p>
                    <p className="flex items-start gap-2">
                      <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6613F]" />
                      <span>
                        <span className="font-bold">{isHindi ? 'खुलने का समय:' : isKannada ? 'ತೆರೆಯುವ ಸಮಯ:' : 'Open hours:'}</span>{' '}
                        {station.openHours || (isHindi ? 'सूची में समय उपलब्ध नहीं है' : isKannada ? 'ಪಟ್ಟಿ ವಿವರಗಳಲ್ಲಿ ಸಮಯ ಲಭ್ಯವಿಲ್ಲ' : 'Hours not listed')}
                      </span>
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {phone && (
                      <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6613F] px-3 py-2 text-xs font-bold text-white hover:bg-[#B5472A]">
                        <Phone className="h-3.5 w-3.5" />
                        {isHindi ? 'कॉल करें' : isKannada ? 'ಕರೆ ಮಾಡಿ' : 'Call'}
                      </a>
                    )}
                    <a href={directionsUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6613F] px-3 py-2 text-xs font-bold text-[#8B3E27] hover:bg-[#F0EBDF]">
                      <Navigation className="h-3.5 w-3.5" />
                      {isHindi ? 'रास्ता देखें' : isKannada ? 'ಮಾರ್ಗ ನೋಡಿ' : 'Directions'}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E3DACB] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#E3DACB] p-4">
            <h2 className="flex items-center gap-2 font-extrabold text-[#141413]">
              <Navigation className="h-4 w-4 text-[#C6613F]" />
              {isHindi ? 'Google Maps परिणाम' : isKannada ? 'Google Maps ಫಲಿತಾಂಶಗಳು' : 'Google Maps results'}
            </h2>
            <a href={googleSearchUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#8B3E27]">
              {isHindi ? 'बड़ा करें' : isKannada ? 'ದೊಡ್ಡದಾಗಿ ತೆರೆಯಿರಿ' : 'Open map'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="border-b border-[#E3DACB] bg-[#FCFBF8] px-4 py-3 text-sm font-semibold text-[#6B665C]" aria-live="polite">
            {isLiveLocation
              ? `${placeType} near your current location`
              : `${placeType} in ${searchedCity}`}
          </p>
          <iframe
            key={`${searchCategory}-${isLiveLocation ? `${location.lat}-${location.lon}` : searchedCity}`}
            title={`Google Maps results for ${policeSearchQuery}`}
            src={googleEmbedUrl}
            className="h-[360px] w-full border-0 sm:h-[480px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
          <p className="border-t border-[#E3DACB] px-4 py-3 text-[11px] text-[#6B665C]">
            {isHindi ? 'नाम और पते OpenStreetMap योगदानकर्ताओं से; मानचित्र Google Maps से।' :
              isKannada ? 'ಹೆಸರು ಮತ್ತು ವಿಳಾಸಗಳು OpenStreetMap ಕೊಡುಗೆದಾರರಿಂದ; ನಕ್ಷೆ Google Maps ನಿಂದ.' :
                'Station names and addresses from OpenStreetMap contributors; map from Google Maps.'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3DACB] bg-[#F0EBDF] p-4 text-xs leading-relaxed text-[#6B665C]">
          <p className="font-extrabold text-[#141413]">
            {isHindi ? 'भारत में साइबर वित्तीय धोखाधड़ी?' : isKannada ? 'ಭಾರತದಲ್ಲಿ ಸೈಬರ್ ಹಣಕಾಸು ವಂಚನೆಯೇ?' : 'Cyber financial fraud in India?'}
          </p>
          <p className="mt-1">
            {isHindi ? 'तुरंत 1930 पर कॉल करें। आपातकालीन पुलिस सहायता के लिए 112 डायल करें।' :
              isKannada ? 'ತಕ್ಷಣ 1930ಕ್ಕೆ ಕರೆ ಮಾಡಿ. ತುರ್ತು ಪೊಲೀಸ್ ಸಹಾಯಕ್ಕಾಗಿ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ.' :
                'Call 1930 immediately. For emergency police assistance in India, dial 112.'}
          </p>
          <div className="mt-3 flex gap-2">
            <a href="tel:1930" className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-2 font-bold text-[#8B3E27]"><Phone className="h-3.5 w-3.5" />1930</a>
            <a href="tel:112" className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-2 font-bold text-[#8B3E27]"><Phone className="h-3.5 w-3.5" />112</a>
          </div>
        </div>
      </section>
    </div>
  );
};
