import {
  CmsCategoryType,
  CmsContentType,
  CmsOptionType,
  ListingStatus,
  ListingType,
  MessageTemplateType,
  RoleSlug,
} from '@prisma/client';

export interface SeedPropertyInput {
  slug: string;
  name: string;
  description: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  price: number;
  beds: number;
  baths: number;
  squareFeet: number;
  category: 'Luxury' | 'Residential';
  homeType: 'Single Family' | 'Condo';
  listingType: ListingType;
  status: ListingStatus;
  latitude: number;
  longitude: number;
  featured: boolean;
  agentEmail: string;
  images: Array<{ url: string; altText: string }>;
}

export interface SeedVideoInput {
  id: string;
  title: string;
  description: string;
  channelName: string;
  thumbnailUrl: string;
  playbackUrl: string;
  duration: string;
  address: string;
  latitude: number;
  longitude: number;
  userTypes: RoleSlug[];
  categorySlugs: string[];
  tagValues: string[];
}

export const SEED_PROPERTIES: SeedPropertyInput[] = [
  {
    slug: 'ocean-view-modern-retreat',
    name: 'Ocean View Modern Retreat',
    description:
      'Architectural glass-and-teak coastal residence overlooking Honolulu and the Pacific horizon. Features pocket lanai sliders, a travertine infinity-edge patio, chef kitchen with quartz island, and effortless indoor-outdoor island living.',
    address: '4180 Black Point Road',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96816',
    price: 1280000,
    beds: 4,
    baths: 3,
    squareFeet: 2460,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.2584,
    longitude: -157.7924,
    featured: true,
    agentEmail: 'citizen.reviewer@heyhomex.local',
    images: [
      {
        url: '/images/properties/ocean-view-modern-retreat.jpg',
        altText: 'Ocean View Modern Retreat exterior patio overlooking the Pacific',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Open-concept living room with ocean-view sliding glass doors',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Modern island kitchen with stone countertops and sunlit windows',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Spa-style primary bath with soaking tub and tropical greenery',
      },
    ],
  },
  {
    slug: 'quiet-kailua-family-home',
    name: 'Quiet Kailua Family Home',
    description:
      'Sunlit single-level Kailua residence set on a breezy cul-de-sac with Koʻolau mountain views, covered hardwood lanai, mature hibiscus landscaping, and easy bike access to Kailua Beach Park and local schools.',
    address: '624 Kuulei Road',
    city: 'Kailua',
    state: 'HI',
    postalCode: '96734',
    price: 895000,
    beds: 3,
    baths: 2,
    squareFeet: 1780,
    category: 'Residential',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.4022,
    longitude: -157.7394,
    featured: true,
    agentEmail: 'leilani.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/quiet-kailua-family-home.jpg',
        altText: 'Quiet Kailua Family Home front lanai with Koʻolau mountain backdrop',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Bright white family kitchen with center island',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Sunlit primary bedroom suite with warm timber accents',
      },
      {
        url: '/images/interiors/lanai-pool.jpg',
        altText: 'Tropical outdoor pool and shaded garden lounge',
      },
    ],
  },
  {
    slug: 'downtown-investment-condo',
    name: 'Downtown Investment Condo',
    description:
      'High-floor residential tower condominium in Honolulu near Kakaʻako dining, medical centers, and transit corridors. Includes covered parking, resort amenities, strong long-term rental demand, and panoramic city-to-coast views.',
    address: '888 Kapiolani Boulevard #2406',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96813',
    price: 625000,
    beds: 2,
    baths: 2,
    squareFeet: 1100,
    category: 'Residential',
    homeType: 'Condo',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.3016,
    longitude: -157.8523,
    featured: true,
    agentEmail: 'kai.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/downtown-investment-condo.jpg',
        altText: 'Downtown Investment Condo glass residential high-rise exterior',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Bright ocean-facing condo lounge and glass-walled terrace',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Modern condo primary bedroom with natural daylight',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Updated stone-tile bath with walk-in rain shower',
      },
    ],
  },
  {
    slug: 'mililani-garden-residence',
    name: 'Mililani Garden Residence',
    description:
      'Well-maintained Central Oahu single-family home in Mililani Mauka with cool trade-wind elevation, manicured tropical front garden, two-car garage, spacious family room, and access to community recreation centers.',
    address: '95-1042 Makaikai Street',
    city: 'Mililani',
    state: 'HI',
    postalCode: '96789',
    price: 760000,
    beds: 3,
    baths: 2,
    squareFeet: 1640,
    category: 'Residential',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.4513,
    longitude: -158.0151,
    featured: false,
    agentEmail: 'citizen.reviewer@heyhomex.local',
    images: [
      {
        url: '/images/properties/mililani-garden-residence.jpg',
        altText: 'Mililani Garden Residence curb view with palm trees and tiled roof',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Updated family kitchen with expansive prep island',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Quiet primary bedroom overlooking garden greenery',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Double-vanity primary bathroom with freestanding tub',
      },
    ],
  },
  {
    slug: 'waikiki-rental-opportunity',
    name: 'Waikiki Rental Opportunity',
    description:
      'Turnkey beachfront-corridor two-bedroom residence in Waikiki with private ocean-breeze lanai, secured lobby entry, in-unit laundry, and walkable access to beaches, cafés, and Ala Moana Center.',
    address: '2160 Kalakaua Avenue #1104',
    city: 'Waikiki',
    state: 'HI',
    postalCode: '96815',
    price: 3450,
    beds: 2,
    baths: 1.5,
    squareFeet: 920,
    category: 'Residential',
    homeType: 'Condo',
    listingType: ListingType.RENT,
    status: ListingStatus.PUBLISHED,
    latitude: 21.2793,
    longitude: -157.8292,
    featured: true,
    agentEmail: 'leilani.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/waikiki-rental-opportunity.jpg',
        altText: 'Waikiki Rental Opportunity modern beachfront condo building',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Sunlit condo living area overlooking turquoise Waikiki water',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Restful coastal bedroom with natural light',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Open lounge opening out to private ocean-breeze balcony',
      },
    ],
  },
  {
    slug: 'north-shore-island-home',
    name: 'North Shore Island Home',
    description:
      'Expansive country-coastal residence near Haleiwa set on a lush emerald hillside lot with wraparound driveway, generous privacy, mountain silhouettes, and five-minute access to North Shore beaches and town dining.',
    address: '66-412 Kamehameha Highway',
    city: 'Haleiwa',
    state: 'HI',
    postalCode: '96712',
    price: 1495000,
    beds: 4,
    baths: 3,
    squareFeet: 2700,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.5928,
    longitude: -158.1034,
    featured: true,
    agentEmail: 'kai.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/north-shore-island-home.jpg',
        altText: 'North Shore Island Home set on lush green hillside estate lawn',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Breezy teak-ceiling living room opening to coastal terrace',
      },
      {
        url: '/images/interiors/lanai-pool.jpg',
        altText: 'Resort-style palm-lined backyard pool and patio',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Generous island kitchen built for family entertaining',
      },
    ],
  },
  {
    slug: 'kapolei-solar-family-home',
    name: 'Kapolei Solar Family Home',
    description:
      'Move-in-ready two-story West Oahu residence featuring owned rooftop PV solar panels, battery storage, central AC, landscaped front yard, and quick commute access to Joint Base Pearl Harbor-Hickam and Ka Makana Aliʻi.',
    address: '91-1284 Keaunui Drive',
    city: 'Kapolei',
    state: 'HI',
    postalCode: '96707',
    price: 845000,
    beds: 4,
    baths: 3,
    squareFeet: 2140,
    category: 'Residential',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.3356,
    longitude: -158.0581,
    featured: false,
    agentEmail: 'david.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/kapolei-modern-suburban.jpg',
        altText: 'Kapolei Solar Family Home modern two-story home with rooftop solar',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Bright open family kitchen with island seating',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Upstairs primary suite with abundant natural light',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Contemporary double-sink bath with glass shower',
      },
    ],
  },
  {
    slug: 'kahala-resort-pool-estate',
    name: 'Kahala Resort Pool Estate',
    description:
      'Private gated Kahala sanctuary crafted around a heated saltwater lap pool, limestone entertaining pavilion, vaulted tropical hardwoods, and tranquil resort landscaping minutes from Kahala Beach.',
    address: '4615 Kahala Avenue',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96816',
    price: 3450000,
    beds: 5,
    baths: 4.5,
    squareFeet: 4120,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.2725,
    longitude: -157.7854,
    featured: true,
    agentEmail: 'noelani.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/kahala-luxury-estate.jpg',
        altText: 'Kahala Resort Pool Estate illuminated twilight courtyard and pool',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Indoor-outdoor great room with warm cedar ceiling',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Limestone primary bath opening to private tropical garden',
      },
      {
        url: '/images/interiors/lanai-pool.jpg',
        altText: 'Sun-drenched poolside lounge surrounded by coconut palms',
      },
    ],
  },
  {
    slug: 'kaneohe-bayview-retreat',
    name: 'Kaneohe Bayview Retreat',
    description:
      'Elevated Windward hillside home capturing sweeping views of turquoise Kaneohe Bay and the dramatic emerald pali ridges. Includes an expansive hardwood viewing deck, cedar siding, and cool year-round trade winds.',
    address: '45-618 Luluku Road',
    city: 'Kaneohe',
    state: 'HI',
    postalCode: '96744',
    price: 1365000,
    beds: 4,
    baths: 3,
    squareFeet: 2580,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.4181,
    longitude: -157.8036,
    featured: false,
    agentEmail: 'noelani.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/kaneohe-bayview-home.jpg',
        altText: 'Kaneohe Bayview Retreat timber deck overlooking bay and Koʻolau cliffs',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Glass-walled living room capturing bay and mountain vistas',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Primary suite with direct access to mountain-view lanai',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Tranquil soaking-tub bath framed by lush foliage',
      },
    ],
  },
  {
    slug: 'pearl-city-modern-townhome',
    name: 'Pearl City Modern Townhome',
    description:
      'Contemporary two-story Pearl City residence close to Pearl Harbor, shopping centers, and H-1 commuter lanes. Offers a private two-car wood-accent garage, fenced tropical courtyard, and flexible home-office nook.',
    address: '1048 Waimano Home Road',
    city: 'Pearl City',
    state: 'HI',
    postalCode: '96782',
    price: 795000,
    beds: 3,
    baths: 2.5,
    squareFeet: 1720,
    category: 'Residential',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.3972,
    longitude: -157.9751,
    featured: false,
    agentEmail: 'david.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/pearl-city-townhome.jpg',
        altText: 'Pearl City Modern Townhome contemporary exterior with wood garage door',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Clean modern kitchen with island dining bar',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Bright upstairs primary bedroom suite',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Modern stone-finished primary bathroom',
      },
    ],
  },
  {
    slug: 'diamond-head-cliffside-villa',
    name: 'Diamond Head Cliffside Villa',
    description:
      'Signature Honolulu coastal estate perched along the southern slopes of Diamond Head with cantilevered infinity pool, disappearing corner glass walls, private sunset deck, and uninterrupted Pacific views.',
    address: '3820 Diamond Head Road',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96816',
    price: 4250000,
    beds: 5,
    baths: 5,
    squareFeet: 4680,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.2614,
    longitude: -157.806,
    featured: true,
    agentEmail: 'malia.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/diamond-head-cliffside.jpg',
        altText: 'Diamond Head Cliffside Villa infinity pool overlooking ocean cliffs',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Panoramic coastal living pavilion with seamless terrace flow',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Luxury soaking tub suite surrounded by tropical garden views',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Evening ocean-view lounge with modern minimalist finishes',
      },
    ],
  },
  {
    slug: 'kihei-maui-oceanfront-condo',
    name: 'Kihei Maui Oceanfront Condo',
    description:
      'Sun-drenched South Maui two-bedroom condo steps from Kamaole Beach with architectural louvered privacy screens, wrap-around shaded lanai, tropical palm courtyard, and turn-key vacation or seasonal ownership appeal.',
    address: '2481 South Kihei Road #308',
    city: 'Kihei',
    state: 'HI',
    postalCode: '96753',
    price: 1120000,
    beds: 2,
    baths: 2,
    squareFeet: 1280,
    category: 'Luxury',
    homeType: 'Condo',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 20.7644,
    longitude: -156.445,
    featured: false,
    agentEmail: 'malia.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/kihei-maui-ocean-condo.jpg',
        altText: 'Kihei Maui Oceanfront Condo contemporary balconies framed by palms',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Bright ocean-facing lounge with floor-to-ceiling coastal windows',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Relaxed coastal primary bedroom with woven natural accents',
      },
      {
        url: '/images/interiors/lanai-pool.jpg',
        altText: 'Resort pool deck framed by swaying palms',
      },
    ],
  },
  {
    slug: 'manoa-valley-modern-home',
    name: 'Manoa Valley Modern Home',
    description:
      'Custom timber-and-glass residence tucked in lush Manoa Valley minutes from UH Manoa and Punahou. Highlights include an expansive covered dining lanai, mature shade trees, double-height windows, and peaceful valley breezes.',
    address: '2918 East Manoa Road',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96822',
    price: 1680000,
    beds: 4,
    baths: 3.5,
    squareFeet: 2840,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.SALE,
    status: ListingStatus.PUBLISHED,
    latitude: 21.3156,
    longitude: -157.8087,
    featured: false,
    agentEmail: 'hannah.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/manoa-valley-modern.jpg',
        altText: 'Manoa Valley Modern Home cedar-and-glass contemporary pavilion',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Warm wood-beamed living space with generous daylight',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Modern white kitchen with granite prep island',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Primary spa bathroom looking into verdant garden foliage',
      },
    ],
  },
  {
    slug: 'hawaii-kai-marina-villa',
    name: 'Hawaii Kai Marina Villa',
    description:
      'Executive four-bedroom East Oahu rental villa with private lap pool, rooftop sun deck, sleek white architectural lines, and easy access to Koko Marina dining, Costco, and Sandy Beach.',
    address: '512 Lunalilo Home Road',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96825',
    price: 5800,
    beds: 4,
    baths: 3,
    squareFeet: 2650,
    category: 'Luxury',
    homeType: 'Single Family',
    listingType: ListingType.RENT,
    status: ListingStatus.PUBLISHED,
    latitude: 21.2812,
    longitude: -157.7042,
    featured: false,
    agentEmail: 'hannah.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/hawaii-kai-marina-villa.jpg',
        altText: 'Hawaii Kai Marina Villa crisp white architectural home with pool',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Light-filled contemporary living lounge with sea views',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Airy primary suite with serene minimalist styling',
      },
      {
        url: '/images/interiors/lanai-pool.jpg',
        altText: 'Resort-grade swimming pool and sunny palm deck',
      },
    ],
  },
  {
    slug: 'ewa-beach-coastal-residence',
    name: 'Ewa Beach Coastal Residence',
    description:
      'Architectural twilight-lit family rental near Ewa Beach golf fairways and Hoakalei Lagoon. Features privacy timber screening, enclosed paver courtyard, airy upstairs lounge, and quick West Oahu highway access.',
    address: '91-1015 Kaiwawao Street',
    city: 'Ewa Beach',
    state: 'HI',
    postalCode: '96706',
    price: 3950,
    beds: 3,
    baths: 2.5,
    squareFeet: 1890,
    category: 'Residential',
    homeType: 'Single Family',
    listingType: ListingType.RENT,
    status: ListingStatus.PENDING_REVIEW,
    latitude: 21.3156,
    longitude: -158.0072,
    featured: false,
    agentEmail: 'kai.agent@heyhomex.local',
    images: [
      {
        url: '/images/properties/ewa-beach-coastal-home.jpg',
        altText: 'Ewa Beach Coastal Residence warm twilight wood-and-glass facade',
      },
      {
        url: '/images/interiors/kitchen-island.jpg',
        altText: 'Bright open family kitchen with center island',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Spacious sunlit primary bedroom',
      },
      {
        url: '/images/interiors/spa-bathroom.jpg',
        altText: 'Contemporary walk-in shower and limestone vanity',
      },
    ],
  },
  {
    slug: 'kakaako-skyline-condo-loft',
    name: 'Kakaako Skyline Condo Loft',
    description:
      'Palm-framed urban condo loft in Honolulu’s Kakaʻako arts district with wide sliding terrace doors, fitness center, resident lounge, and walkable proximity to Ala Moana Beach Park and farmers markets.',
    address: '400 Keawe Street #902',
    city: 'Honolulu',
    state: 'HI',
    postalCode: '96813',
    price: 3150,
    beds: 2,
    baths: 2,
    squareFeet: 1040,
    category: 'Residential',
    homeType: 'Condo',
    listingType: ListingType.RENT,
    status: ListingStatus.DRAFT,
    latitude: 21.2945,
    longitude: -157.8567,
    featured: false,
    agentEmail: 'citizen.reviewer@heyhomex.local',
    images: [
      {
        url: '/images/properties/kakaako-skyline-loft.jpg',
        altText: 'Kakaako Skyline Condo Loft tropical palm-lined residential facade',
      },
      {
        url: '/images/interiors/condo-balcony.jpg',
        altText: 'Modern condo living space opening to bright coastal view',
      },
      {
        url: '/images/interiors/primary-bedroom.jpg',
        altText: 'Quiet minimalist loft bedroom',
      },
      {
        url: '/images/interiors/living-ocean.jpg',
        altText: 'Open-plan living and dining lounge',
      },
    ],
  },
];

export const SEED_VIDEO_CATEGORIES = [
  {
    slug: 'market-guides',
    name: 'Market guides',
    description: 'Practical island housing and neighborhood video guides.',
    image: '/images/videos/oahu-market-guide.jpg',
  },
  {
    slug: 'neighborhood-tours',
    name: 'Neighborhood tours',
    description:
      'Street-by-street walkthroughs of Oahu and neighbor-island communities.',
    image: '/images/videos/kailua-neighborhood.jpg',
  },
  {
    slug: 'military-relocation',
    name: 'Military relocation',
    description:
      'BAH budgeting, base commute corridors, and VA loan readiness for Hawaii PCS.',
    image: '/images/videos/military-pcs-hawaii.jpg',
  },
  {
    slug: 'investor-insights',
    name: 'Investor insights',
    description:
      'Cap-rate breakdowns, HOA assessments, and Honolulu condo rental yields.',
    image: '/images/videos/investor-condo-roi.jpg',
  },
  {
    slug: 'buyer-education',
    name: 'Buyer education',
    description:
      'Step-by-step explanations of Hawaii escrow, leasehold vs. fee simple, and inspections.',
    image: '/images/videos/home-buying-checklist.jpg',
  },
] as const;

export const SEED_VIDEOS: SeedVideoInput[] = [
  {
    id: 'video-market-guide',
    title: '2026 Oahu Market Guide',
    description:
      'Quarterly breakdown of Oahu single-family and condo inventory, median days on market, and pricing trends from Honolulu to Kapolei.',
    channelName: 'HeyHomex Insights',
    thumbnailUrl: '/images/videos/oahu-market-guide.jpg',
    playbackUrl: '/video/HomePageVideo.mp4',
    duration: '08:42',
    address: 'Downtown Honolulu, HI',
    latitude: 21.307,
    longitude: -157.858,
    userTypes: [RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR],
    categorySlugs: ['market-guides', 'investor-insights'],
    tagValues: ['Island living', 'First-time buyer'],
  },
  {
    id: 'video-neighborhood-tour',
    title: 'Kailua Neighborhood Tour',
    description:
      'Walk through Windward Oahu’s most sought-after coastal town, comparing Lanikai proximity, school zones, and trade-wind microclimates.',
    channelName: 'HeyHomex Local Tours',
    thumbnailUrl: '/images/videos/kailua-neighborhood.jpg',
    playbackUrl: '/video/HomeVideo.mp4',
    duration: '06:18',
    address: 'Kailua, HI',
    latitude: 21.402,
    longitude: -157.739,
    userTypes: [RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR],
    categorySlugs: ['neighborhood-tours'],
    tagValues: ['Island living', 'Ocean view', 'Family friendly'],
  },
  {
    id: 'video-home-buying',
    title: 'Home Buying Checklist',
    description:
      'Everything Hawaii buyers need before submitting an offer: fee-simple title checks, termite inspections, escrow timelines, and closing costs.',
    channelName: 'HeyHomex Insights',
    thumbnailUrl: '/images/videos/home-buying-checklist.jpg',
    playbackUrl: '/video/HomePageVideo.mp4',
    duration: '10:05',
    address: 'Mililani, HI',
    latitude: 21.451,
    longitude: -158.015,
    userTypes: [RoleSlug.KAMAINA, RoleSlug.MILITARY, RoleSlug.INVESTOR],
    categorySlugs: ['buyer-education', 'market-guides'],
    tagValues: ['First-time buyer', 'Family friendly'],
  },
  {
    id: 'video-military-pcs-oahu',
    title: 'Joint Base Pearl Harbor-Hickam PCS Housing Guide',
    description:
      'Compare Ewa Beach, Kapolei, Pearl City, and Mililani commute times, BAH alignment, and move-in timelines for incoming military families.',
    channelName: 'HeyHomex Military Desk',
    thumbnailUrl: '/images/videos/military-pcs-hawaii.jpg',
    playbackUrl: '/video/HomeVideo.mp4',
    duration: '09:24',
    address: 'Pearl City, HI',
    latitude: 21.3972,
    longitude: -157.9751,
    userTypes: [RoleSlug.MILITARY, RoleSlug.KAMAINA],
    categorySlugs: ['military-relocation', 'neighborhood-tours'],
    tagValues: ['VA Loan', 'Family friendly'],
  },
  {
    id: 'video-waikiki-condo-roi',
    title: 'Waikiki & Kakaako Condo Cash-Flow Breakdown',
    description:
      'Side-by-side analysis of Honolulu condo maintenance fees, reserve studies, zoning rules, and net rental yields for long-term investors.',
    channelName: 'HeyHomex Capital Brief',
    thumbnailUrl: '/images/videos/investor-condo-roi.jpg',
    playbackUrl: '/video/HomePageVideo.mp4',
    duration: '11:30',
    address: 'Waikiki, Honolulu, HI',
    latitude: 21.2793,
    longitude: -157.8292,
    userTypes: [RoleSlug.INVESTOR, RoleSlug.KAMAINA],
    categorySlugs: ['investor-insights', 'market-guides'],
    tagValues: ['Condo ROI', 'Ocean view'],
  },
  {
    id: 'video-north-shore-lifestyle',
    title: 'Living on Oahu North Shore: Haleiwa to Sunset Beach',
    description:
      'Explore rural coastal zoning, ocean-breeze architecture, surf-season traffic patterns, and long-term appreciation along Kamehameha Highway.',
    channelName: 'HeyHomex Local Tours',
    thumbnailUrl: '/images/videos/north-shore-living.jpg',
    playbackUrl: '/video/HomeVideo.mp4',
    duration: '07:50',
    address: 'Haleiwa, HI',
    latitude: 21.5928,
    longitude: -158.1034,
    userTypes: [RoleSlug.KAMAINA, RoleSlug.INVESTOR],
    categorySlugs: ['neighborhood-tours'],
    tagValues: ['North Shore', 'Ocean view', 'Island living'],
  },
  {
    id: 'video-va-loan-hawaii',
    title: 'Using Your VA Loan Benefit in Hawaii',
    description:
      'How zero-down VA entitlement, Hawaii county loan limits, and VA condo approval lists help service members buy confidently on Oahu.',
    channelName: 'HeyHomex Military Desk',
    thumbnailUrl: '/images/properties/kapolei-modern-suburban.jpg',
    playbackUrl: '/video/HomePageVideo.mp4',
    duration: '08:15',
    address: 'Kapolei, HI',
    latitude: 21.3356,
    longitude: -158.0581,
    userTypes: [RoleSlug.MILITARY, RoleSlug.KAMAINA],
    categorySlugs: ['military-relocation', 'buyer-education'],
    tagValues: ['VA Loan', 'Solar ready'],
  },
  {
    id: 'video-kaneohe-windward-tour',
    title: 'Windward Oahu Commute & School Overview',
    description:
      'Compare H-3, Likelike, and Pali Highway commutes from Kaneohe and Kailua to downtown Honolulu alongside local parks and bayfront living.',
    channelName: 'HeyHomex Local Tours',
    thumbnailUrl: '/images/properties/kaneohe-bayview-home.jpg',
    playbackUrl: '/video/HomeVideo.mp4',
    duration: '06:55',
    address: 'Kaneohe, HI',
    latitude: 21.4181,
    longitude: -157.8036,
    userTypes: [RoleSlug.KAMAINA, RoleSlug.MILITARY],
    categorySlugs: ['neighborhood-tours', 'market-guides'],
    tagValues: ['Island living', 'Family friendly'],
  },
  {
    id: 'video-kahala-luxury-walkthrough',
    title: 'Kahala & Diamond Head Luxury Market Briefing',
    description:
      'An inside look at Honolulu’s trophy coastal estates, architectural renovation trends, and off-market luxury inventory in East Oahu.',
    channelName: 'HeyHomex Capital Brief',
    thumbnailUrl: '/images/properties/kahala-luxury-estate.jpg',
    playbackUrl: '/video/HomePageVideo.mp4',
    duration: '12:10',
    address: 'Kahala, Honolulu, HI',
    latitude: 21.2725,
    longitude: -157.7854,
    userTypes: [RoleSlug.INVESTOR, RoleSlug.KAMAINA],
    categorySlugs: ['investor-insights', 'market-guides'],
    tagValues: ['Ocean view', 'Condo ROI'],
  },
];

export const SEED_CMS_OPTIONS: Array<[CmsOptionType, string]> = [
  [CmsOptionType.GENDER, 'Prefer not to say'],
  [CmsOptionType.GENDER, 'Female'],
  [CmsOptionType.GENDER, 'Male'],
  [CmsOptionType.GENDER, 'Non-binary'],
  [CmsOptionType.RELIGION, 'Prefer not to say'],
  [CmsOptionType.RELIGION, 'Christianity'],
  [CmsOptionType.RELIGION, 'Buddhism'],
  [CmsOptionType.RELIGION, 'Hinduism'],
  [CmsOptionType.RELIGION, 'Islam'],
  [CmsOptionType.RELIGION, 'Spiritual'],
  [CmsOptionType.TAG, 'Island living'],
  [CmsOptionType.TAG, 'Ocean view'],
  [CmsOptionType.TAG, 'VA Loan'],
  [CmsOptionType.TAG, 'First-time buyer'],
  [CmsOptionType.TAG, 'Condo ROI'],
  [CmsOptionType.TAG, 'Family friendly'],
  [CmsOptionType.TAG, 'North Shore'],
  [CmsOptionType.TAG, 'Solar ready'],
  [CmsOptionType.YEAR, '2024'],
  [CmsOptionType.YEAR, '2025'],
  [CmsOptionType.YEAR, '2026'],
  [CmsOptionType.YEAR, '2027'],
  [CmsOptionType.PROFESSION, 'Real estate professional'],
  [CmsOptionType.PROFESSION, 'Software engineer'],
  [CmsOptionType.PROFESSION, 'Active-duty military'],
  [CmsOptionType.PROFESSION, 'Healthcare specialist'],
  [CmsOptionType.PROFESSION, 'Real estate investor'],
  [CmsOptionType.PROFESSION, 'Hospitality manager'],
  [CmsOptionType.PROFESSION, 'Educator'],
];

export const SEED_CMS_CATEGORIES = [
  {
    type: CmsCategoryType.EVENT,
    title: 'Open houses',
    slug: 'open-houses',
    description: 'Weekend property previews and guided island home tours.',
  },
  {
    type: CmsCategoryType.EVENT,
    title: 'Buyer workshops',
    slug: 'buyer-workshops',
    description: 'Live financing, VA loan, and escrow readiness seminars.',
  },
  {
    type: CmsCategoryType.EVENT,
    title: 'Investor briefings',
    slug: 'investor-briefings',
    description: 'Quarterly Oahu and Maui rental-yield roundtable sessions.',
  },
  {
    type: CmsCategoryType.NEWS,
    title: 'Market updates',
    slug: 'market-updates',
    description: 'Monthly Hawaii housing supply, rate, and pricing briefings.',
  },
  {
    type: CmsCategoryType.NEWS,
    title: 'Policy & zoning',
    slug: 'policy-zoning',
    description: 'Honolulu county short-term rental, solar, and tax updates.',
  },
  {
    type: CmsCategoryType.NEWS,
    title: 'Community spotlights',
    slug: 'community-spotlights',
    description: 'New neighborhood amenities, transit updates, and local guides.',
  },
  {
    type: CmsCategoryType.PORTFOLIO,
    title: 'Residential highlights',
    slug: 'residential-highlights',
    description: 'Selected residential property stories and case studies.',
  },
  {
    type: CmsCategoryType.PORTFOLIO,
    title: 'Military relocations',
    slug: 'military-relocations',
    description: 'Successful PCS transitions across Oahu military corridors.',
  },
  {
    type: CmsCategoryType.PORTFOLIO,
    title: 'Investment acquisitions',
    slug: 'investment-acquisitions',
    description: 'Income-producing condos and multi-generational homes.',
  },
  {
    type: CmsCategoryType.TUTORIAL,
    title: 'Buying guides',
    slug: 'buying-guides',
    description: 'Step-by-step video walkthroughs for Hawaii homebuyers.',
  },
  {
    type: CmsCategoryType.TUTORIAL,
    title: 'Financing & VA loans',
    slug: 'financing-va-loans',
    description: 'Practical guides for pre-approval, BAH, and closing costs.',
  },
  {
    type: CmsCategoryType.TUTORIAL,
    title: 'Agent & advertiser tools',
    slug: 'agent-advertiser-tools',
    description: 'Platform tutorials for listings, leads, and campaign setup.',
  },
] as const;

export const SEED_CMS_CONTENT = {
  events: [
    {
      slug: 'hawaii-homebuyer-workshop',
      title: 'Hawaii Homebuyer Workshop',
      categorySlug: 'open-houses',
      photo: '/images/cms/open-house-event.jpg',
      description:
        'Meet local specialists and learn how financing, escrow, inspections, and closing work in Hawaii.',
      sessionId: 'reviewer-homebuyer-workshop-session',
      venue: 'Kapolei Community Center, Oahu',
      startDate: '2026-09-12T18:00:00.000Z',
      endDate: '2026-09-12T20:00:00.000Z',
    },
    {
      slug: 'kailua-weekend-open-house-tour',
      title: 'Kailua Coastal Open House Showcase',
      categorySlug: 'open-houses',
      photo: '/images/properties/quiet-kailua-family-home.jpg',
      description:
        'Tour four Windward Oahu family homes in one afternoon with local MLS and HeyHomex advisors on site.',
      sessionId: 'seed-event-kailua-open-house-session',
      venue: '624 Kuulei Road, Kailua, HI',
      startDate: '2026-10-03T19:00:00.000Z',
      endDate: '2026-10-03T23:00:00.000Z',
    },
    {
      slug: 'oahu-military-pcs-housing-clinic',
      title: 'Oahu Military PCS & VA Loan Clinic',
      categorySlug: 'buyer-workshops',
      photo: '/images/properties/kapolei-modern-suburban.jpg',
      description:
        'Dedicated Q&A for relocating service members covering BAH budgets, VA appraisal timelines, and West Oahu commutes.',
      sessionId: 'seed-event-military-pcs-session',
      venue: 'Pearl Harbor Civic Pavilion, Honolulu',
      startDate: '2026-10-18T17:30:00.000Z',
      endDate: '2026-10-18T19:30:00.000Z',
    },
    {
      slug: 'honolulu-investor-yield-summit',
      title: 'Honolulu Condo & Multi-Unit Investor Briefing',
      categorySlug: 'investor-briefings',
      photo: '/images/properties/downtown-investment-condo.jpg',
      description:
        'Compare long-term rental yields, HOA reserve health, and Kakaʻako redevelopment momentum with island analysts.',
      sessionId: 'seed-event-investor-summit-session',
      venue: 'Kakaako Innovation Loft, Honolulu',
      startDate: '2026-11-07T18:00:00.000Z',
      endDate: '2026-11-07T20:30:00.000Z',
    },
  ],
  news: [
    {
      slug: 'oahu-market-momentum',
      title: 'Oahu Market Momentum: What Buyers Should Watch',
      categorySlug: 'market-updates',
      photo: '/images/cms/hawaii-market-news.jpg',
      thumbnailImage: '/images/videos/oahu-market-guide.jpg',
      body: 'A concise local-market briefing covering inventory, negotiation windows, and the signals buyers can use when planning their next move across Honolulu, Kailua, and Kapolei.',
      onHeadline: true,
      seo: {
        description: 'A practical Oahu housing-market update for buyers.',
        og_title: 'Oahu Market Momentum',
        keywords: 'Oahu real estate, Hawaii homebuyers, market update',
        robots: 'index,follow',
      },
    },
    {
      slug: 'hawaii-solar-incentives-home-value',
      title: 'How Rooftop Solar Adds Resale Value Across West Oahu',
      categorySlug: 'policy-zoning',
      photo: '/images/ads/solar-hawaii-homes.jpg',
      thumbnailImage: '/images/properties/kapolei-modern-suburban.jpg',
      body: 'Owned photovoltaic systems with battery backup continue to command faster closings in Kapolei, Ewa Beach, and Mililani as buyers evaluate monthly utility savings.',
      onHeadline: false,
      seo: {
        description: 'Understanding PV solar ownership and resale premiums in Hawaii.',
        og_title: 'Rooftop Solar & Hawaii Home Value',
        keywords: 'Hawaii solar homes, Kapolei real estate, utility savings',
        robots: 'index,follow',
      },
    },
    {
      slug: 'windward-oahu-school-and-commute-guide',
      title: 'Windward Oahu Guide: Comparing Kailua and Kaneohe Living',
      categorySlug: 'community-spotlights',
      photo: '/images/properties/kaneohe-bayview-home.jpg',
      thumbnailImage: '/images/videos/kailua-neighborhood.jpg',
      body: 'From bayfront mornings in Kaneohe to Kailua’s beach bike paths, discover how microclimates, H-3 access, and neighborhood parks shape family decisions.',
      onHeadline: true,
      seo: {
        description: 'Side-by-side neighborhood guide for Kailua and Kaneohe.',
        og_title: 'Windward Oahu Living Guide',
        keywords: 'Kailua, Kaneohe, Windward Oahu neighborhoods',
        robots: 'index,follow',
      },
    },
    {
      slug: 'understanding-fee-simple-vs-leasehold-honolulu',
      title: 'Fee Simple vs. Leasehold Condos in Honolulu Explained',
      categorySlug: 'policy-zoning',
      photo: '/images/properties/waikiki-rental-opportunity.jpg',
      thumbnailImage: '/images/videos/investor-condo-roi.jpg',
      body: 'Before comparing Waikiki and Downtown condo prices, learn how lease-rent renegotiation dates and fee-conversion options affect financing and long-term equity.',
      onHeadline: false,
      seo: {
        description: 'A plain-English guide to fee simple and leasehold ownership in Hawaii.',
        og_title: 'Fee Simple vs Leasehold in Hawaii',
        keywords: 'Hawaii leasehold, fee simple condo, Waikiki real estate',
        robots: 'index,follow',
      },
    },
  ],
  portfolios: [
    {
      slug: 'island-family-relocation',
      title: 'Island Family Relocation',
      categorySlug: 'residential-highlights',
      photo: '/images/cms/family-relocation-story.jpg',
      description:
        'A guided search and relocation plan that helped a family compare communities, shortlist homes, and prepare for closing in Kailua.',
      clientName: 'Reviewer Family',
      projectUrl: 'https://heyhomex.example/stories/island-family-relocation',
      completionDate: '2026-06-30T00:00:00.000Z',
      technologies:
        'Neighborhood matching, property comparisons, relocation planning',
    },
    {
      slug: 'pearl-harbor-pcs-fast-close',
      title: 'Pearl Harbor PCS 28-Day Close',
      categorySlug: 'military-relocations',
      photo: '/images/properties/pearl-city-townhome.jpg',
      description:
        'Remote video tours, VA pre-approval coordination, and commute scoring enabled an incoming Navy family to close on a solar-equipped West Oahu home before arrival.',
      clientName: 'Thompson Household',
      projectUrl: 'https://heyhomex.example/stories/pearl-harbor-pcs',
      completionDate: '2026-08-15T00:00:00.000Z',
      technologies: 'VA loan readiness, virtual walkthroughs, base commute mapping',
    },
    {
      slug: 'kakaako-yield-condo-acquisition',
      title: 'Kakaako Long-Term Rental Acquisition',
      categorySlug: 'investment-acquisitions',
      photo: '/images/properties/downtown-investment-condo.jpg',
      description:
        'Evaluated twelve Honolulu high-rise towers on reserve health, HOA ratio, and tenant demand to acquire a turnkey two-bedroom unit with steady cash flow.',
      clientName: 'Pacific Horizon Holdings',
      projectUrl: 'https://heyhomex.example/stories/kakaako-yield-acquisition',
      completionDate: '2026-09-20T00:00:00.000Z',
      technologies: 'Cash-flow modeling, HOA audit, Honolulu rental analytics',
    },
    {
      slug: 'kahala-multigenerational-upgrade',
      title: 'Kahala Multi-Generational Estate Transition',
      categorySlug: 'residential-highlights',
      photo: '/images/properties/kahala-luxury-estate.jpg',
      description:
        'Coordinated simultaneous sale and purchase timelines so an extended Kamaʻaina family could move into a single-level courtyard estate with guest quarters.',
      clientName: 'Kealoha Ohana',
      projectUrl: 'https://heyhomex.example/stories/kahala-estate-transition',
      completionDate: '2026-10-12T00:00:00.000Z',
      technologies: 'Contingent closing coordination, estate inspection, lifestyle scoring',
    },
  ],
  tutorials: [
    {
      slug: 'understanding-hawaii-escrow',
      title: 'Understanding Hawaii Escrow',
      categorySlug: 'buying-guides',
      coverPhoto: '/images/cms/escrow-compliance-docs.jpg',
      embedCode: '/video/HomePageVideo.mp4',
    },
    {
      slug: 'how-to-read-lifestyle-fit-scores',
      title: 'How to Read Your Lifestyle Fit Report',
      categorySlug: 'buying-guides',
      coverPhoto: '/images/videos/oahu-market-guide.jpg',
      embedCode: '/video/HomeVideo.mp4',
    },
    {
      slug: 'va-loan-preapproval-walkthrough',
      title: 'VA Loan Pre-Approval Walkthrough for Oahu Buyers',
      categorySlug: 'financing-va-loans',
      coverPhoto: '/images/videos/military-pcs-hawaii.jpg',
      embedCode: '/video/HomePageVideo.mp4',
    },
    {
      slug: 'launching-high-performing-ad-campaigns',
      title: 'Launching Targeted Real-Estate Campaigns on HeyHomex',
      categorySlug: 'agent-advertiser-tools',
      coverPhoto: '/images/ads/mortgage-financing.jpg',
      embedCode: '/video/HomeVideo.mp4',
    },
  ],
} as const;

export const SEED_MESSAGE_TEMPLATES = [
  {
    id: 'reviewer-email-template-1',
    type: MessageTemplateType.EMAIL,
    slug: 'welcome-to-heyhomex',
    name: 'Welcome to HeyHomex',
    emailSubject: 'Welcome to your HeyHomex workspace',
    body: 'Hi {{first_name}}, your reviewer-safe HeyHomex workspace is ready.',
  },
  {
    id: 'seed-email-template-tour-confirmed',
    type: MessageTemplateType.EMAIL,
    slug: 'property-tour-confirmation',
    name: 'Property tour confirmation',
    emailSubject: 'Your Oahu property tour is confirmed',
    body: 'Aloha {{first_name}}, your tour for {{property_name}} with {{agent_name}} is confirmed for {{tour_time}}.',
  },
  {
    id: 'seed-email-template-report-ready',
    type: MessageTemplateType.EMAIL,
    slug: 'lifestyle-report-ready',
    name: 'Lifestyle fit report ready',
    emailSubject: 'Your HeyHomex Lifestyle Fit Report is ready',
    body: 'Hi {{first_name}}, your personalized fit score and neighborhood breakdown for {{property_name}} is ready to review.',
  },
  {
    id: 'reviewer-sms-template-1',
    type: MessageTemplateType.SMS,
    slug: 'tour-reminder',
    name: 'Tour reminder',
    emailSubject: null,
    body: 'HeyHomex reminder: your property tour is scheduled for {{tour_time}}.',
  },
  {
    id: 'seed-sms-template-lead-alert',
    type: MessageTemplateType.SMS,
    slug: 'agent-new-lead-alert',
    name: 'Agent new lead alert',
    emailSubject: null,
    body: 'HeyHomex Lead: {{requester_name}} inquired about {{property_name}}. Open Agent Leads to respond.',
  },
  {
    id: 'seed-sms-template-ad-approved',
    type: MessageTemplateType.SMS,
    slug: 'campaign-approval-notice',
    name: 'Campaign approval notice',
    emailSubject: null,
    body: 'HeyHomex Ads: Your campaign "{{campaign_title}}" has been approved and is ready to run.',
  },
] as const;

export const SEED_COUNTRIES = [
  {
    numCode: 840,
    alpha2Code: 'US',
    alpha3Code: 'USA',
    enShortName: 'United States',
    nationality: 'American',
  },
  {
    numCode: 124,
    alpha2Code: 'CA',
    alpha3Code: 'CAN',
    enShortName: 'Canada',
    nationality: 'Canadian',
  },
  {
    numCode: 392,
    alpha2Code: 'JP',
    alpha3Code: 'JPN',
    enShortName: 'Japan',
    nationality: 'Japanese',
  },
  {
    numCode: 36,
    alpha2Code: 'AU',
    alpha3Code: 'AUS',
    enShortName: 'Australia',
    nationality: 'Australian',
  },
  {
    numCode: 826,
    alpha2Code: 'GB',
    alpha3Code: 'GBR',
    enShortName: 'United Kingdom',
    nationality: 'British',
  },
  {
    numCode: 410,
    alpha2Code: 'KR',
    alpha3Code: 'KOR',
    enShortName: 'South Korea',
    nationality: 'South Korean',
  },
  {
    numCode: 608,
    alpha2Code: 'PH',
    alpha3Code: 'PHL',
    enShortName: 'Philippines',
    nationality: 'Filipino',
  },
  {
    numCode: 50,
    alpha2Code: 'BD',
    alpha3Code: 'BGD',
    enShortName: 'Bangladesh',
    nationality: 'Bangladeshi',
  },
] as const;

export const SEED_CURRENCIES = [
  { code: 'USD', name: 'US Dollar', exchangeRate: 1 },
  { code: 'CAD', name: 'Canadian Dollar', exchangeRate: 1.38 },
  { code: 'JPY', name: 'Japanese Yen', exchangeRate: 152.5 },
  { code: 'AUD', name: 'Australian Dollar', exchangeRate: 1.54 },
  { code: 'GBP', name: 'British Pound', exchangeRate: 0.79 },
  { code: 'EUR', name: 'Euro', exchangeRate: 0.92 },
] as const;

export const SEED_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'haw', name: 'Hawaiian (ʻŌlelo Hawaiʻi)' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'tl', name: 'Tagalog' },
] as const;

export const SEED_FAQS = [
  {
    categorySlug: 'getting-started',
    categoryName: 'Getting started',
    sortOrder: 0,
    items: [
      {
        question: 'How do I save a property?',
        answer:
          'Sign in to a citizen persona and select the heart icon on any property card or detail page to add it to your favorites shortlist.',
      },
      {
        question: 'What is the difference between Kamaʻaina, Military, and Investor workspaces?',
        answer:
          'Each workspace tailors market videos, saved workflows, and Lifestyle Fit Reports to your primary goal—local family living, military PCS relocation, or investment returns.',
      },
      {
        question: 'Can I switch roles without creating another account?',
        answer:
          'Yes. Accounts with multiple enabled personas can switch seamlessly from the workspace header without losing saved favorites or onboarding preferences.',
      },
    ],
  },
  {
    categorySlug: 'buying-in-hawaii',
    categoryName: 'Buying in Hawaii',
    sortOrder: 1,
    items: [
      {
        question: 'What does Fee Simple mean on Hawaii listings?',
        answer:
          'Fee Simple means you own both the structure and the land underneath outright, unlike Leasehold properties where land is leased for a fixed term.',
      },
      {
        question: 'How long does escrow typically take on Oahu?',
        answer:
          'Most financed residential transactions in Hawaii close in 30 to 45 days, including termite inspection, survey/staking, and seller disclosure review.',
      },
      {
        question: 'How does the Lifestyle Fit Report score a property?',
        answer:
          'It evaluates five transparent dimensions—budget alignment, home type, preferred area, bedrooms, and lifestyle fit—using your onboarding profile and listing facts.',
      },
    ],
  },
  {
    categorySlug: 'military-pcs',
    categoryName: 'Military relocation & PCS',
    sortOrder: 2,
    items: [
      {
        question: 'Which neighborhoods are closest to Joint Base Pearl Harbor-Hickam?',
        answer:
          'Pearl City, Aiea, Ewa Beach, Kapolei, and Mililani are popular military communities offering 15–35 minute commutes depending on gate hours.',
      },
      {
        question: 'Can I schedule virtual tours with an agent before arriving on island?',
        answer:
          'Yes. Open any agent profile or property page to submit a tour inquiry and request a live video walkthrough scheduled in Hawaii Standard Time.',
      },
      {
        question: 'Are VA loans accepted on Oahu condos?',
        answer:
          'Many Oahu condominium towers are VA-approved. Filter for Condo listings and ask a HeyHomex agent to verify current VA building eligibility.',
      },
    ],
  },
  {
    categorySlug: 'agents-and-advertisers',
    categoryName: 'Agents & advertisers',
    sortOrder: 3,
    items: [
      {
        question: 'How is a HeyHomex Agent different from an MLS Agent?',
        answer:
          'HeyHomex registered agents maintain verified platform profiles with direct lead pipelines, calendar scheduling, and active listing management.',
      },
      {
        question: 'How are advertising impressions and clicks billed?',
        answer:
          'Advertisers fund campaign budgets in advance; each impression (CPM) and click (CPC) is logged transparently in the campaign ledger against your remaining balance.',
      },
      {
        question: 'How do I connect Google Calendar to my Agent schedule?',
        answer:
          'Open Agent Calendar and select Connect Google Calendar to sync confirmed property tours and client follow-ups.',
      },
    ],
  },
] as const;

export const SEED_SEO_METAS = [
  {
    slug: 'home',
    title: 'HeyHomex — Home Starts Here',
    description:
      'Explore island homes, neighborhood insights, and trusted real-estate professionals with HeyHomex.',
    ogTitle: 'Find your next island home with HeyHomex',
    ogDescription:
      'Search homes, compare neighborhoods, and connect with trusted local agents.',
    ogImage: '/images/covers/honolulu-skyline-cover.jpg',
    ogImageAlt: 'Honolulu and Diamond Head aerial coastline view',
    ogUrl: 'https://heyhomex.example/',
    keywords: 'island homes, Hawaii real estate, Oahu neighborhoods, local agents',
  },
  {
    slug: 'search',
    title: 'Search Hawaii Homes & Rentals — HeyHomex',
    description:
      'Browse Oahu and Maui single-family homes and condos for sale or rent with interactive map search and lifestyle scoring.',
    ogTitle: 'Search Oahu & Maui Listings on HeyHomex',
    ogDescription:
      'Filter Hawaii properties by neighborhood, price, home type, and map bounds.',
    ogImage: '/images/properties/ocean-view-modern-retreat.jpg',
    ogImageAlt: 'Ocean View Modern Retreat in Honolulu, Hawaii',
    ogUrl: 'https://heyhomex.example/search',
    keywords: 'Honolulu homes for sale, Kailua houses, Waikiki rentals, map search',
  },
  {
    slug: 'agents',
    title: 'Hawaii Real Estate Agents Directory — HeyHomex',
    description:
      'Compare verified HeyHomex and MLS real estate advisors across Honolulu, Windward Oahu, West Oahu, and Maui.',
    ogTitle: 'Meet Trusted Hawaii Real Estate Advisors',
    ogDescription:
      'Connect with specialists in Kamaʻaina homes, military PCS, and investment condos.',
    ogImage: '/images/covers/hawaii-coast-cover.jpg',
    ogImageAlt: 'Golden sunset over Oahu coastline and palm trees',
    ogUrl: 'https://heyhomex.example/kamaina/agents',
    keywords: 'Hawaii realtors, Oahu MLS agents, military relocation agent Hawaii',
  },
  {
    slug: 'videos',
    title: 'Oahu Neighborhood & Market Video Library — HeyHomex',
    description:
      'Watch local market briefings, Kailua and North Shore neighborhood tours, VA loan walkthroughs, and condo ROI analyses.',
    ogTitle: 'Hawaii Real Estate Video Guides — HeyHomex',
    ogDescription:
      'Explore curated island housing and neighborhood intelligence videos.',
    ogImage: '/images/videos/oahu-market-guide.jpg',
    ogImageAlt: 'Aerial view of Honolulu harbor and residential skyline',
    ogUrl: 'https://heyhomex.example/kamaina/videos',
    keywords: 'Oahu market videos, Kailua tour, Hawaii real estate guides',
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy — HeyHomex',
    description:
      'Learn how HeyHomex protects account preferences, saved searches, inquiries, and billing records.',
    ogTitle: 'HeyHomex Privacy Policy',
    ogDescription: 'Clear data handling and privacy standards for HeyHomex members.',
    ogImage: '/images/home/background.png',
    ogImageAlt: 'Aerial view of Oahu coastal neighborhood',
    ogUrl: 'https://heyhomex.example/privacy-policy',
    keywords: 'HeyHomex privacy, data protection, real estate platform security',
  },
  {
    slug: 'terms-and-conditions',
    title: 'Terms & Conditions — HeyHomex',
    description:
      'Review platform terms governing property discovery, agent inquiries, advertising campaigns, and subscriptions.',
    ogTitle: 'HeyHomex Terms & Conditions',
    ogDescription: 'Platform terms for buyers, agents, and advertisers on HeyHomex.',
    ogImage: '/images/home/background.png',
    ogImageAlt: 'Aerial view of Oahu coastal neighborhood',
    ogUrl: 'https://heyhomex.example/terms-and-conditions',
    keywords: 'HeyHomex terms, service agreement, real estate portal terms',
  },
] as const;
