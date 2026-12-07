/**
 * Static demo content for the seed script. Everything here is fictional.
 * Dates are expressed relative to "now" (daysAgo / inDays) so the demo always looks fresh,
 * except community creation dates, which follow the project brief.
 */

export const DEMO_PASSWORD = 'Demo@123';
export const ADMIN_PASSWORD = 'Admin@123';

/* ------------------------------------------------------------------ */
/* Places                                                              */
/* ------------------------------------------------------------------ */

const AP = 'Andhra Pradesh';
const TG = 'Telangana';

/** Hometowns users can come from. Keys are referenced by communities. */
export const HOMETOWNS = {
  nunna: { village: 'Nunna', city: 'Vijayawada', district: 'Krishna', state: AP, country: 'India' },
  guntur: { village: '', city: 'Guntur', district: 'Guntur', state: AP, country: 'India' },
  tenali: { village: '', city: 'Tenali', district: 'Guntur', state: AP, country: 'India' },
  vijayawada: { village: '', city: 'Vijayawada', district: 'NTR', state: AP, country: 'India' },
  mangalagiri: { village: '', city: 'Mangalagiri', district: 'Guntur', state: AP, country: 'India' },
  warangal: { village: '', city: 'Warangal', district: 'Warangal', state: TG, country: 'India' },
  kakinada: { village: '', city: 'Kakinada', district: 'Kakinada', state: AP, country: 'India' },
  ongole: { village: '', city: 'Ongole', district: 'Prakasam', state: AP, country: 'India' },
  nellore: { village: '', city: 'Nellore', district: 'Nellore', state: AP, country: 'India' },
  rajahmundry: { village: '', city: 'Rajahmundry', district: 'East Godavari', state: AP, country: 'India' },
  karimnagar: { village: '', city: 'Karimnagar', district: 'Karimnagar', state: TG, country: 'India' },
  pedakakani: { village: 'Pedakakani', city: 'Guntur', district: 'Guntur', state: AP, country: 'India' },
  eluru: { village: '', city: 'Eluru', district: 'Eluru', state: AP, country: 'India' },
};

/** Hometown keys for the 36 generated users, in order (controls how many natives each community gets). */
export const GENERATED_HOMETOWN_PLAN = [
  'nunna', 'guntur', 'vijayawada', 'tenali', 'mangalagiri', 'warangal',
  'kakinada', 'guntur', 'vijayawada', 'nunna', 'tenali', 'guntur',
  'vijayawada', 'mangalagiri', 'warangal', 'kakinada', 'nunna', 'guntur',
  'vijayawada', 'tenali', 'ongole', 'nellore', 'pedakakani', 'rajahmundry',
  'vijayawada', 'guntur', 'nunna', 'tenali', 'mangalagiri', 'warangal',
  'kakinada', 'karimnagar', 'eluru', 'vijayawada', 'guntur', 'nellore',
];

export const CURRENT_CITIES = [
  'Bengaluru', 'Hyderabad', 'Chennai', 'Pune', 'Vijayawada', 'Guntur', 'Bengaluru', 'Hyderabad',
  'Dubai', 'Austin', 'London', 'Bengaluru', 'Hyderabad', 'Mumbai', 'Visakhapatnam', 'Bengaluru',
  'New Jersey', 'Singapore', 'Hyderabad', 'Chennai', 'Bengaluru', 'Toronto', 'Pune', 'Melbourne',
];

export const FIRST_NAMES = [
  'Venkata', 'Sravani', 'Naveen', 'Lakshmi', 'Srinivas', 'Divya', 'Harsha', 'Padmavathi', 'Rajesh',
  'Keerthi', 'Mahesh', 'Bhavani', 'Sai', 'Anusha', 'Prasad', 'Swathi', 'Chaitanya', 'Revathi',
  'Teja', 'Madhavi', 'Gopi', 'Sirisha', 'Vamsi', 'Hema', 'Ramesh', 'Kavya', 'Pavan', 'Sneha',
  'Aditya', 'Mounika', 'Sudheer', 'Lavanya', 'Karthik', 'Sowmya', 'Nagarjuna', 'Deepika',
];

export const LAST_NAMES = [
  'Ramana', 'Reddy', 'Chowdary', 'Naidu', 'Varma', 'Rao', 'Murthy', 'Prasad', 'Sastry', 'Babu',
  'Gupta', 'Yadav', 'Raju', 'Setty', 'Kumar', 'Krishna', 'Nayak',
];

export const BIO_TEMPLATES = [
  'Born and raised in {home}, now building a life in {city}. Always happy to help folks from back home.',
  '{home} at heart, {city} by address. I miss the evening chai at the bus stand.',
  'Software engineer in {city}. Organising {home} meetups whenever I can.',
  'Teacher, foodie and festival lover from {home}. Currently in {city}.',
  'Moved from {home} to {city} for work. Here to stay connected with my roots.',
  'Volunteer, cricket fan and proud {home} native living in {city}.',
  'Doctor based in {city}. Grew up in {home} and still visit every Sankranti.',
  'Small business owner. {home} born, {city} based. Ask me about local food spots!',
  'Civil engineer passionate about better roads and clean water for {home}.',
  'Photographer capturing the colours of {home} festivals. Living in {city}.',
  'Retired bank manager from {home}. Love sharing old stories of our town.',
  'Final year student in {city}. {home} forever.',
];

/* ------------------------------------------------------------------ */
/* Demo accounts                                                       */
/* ------------------------------------------------------------------ */

export const DEMO_USERS = [
  {
    key: 'admin',
    name: 'Anand Rao',
    email: 'admin@hometownhub.dev',
    password: ADMIN_PASSWORD,
    role: 'platform_admin',
    hometown: HOMETOWNS.vijayawada,
    currentCity: 'Hyderabad',
    avatar: 12,
    bio: 'Platform admin at Hometown Hub. Grew up near Benz Circle in Vijayawada and want every hometown to have a warm corner online.',
    joinedDaysAgo: 140,
  },
  {
    key: 'priya',
    name: 'Priya Sharma',
    email: 'priya@hometownhub.dev',
    password: DEMO_PASSWORD,
    hometown: HOMETOWNS.guntur,
    currentCity: 'Bengaluru',
    avatar: 47,
    bio: 'Product manager in Bengaluru, Guntur girl forever. I run the Guntur Diaspora Hub and Tenali Townsfolk communities.',
    joinedDaysAgo: 110,
  },
  {
    key: 'kiran',
    name: 'Kiran Reddy',
    email: 'kiran@hometownhub.dev',
    password: DEMO_PASSWORD,
    hometown: HOMETOWNS.guntur,
    currentCity: 'Dubai',
    avatar: 33,
    bio: 'Civil engineer in Dubai. Moderator at Guntur Diaspora Hub. Ask me anything about working in the Gulf.',
    joinedDaysAgo: 100,
  },
  {
    key: 'ravi',
    name: 'Ravi Kumar',
    email: 'ravi@hometownhub.dev',
    password: DEMO_PASSWORD,
    hometown: HOMETOWNS.guntur,
    currentCity: 'Bengaluru',
    avatar: 59,
    bio: 'Backend developer in Bengaluru. Grew up near Brodipet in Guntur. Weekend cricketer and Mirchi bajji connoisseur.',
    joinedDaysAgo: 90,
  },
];

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export const CATEGORIES = [
  { name: 'Village', type: 'community', icon: 'home', description: 'Close-knit village communities' },
  { name: 'Town', type: 'community', icon: 'building-2', description: 'Towns and municipalities' },
  { name: 'City', type: 'community', icon: 'landmark', description: 'Cities and their neighbourhoods' },
  { name: 'Diaspora', type: 'community', icon: 'globe', description: 'Natives living away from home' },
  { name: 'Alumni', type: 'community', icon: 'graduation-cap', description: 'School and college alumni groups' },
  { name: 'Culture', type: 'community', icon: 'sparkles', description: 'Heritage, arts and traditions' },
  { name: 'News', type: 'post', icon: 'newspaper', description: 'Local news and updates' },
  { name: 'Events', type: 'post', icon: 'calendar', description: 'Meetups, functions and gatherings' },
  { name: 'Help & Support', type: 'post', icon: 'life-buoy', description: 'Ask for or offer help' },
  { name: 'Culture & Festivals', type: 'post', icon: 'party-popper', description: 'Festivals, temples and traditions' },
  { name: 'Jobs', type: 'post', icon: 'briefcase', description: 'Openings and referrals' },
  { name: 'Lost & Found', type: 'post', icon: 'search', description: 'Lost or found something?' },
  { name: 'Civic Issues', type: 'post', icon: 'megaphone', description: 'Roads, water, power and sanitation' },
  { name: 'Buy & Sell', type: 'post', icon: 'shopping-bag', description: 'Local buying and selling' },
];

/* ------------------------------------------------------------------ */
/* Communities                                                         */
/* ------------------------------------------------------------------ */

/**
 * admin / moderators: demo user keys, or { native: n } meaning "the n-th generated native of homeKey".
 * natives: hometown keys whose users are very likely to join. extras: chance others join.
 */
export const COMMUNITIES = [
  {
    name: 'Nunna Village Connect',
    slug: 'nunna-village-connect',
    description:
      'Updates, festivals and help for people from Nunna. Whether you still live by the mango orchards or moved to a big city years ago, this is where Nunna keeps in touch. Share village news, ask for a hand, and never miss a festival back home.',
    location: { village: 'Nunna', city: 'Vijayawada', district: 'Krishna', state: AP, country: 'India' },
    category: 'Village',
    privacy: 'public',
    createdAt: '2026-10-05T09:30:00.000Z',
    tags: ['nunna', 'krishna', 'village', 'mango', 'festivals'],
    rules: [
      'Be respectful. We are all neighbours here.',
      'Keep posts related to Nunna and its people.',
      'No political campaigning or party propaganda.',
      'Verify news before sharing, especially health or safety alerts.',
    ],
    homeKey: 'nunna',
    admin: { native: 0 },
    moderators: [{ native: 1 }],
    natives: ['nunna', 'vijayawada'],
    nativeChance: 0.75,
    extraChance: 0.12,
    include: ['admin'],
  },
  {
    name: 'Guntur Diaspora Hub',
    slug: 'guntur-diaspora-hub',
    description:
      'Guntur natives living across India and abroad. From Bengaluru to Austin, Dubai to London, we swap job referrals, travel tips and a healthy amount of nostalgia for Guntur mirchi. New in a city? Someone here has probably made that move already and is happy to help.',
    location: { village: '', city: 'Guntur', district: 'Guntur', state: AP, country: 'India' },
    category: 'Diaspora',
    privacy: 'public',
    createdAt: '2026-09-18T11:00:00.000Z',
    tags: ['guntur', 'diaspora', 'nri', 'jobs', 'mirchi'],
    rules: [
      'Introduce yourself in your first post, we love to know where you are now.',
      'Job posts must include the company, role and how to apply.',
      'No spam, MLM schemes or unsolicited promotions.',
      'Be kind and constructive. Disagree without being disagreeable.',
      'Do not share anyone\'s personal contact details without their consent.',
    ],
    homeKey: 'guntur',
    admin: 'priya',
    moderators: ['kiran', { native: 0 }],
    natives: ['guntur', 'tenali', 'mangalagiri', 'pedakakani'],
    nativeChance: 0.9,
    extraChance: 0.35,
    include: ['ravi', 'admin'],
  },
  {
    name: 'Tenali Townsfolk',
    slug: 'tenali-townsfolk',
    description:
      'Local news, events and alumni meetups for the people of Tenali, the Andhra Paris. Catch up on what is happening around Bose Road, plan reunions with your old school friends and celebrate the town\'s rich theatre and arts heritage together.',
    location: { village: '', city: 'Tenali', district: 'Guntur', state: AP, country: 'India' },
    category: 'Town',
    privacy: 'public',
    createdAt: '2026-11-01T08:15:00.000Z',
    tags: ['tenali', 'alumni', 'theatre', 'news'],
    rules: [
      'Keep it local: Tenali news, events and people.',
      'Alumni meetup posts should mention the school and batch year.',
      'No hate speech, caste or religious slurs.',
      'Buy and sell posts only on weekends, please.',
    ],
    homeKey: 'tenali',
    admin: 'priya',
    moderators: [{ native: 0 }],
    natives: ['tenali', 'guntur'],
    nativeChance: 0.7,
    extraChance: 0.12,
    include: ['ravi'],
  },
  {
    name: 'Vijayawada Neighbours',
    slug: 'vijayawada-neighbours',
    description:
      'City announcements, civic issues and volunteering across Vijayawada. Report a broken streetlight, find a blood donor in a hurry or join a weekend cleanup at the Krishna riverfront. Good neighbours make a great city.',
    location: { village: '', city: 'Vijayawada', district: 'NTR', state: AP, country: 'India' },
    category: 'City',
    privacy: 'public',
    createdAt: '2026-08-22T10:00:00.000Z',
    tags: ['vijayawada', 'civic', 'volunteering', 'krishna-river', 'city'],
    rules: [
      'Civic complaints should include the exact location and a photo if possible.',
      'Emergency requests (blood, medical) get priority. Please do not misuse them.',
      'No spam, fake offers or forwarded rumours.',
      'Respect differing opinions and keep discussions civil.',
      'Tag your post with the right category so others can find it.',
    ],
    homeKey: 'vijayawada',
    admin: { native: 0 },
    moderators: [{ native: 1 }, { native: 2 }],
    natives: ['vijayawada', 'nunna', 'eluru'],
    nativeChance: 0.9,
    extraChance: 0.3,
    include: ['ravi', 'admin'],
  },
  {
    name: 'Mangalagiri Community Circle',
    slug: 'mangalagiri-community-circle',
    description:
      'Temple festivals, local culture and traditions of Mangalagiri. From the Panakala Narasimha Swamy Brahmotsavam to our famous handloom sarees, this circle celebrates everything that makes our town special. Join requests are reviewed to keep the circle warm and personal.',
    location: { village: '', city: 'Mangalagiri', district: 'Guntur', state: AP, country: 'India' },
    category: 'Town',
    privacy: 'approval_required',
    createdAt: '2026-11-12T07:45:00.000Z',
    tags: ['mangalagiri', 'temple', 'handloom', 'culture'],
    rules: [
      'Members should have a connection to Mangalagiri, please mention it in your request.',
      'Be respectful of all faiths and traditions.',
      'Festival and temple timings must come from official sources.',
      'No commercial promotions without moderator approval.',
    ],
    homeKey: 'mangalagiri',
    admin: { native: 0 },
    moderators: [{ native: 1 }],
    natives: ['mangalagiri', 'guntur'],
    nativeChance: 0.55,
    extraChance: 0.05,
    include: ['ravi'],
  },
  {
    name: 'Warangal Heritage Circle',
    slug: 'warangal-heritage-circle',
    description:
      'For everyone who grew up in the shadow of the Thousand Pillar Temple and Warangal Fort. We share heritage walks, Bathukamma celebrations and stories of the Kakatiya legacy. Locals and those far away are equally welcome.',
    location: { village: '', city: 'Warangal', district: 'Warangal', state: TG, country: 'India' },
    category: 'Culture',
    privacy: 'public',
    createdAt: '2026-07-15T09:00:00.000Z',
    tags: ['warangal', 'heritage', 'kakatiya', 'bathukamma'],
    rules: [
      'Share heritage facts with sources where possible.',
      'Photos must be your own or credited.',
      'Be welcoming to newcomers and visitors.',
    ],
    homeKey: 'warangal',
    admin: { native: 0 },
    moderators: [{ native: 1 }],
    natives: ['warangal', 'karimnagar'],
    nativeChance: 1,
    extraChance: 0.12,
    include: [],
  },
  {
    name: 'Kakinada Coastal Collective',
    slug: 'kakinada-coastal-collective',
    description:
      'Beach cleanups, fishermen\'s welfare, kaja sweets and everything coastal Kakinada. Stay in the loop about cyclone alerts, port news and weekend plans by the sea. Together we keep our coastline clean and our community strong.',
    location: { village: '', city: 'Kakinada', district: 'Kakinada', state: AP, country: 'India' },
    category: 'City',
    privacy: 'public',
    createdAt: '2026-09-02T12:00:00.000Z',
    tags: ['kakinada', 'coast', 'beach', 'cleanup'],
    rules: [
      'Weather and cyclone alerts must cite IMD or the district administration.',
      'No plastic-shaming individuals by name, focus on solutions.',
      'Keep it friendly and local.',
    ],
    homeKey: 'kakinada',
    admin: { native: 0 },
    moderators: [{ native: 1 }],
    natives: ['kakinada', 'rajahmundry'],
    nativeChance: 1,
    extraChance: 0.1,
    include: [],
  },
  {
    name: 'Telugu Techies of Bengaluru',
    slug: 'telugu-techies-of-bengaluru',
    description:
      'A friendly network of Telugu engineers, designers and founders living in Bengaluru. We share referrals, flat hunting tips and weekend plans, and celebrate Sankranti and Ugadi together far from home. Whether you just landed at Majestic or have been here a decade, come say hi.',
    location: { village: '', city: 'Bengaluru', district: 'Bengaluru Urban', state: 'Karnataka', country: 'India' },
    category: 'Alumni',
    privacy: 'public',
    createdAt: '2026-06-20T14:00:00.000Z',
    tags: ['bengaluru', 'tech', 'referrals', 'telugu', 'networking'],
    rules: [
      'Referral requests must include your resume link and the exact role.',
      'Flat and flatmate posts go in the weekly thread.',
      'No recruitment agencies or paid course promotions.',
      'Be helpful, we were all new to Bengaluru once.',
    ],
    homeKey: null,
    admin: { bengaluru: 0 },
    moderators: [{ bengaluru: 1 }],
    natives: [],
    currentCity: 'Bengaluru',
    nativeChance: 0.95,
    extraChance: 0.08,
    include: ['ravi', 'priya'],
  },
];

/** Community requests that are not approved (created by regular users). */
export const REQUESTED_COMMUNITIES = [
  {
    name: 'Guntur Hindu College Alumni',
    slug: 'guntur-hindu-college-alumni',
    description:
      'A home for alumni of Hindu College, Guntur. Reconnect with batchmates, mentor current students and plan our first big reunion on campus.',
    location: { village: '', city: 'Guntur', district: 'Guntur', state: AP, country: 'India' },
    category: 'Alumni',
    privacy: 'public',
    status: 'pending',
    createdBy: 'ravi',
    daysAgo: 2,
    tags: ['guntur', 'alumni', 'college'],
    rules: ['Mention your batch year when you join.', 'No political discussions.', 'Help juniors with career guidance.'],
  },
  {
    name: 'Nellore Natives in Chennai',
    slug: 'nellore-natives-in-chennai',
    description:
      'For Nellore folks who have made Chennai their second home. Weekend meetups, festival plans, and help with everything from house hunting to finding good pesarattu.',
    location: { village: '', city: 'Nellore', district: 'Nellore', state: AP, country: 'India' },
    category: 'Diaspora',
    privacy: 'approval_required',
    status: 'pending',
    createdBy: { home: 'nellore' },
    daysAgo: 1,
    tags: ['nellore', 'chennai', 'diaspora'],
    rules: ['Be respectful.', 'Keep posts relevant to Nellore natives in Chennai.', 'No spam.'],
  },
  {
    name: 'AP Deals and Offers',
    slug: 'ap-deals-and-offers',
    description: 'Best deals, discount codes and offers from shops all over Andhra Pradesh. Post your offers here and reach thousands.',
    location: { village: '', city: 'Vijayawada', district: 'NTR', state: AP, country: 'India' },
    category: 'City',
    privacy: 'public',
    status: 'rejected',
    rejectionReason:
      'Hometown Hub communities are about places and people, not promotions. Please share local buy and sell posts inside your hometown community instead.',
    createdBy: { home: 'ongole' },
    daysAgo: 12,
    tags: ['deals', 'offers'],
    rules: ['Post offers only.'],
  },
];

/* ------------------------------------------------------------------ */
/* Posts                                                               */
/* ------------------------------------------------------------------ */

/**
 * by: 'admin' | 'mod' | 'member' | demo key | 'banned'
 * images: whether the post has a photo (imageSeed is a key in images.js), likes: rough like ratio of members (0..1)
 * comments: number of comments to generate, hidden: hidden by a moderator
 */
export const POSTS = [
  // ---------------- Nunna Village Connect ----------------
  {
    c: 'nunna-village-connect', by: 'admin', type: 'announcement', pinned: true, cat: 'News', daysAgo: 40,
    tags: ['welcome', 'rules'], likes: 0.8, comments: 4,
    content:
      'Welcome to Nunna Village Connect! 🙏\n\nThis is our online rachabanda. Please introduce yourself with your family name and the street you grew up on, so elders can place you. Read the rules, keep it kind, and let\'s make this the first place anyone from Nunna checks for news.',
  },
  {
    c: 'nunna-village-connect', by: 'member', cat: 'Culture & Festivals', daysAgo: 6, tags: ['sankranti', 'muggulu'],
    images: 2, imageSeed: 'nunna-muggulu', likes: 0.7, comments: 4,
    content:
      'Sankranti is about six weeks away and the panchayat has confirmed the muggulu competition will be held near the Ramalayam again this year. Last year the entries were stunning. Start practising, ladies and gents! Registration details will be shared in the event page.',
  },
  {
    c: 'nunna-village-connect', by: 'member', cat: 'News', daysAgo: 18, tags: ['mango', 'farmers'],
    likes: 0.55, comments: 3,
    content:
      'Good news for mango farmers: the horticulture department is holding a free session on flowering management for Banganapalli and Totapuri trees at the Rythu Bharosa Kendram next Thursday at 10 AM. Please pass this on to your parents and relatives who still tend the orchards.',
  },
  {
    c: 'nunna-village-connect', by: 'member', cat: 'Civic Issues', daysAgo: 11, tags: ['water', 'drainage'],
    likes: 0.5, comments: 4,
    content:
      'The drainage near the Zilla Parishad school is overflowing again after last week\'s rain. Kids are walking through dirty water to reach the gate. I spoke to the panchayat secretary and he said a work order is pending. Can more of us call and follow up? Strength in numbers.',
  },
  {
    c: 'nunna-village-connect', by: 'member', cat: 'Help & Support', daysAgo: 3, tags: ['bus', 'travel'],
    likes: 0.3, comments: 2,
    content:
      'Does anyone know if the 7:15 AM APSRTC bus from Nunna to Vijayawada bus stand is still running? My father uses it for his hospital visits and someone told him it was moved to 8 AM.',
  },
  {
    c: 'nunna-village-connect', by: 'member', cat: 'Lost & Found', daysAgo: 1, tags: ['lost', 'cattle'],
    likes: 0.25, comments: 2,
    content:
      'Our brown cow with a white patch on her forehead wandered off yesterday evening near the canal road. She has a small bell and a red rope around her neck. If you spot her, please message me. Thank you! 🐄',
  },

  // ---------------- Guntur Diaspora Hub ----------------
  {
    c: 'guntur-diaspora-hub', by: 'priya', type: 'announcement', pinned: true, cat: 'News', daysAgo: 44,
    tags: ['welcome', 'introductions'], likes: 0.75, comments: 5,
    content:
      'Namaskaram, Guntur people around the world! 🌏\n\nThis hub is for every one of us who carries a little bit of Guntur wherever we go. Introduce yourself below: where are you now, which area of Guntur are you from, and what do you miss most? I will start: Brodipet, now in Bengaluru, and I miss Shankar Vilas idli on Sunday mornings.',
  },
  {
    c: 'guntur-diaspora-hub', by: 'kiran', type: 'announcement', pinned: true, cat: 'Events', daysAgo: 4,
    tags: ['online-meet', 'reunion'], likes: 0.6, comments: 3,
    content:
      'Our first online Guntur Diaspora meet is happening next week! We will have members joining from Dubai, Austin, London and across India. Agenda: quick introductions, a short talk on supporting local schools back home, and lots of nostalgic chatter. RSVP on the event page so we can share the link.',
  },
  {
    c: 'guntur-diaspora-hub', by: 'ravi', cat: 'Jobs', daysAgo: 9, tags: ['referral', 'backend', 'bengaluru'],
    likes: 0.45, comments: 5,
    content:
      'My team in Bengaluru is hiring two backend engineers (Node.js / Go, 3-6 years). Hybrid, Koramangala office. Happy to refer anyone from the Guntur community. Drop me a message with your resume and I will personally walk it to the hiring manager. 💼',
  },
  {
    c: 'guntur-diaspora-hub', by: 'ravi', cat: 'Culture & Festivals', daysAgo: 22, tags: ['mirchi', 'food'],
    images: 1, imageSeed: 'guntur-mirchi-bajji', likes: 0.65, comments: 4,
    content:
      'Finally found a place in HSR Layout that makes mirchi bajji the way they do near Guntur Lodge Centre, stuffed with onion, lemon and a generous sprinkle of masala. Not quite the same as home, but close enough to make me emotional. Who wants to do a Guntur food crawl in Bengaluru?',
  },
  {
    c: 'guntur-diaspora-hub', by: 'member', cat: 'Help & Support', daysAgo: 14, tags: ['parents', 'healthcare'],
    likes: 0.4, comments: 4,
    content:
      'For those of us abroad with elderly parents in Guntur: which home nursing services have you used and trusted? My mother needs physiotherapy at home for a few weeks after knee surgery. Any recommendations around Arundelpet or Lakshmipuram would be a huge help.',
  },
  {
    c: 'guntur-diaspora-hub', by: 'member', cat: 'News', daysAgo: 7, tags: ['airport', 'travel'],
    likes: 0.35, comments: 3,
    content:
      'Heads up for anyone flying home for Sankranti: Vijayawada airport has added a couple of new direct flights from Bengaluru and Hyderabad in the winter schedule. Prices are still reasonable if you book this week.',
  },
  {
    c: 'guntur-diaspora-hub', by: 'member', cat: 'News', daysAgo: 2, tags: ['visa', 'rumour'],
    likes: 0.1, comments: 2, reportKey: 'misinfo',
    content:
      'Forwarded as received: all work visas for Indians in the Gulf will be cancelled from January and everyone must return within 30 days!! Share with everyone you know!!!',
  },
  {
    c: 'guntur-diaspora-hub', by: 'member', cat: 'Culture & Festivals', daysAgo: 30, tags: ['diwali', 'london'],
    images: 3, imageSeed: 'diwali-london-guntur', likes: 0.55, comments: 3,
    content:
      'Diwali in London with eleven Guntur families! We made bobbatlu, lit diyas in the garden and even managed a little cracker show (the neighbours were very understanding). Missing home a little less this year. ✨',
  },
  {
    c: 'guntur-diaspora-hub', by: 'member', cat: 'Help & Support', daysAgo: 26, tags: ['austin', 'newcomer'],
    likes: 0.3, comments: 3,
    content:
      'Moving to Austin in January for a new role. Any Guntur folks there? Would love tips on neighbourhoods near the Domain, Telugu grocery stores and where to find a decent filter coffee.',
  },

  // ---------------- Tenali Townsfolk ----------------
  {
    c: 'tenali-townsfolk', by: 'priya', type: 'announcement', pinned: true, cat: 'News', daysAgo: 28,
    tags: ['welcome'], likes: 0.7, comments: 3,
    content:
      'Welcome to Tenali Townsfolk! 🎭 Tenali gave the world Tenali Ramakrishna, legendary stage artists and the best sweets in coastal Andhra. Let\'s keep that spirit alive here. Share local news, plan alumni meetups, and look out for each other.',
  },
  {
    c: 'tenali-townsfolk', by: 'member', cat: 'Events', daysAgo: 12, tags: ['alumni', 'reunion', 'school'],
    likes: 0.5, comments: 4,
    content:
      'Calling the 2008 batch of Municipal High School, Tenali! We are planning a 18-years reunion in the last week of December. So far 23 classmates have confirmed. Please tag anyone you are still in touch with. 🎓',
  },
  {
    c: 'tenali-townsfolk', by: 'ravi', cat: 'Culture & Festivals', daysAgo: 16, tags: ['theatre', 'drama'],
    images: 2, imageSeed: 'tenali-theatre-night', likes: 0.6, comments: 3,
    content:
      'Watched a surabhi-style drama at the town hall last weekend while visiting my aunt. The stage effects were unbelievable for such a small budget. Tenali\'s theatre tradition is alive and well. If you are home this month, do not miss the next show.',
  },
  {
    c: 'tenali-townsfolk', by: 'member', cat: 'Civic Issues', daysAgo: 8, tags: ['roads', 'potholes'],
    images: 1, imageSeed: 'tenali-bose-road', likes: 0.55, comments: 4,
    content:
      'The stretch of Bose Road near the railway station has potholes big enough to swallow a scooter wheel. Two people fell there this week. I have raised a complaint on the municipal app (ticket number in comments). Please upvote and add your own photos.',
  },
  {
    c: 'tenali-townsfolk', by: 'member', cat: 'Buy & Sell', daysAgo: 5, tags: ['sale', 'bicycle'],
    likes: 0.15, comments: 2,
    content:
      'Selling a well-maintained Hero Sprint bicycle, 2 years old, perfect for a school kid. Rs 3,500. Pickup near Chenchupeta. Message me if interested.',
  },
  {
    c: 'tenali-townsfolk', by: 'member', cat: 'Help & Support', daysAgo: 1, tags: ['blood', 'urgent'],
    likes: 0.45, comments: 3,
    content:
      'URGENT: O negative blood needed for a patient at the government hospital in Tenali for surgery tomorrow morning. Two units required. Please call the hospital blood bank directly or comment here if you can donate. 🩸',
  },

  // ---------------- Vijayawada Neighbours ----------------
  {
    c: 'vijayawada-neighbours', by: 'admin', type: 'announcement', pinned: true, cat: 'News', daysAgo: 42,
    tags: ['welcome', 'guidelines'], likes: 0.65, comments: 3,
    content:
      'Welcome, neighbours! Vijayawada Neighbours is for practical, local, helpful conversations. When reporting a civic issue, mention the exact location (landmark plus division number helps) and add a photo. Emergency blood requests will always be pinned on request. Let\'s build a kinder city together.',
  },
  {
    c: 'vijayawada-neighbours', by: 'mod', type: 'announcement', pinned: true, cat: 'Events', daysAgo: 3,
    tags: ['cleanup', 'krishna-river', 'volunteer'], images: 1, imageSeed: 'punnami-ghat-cleanup', likes: 0.6, comments: 4,
    content:
      'Riverfront cleanup this weekend at Punnami Ghat! Gloves, bags and refreshments will be provided. Bring a cap and a water bottle. Last time 60 volunteers removed over 400 kg of plastic. Let\'s beat that. RSVP on the event page. 🌊',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'Civic Issues', daysAgo: 10, tags: ['water-supply'],
    likes: 0.5, comments: 5,
    content:
      'No municipal water supply in Patamata for the third day in a row. The VMC helpline says a main pipeline is being repaired near Benz Circle. Has anyone heard an official timeline? Tanker operators are charging double meanwhile.',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'News', daysAgo: 2, tags: ['weather', 'rain-alert'],
    likes: 0.55, comments: 3,
    content:
      '⛈️ IMD has issued a yellow alert for heavy rain in NTR and Krishna districts over the next 48 hours due to a low pressure area in the Bay of Bengal. Avoid low-lying underpasses, keep phones charged and check on elderly neighbours.',
  },
  {
    c: 'vijayawada-neighbours', by: 'ravi', cat: 'Culture & Festivals', daysAgo: 38, tags: ['dasara', 'kanaka-durga'],
    images: 3, imageSeed: 'kanaka-durga-dasara', likes: 0.7, comments: 4,
    content:
      'Sharing a few pictures from Dasara at Indrakeeladri. The temple lit up at night with the Krishna river below is a sight I will never get tired of. Huge thanks to all the volunteers who managed the queues so patiently. 🪔',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'Lost & Found', daysAgo: 6, tags: ['found', 'wallet'],
    likes: 0.35, comments: 3,
    content:
      'Found a black leather wallet near the PNBS city bus platform this morning. It has an Aadhaar card and some cash. If it is yours (or you know the owner), message me with the name on the card and I will return it.',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'Help & Support', daysAgo: 13, tags: ['food', 'recommendations'],
    likes: 0.4, comments: 4,
    content:
      'My cousins are visiting from Chennai and want to try authentic Vijayawada food. Beyond the usual places at Governorpet, where should I take them for the best pesarattu upma and a proper Andhra meals with gongura?',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'Jobs', daysAgo: 20, tags: ['hiring', 'teachers'],
    likes: 0.25, comments: 2,
    content:
      'A school in Gunadala is looking for a maths teacher (classes 6-10) and a part-time computer instructor. Freshers with a B.Ed are welcome to apply. Comment and I will share the principal\'s contact.',
  },
  {
    c: 'vijayawada-neighbours', by: 'banned', cat: 'Buy & Sell', daysAgo: 15, tags: ['offer'],
    hidden: true, likes: 0, comments: 0, reportKey: 'spam-hidden',
    content:
      'EARN Rs 50,000 PER WEEK FROM HOME!!! No experience needed. Just pay Rs 999 registration and start today. Limited slots. DM NOW!!!',
  },
  {
    c: 'vijayawada-neighbours', by: 'member', cat: 'Buy & Sell', daysAgo: 4, tags: ['furniture', 'sale'],
    likes: 0.1, comments: 1, reportKey: 'spam-open',
    content:
      'Second-hand furniture available!! Sofa, dining table, cots. Cheapest in the city. Call now, call now, call now. Visit our shop on Eluru Road. Also check our other 20 listings!!!',
  },

  // ---------------- Mangalagiri Community Circle ----------------
  {
    c: 'mangalagiri-community-circle', by: 'admin', type: 'announcement', pinned: true, cat: 'Culture & Festivals', daysAgo: 18,
    tags: ['welcome', 'temple'], likes: 0.75, comments: 3,
    content:
      'Welcome to the Mangalagiri Community Circle 🙏 This is a members-only space for our town\'s culture, temples and traditions. Temple timings and festival schedules shared here are verified with the devasthanam office. Please be respectful and help newcomers feel at home.',
  },
  {
    c: 'mangalagiri-community-circle', by: 'mod', cat: 'Culture & Festivals', daysAgo: 7, tags: ['brahmotsavam', 'volunteers'],
    images: 2, imageSeed: 'mangalagiri-temple-lights', likes: 0.65, comments: 4,
    content:
      'Preparations for the Panakala Narasimha Swamy temple festivities are underway. The devasthanam is looking for volunteers for queue management, prasadam distribution and helping elderly devotees up the steps. We are holding a volunteers meet this week, details on the event page.',
  },
  {
    c: 'mangalagiri-community-circle', by: 'member', cat: 'Culture & Festivals', daysAgo: 10, tags: ['handloom', 'weavers'],
    images: 1, imageSeed: 'mangalagiri-handloom', likes: 0.6, comments: 3,
    content:
      'Visited the weavers\' cooperative near the old bazaar. The new Mangalagiri cotton sarees with nizam borders are beautiful, and buying directly means the weavers get a fair price. If you are gifting this festive season, please consider our own handloom. 🧵',
  },
  {
    c: 'mangalagiri-community-circle', by: 'ravi', cat: 'Help & Support', daysAgo: 5, tags: ['parking', 'temple'],
    likes: 0.35, comments: 2,
    content:
      'Bringing my grandparents for darshan next Saturday. Is there parking near the lower temple or should we take an auto from the bus stand? Also, is the ghat road to the upper temple open for cars right now?',
  },

  // ---------------- Warangal Heritage Circle ----------------
  {
    c: 'warangal-heritage-circle', by: 'admin', type: 'announcement', pinned: true, cat: 'News', daysAgo: 35,
    tags: ['welcome', 'heritage'], likes: 0.7, comments: 2,
    content:
      'Welcome to the Warangal Heritage Circle. Our city was the capital of the Kakatiya dynasty and the Ramappa temple is a UNESCO World Heritage Site. Share your photos, family stories and heritage walk plans here. Please credit photos that are not your own.',
  },
  {
    c: 'warangal-heritage-circle', by: 'member', cat: 'Culture & Festivals', daysAgo: 24, tags: ['thousand-pillar-temple', 'photography'],
    images: 2, imageSeed: 'thousand-pillar-temple', likes: 0.6, comments: 3,
    content:
      'Early morning at the Thousand Pillar Temple. The light through the pillars at 6:30 AM is pure magic and there was hardly anyone around. Highly recommend going before the crowds if you are visiting this winter.',
  },
  {
    c: 'warangal-heritage-circle', by: 'member', cat: 'Civic Issues', daysAgo: 9, tags: ['fort', 'conservation'],
    likes: 0.45, comments: 3,
    content:
      'Noticed fresh graffiti on the stone gateways inside Warangal Fort. It is heartbreaking. Can we organise a volunteer awareness drive with the ASI staff? Even signage in Telugu and English near the gateways could help.',
  },

  // ---------------- Kakinada Coastal Collective ----------------
  {
    c: 'kakinada-coastal-collective', by: 'admin', type: 'announcement', pinned: true, cat: 'News', daysAgo: 33,
    tags: ['welcome', 'cyclone-safety'], likes: 0.6, comments: 2,
    content:
      'Welcome to the Kakinada Coastal Collective 🌊 During the cyclone season we will pin only verified alerts from IMD and the district collectorate. Please do not forward unverified voice notes. Stay safe and look out for the fishing families near Uppada and the port.',
  },
  {
    c: 'kakinada-coastal-collective', by: 'member', cat: 'Culture & Festivals', daysAgo: 17, tags: ['kaja', 'sweets', 'food'],
    images: 1, imageSeed: 'kakinada-kaja', likes: 0.65, comments: 3,
    content:
      'Brought back two boxes of fresh Kakinada kaja for my colleagues in Hyderabad and they were gone in ten minutes. 😄 The original shop near the main road still makes it exactly the way it was 30 years ago.',
  },
  {
    c: 'kakinada-coastal-collective', by: 'member', cat: 'Events', daysAgo: 11, tags: ['beach', 'cleanup'],
    likes: 0.5, comments: 3,
    content:
      'Thank you to everyone who came for the NTR Beach cleanup! 48 volunteers, 32 bags of waste and a lot of sunburn. Special thanks to the fishermen\'s association for lending us their tractor to haul it all away.',
  },

  // ---------------- Telugu Techies of Bengaluru ----------------
  {
    c: 'telugu-techies-of-bengaluru', by: 'admin', type: 'announcement', pinned: true, cat: 'News', daysAgo: 36,
    tags: ['welcome', 'referrals'], likes: 0.7, comments: 3,
    content:
      'Hello and welcome, Telugu Techies! 👋 Use this space for referrals, flat hunting, weekend plans and festival meetups. When asking for a referral, share the job link and your resume so people can help quickly. Most importantly, be the senior you wish you had when you first moved here.',
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'ravi', cat: 'Events', daysAgo: 19, tags: ['cricket', 'weekend'],
    likes: 0.5, comments: 4,
    content:
      'Weekend cricket at the HSR Layout ground has become a regular thing! We have about 14 regulars and room for more. Sunday 7 AM, tennis ball, no skill required, just energy (and some breakfast after at the darshini). 🏏',
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'member', cat: 'Jobs', daysAgo: 8, tags: ['referral', 'frontend', 'design'],
    likes: 0.4, comments: 4,
    content:
      'My company is hiring a senior frontend engineer (React, TypeScript) and a product designer in Whitefield. Strong design sense matters more than years of experience. Happy to refer, DM me your portfolio.',
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'member', cat: 'Help & Support', daysAgo: 3, tags: ['flat', 'newcomer'],
    likes: 0.3, comments: 3,
    content:
      'Joining a startup in Bellandur next month. Looking for a shared flat with other Telugu folks around Bellandur or Kadubeesanahalli, budget around 15k. Vegetarian-friendly flatmates preferred. Any leads?',
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'member', cat: 'Culture & Festivals', daysAgo: 25, tags: ['diwali', 'meetup'],
    images: 2, imageSeed: 'bengaluru-diwali-meet', likes: 0.6, comments: 3,
    content:
      'What a Diwali meet that was! Over 70 people, homemade sweets from five different districts and a rangoli that took four hours. Thank you to everyone who volunteered. Already looking forward to Sankranti together. 🪔',
  },
];

/* ------------------------------------------------------------------ */
/* Comments                                                            */
/* ------------------------------------------------------------------ */

export const COMMENTS_BY_CATEGORY = {
  News: [
    'Thanks for sharing this, very useful.',
    'Good to know. Forwarding to my family group.',
    'Is there an official source for this? Would love to read more.',
    'This is exactly why this community is so valuable.',
    'Finally some good news from home!',
    'Noted. Will keep an eye out for updates.',
  ],
  Events: [
    'Count me in! 🙌',
    'Will be there with my family.',
    'Can we bring kids along?',
    'Wish I could come, sending good wishes from far away.',
    'What time does it start? Will there be parking?',
    'Last time was so much fun. Do not miss it, everyone!',
    'Registered! See you all there.',
  ],
  'Help & Support': [
    'I faced the same thing last year. Sending you a DM with details.',
    'Try asking at the panchayat office, they usually know.',
    'My uncle can help with this, will connect you.',
    'Hope this gets sorted soon. Please update us.',
    'Sharing with my friends who live in that area.',
    'Thank you all for the quick responses, this group is amazing! 🙏',
  ],
  'Culture & Festivals': [
    'Beautiful! This made me so nostalgic. 😍',
    'Missing home so much after seeing this.',
    'Our traditions are our pride. Thanks for posting.',
    'The pictures are lovely. Which day was this?',
    'Nothing beats festival season back home.',
    'Such a lovely tradition. Thank you for keeping it alive. 🪔',
    'Bookmarking this to show my kids.',
  ],
  Jobs: [
    'Sent you my resume, thanks for doing this!',
    'Is remote an option for this role?',
    'Shared with a cousin who is looking. Thank you!',
    'Great initiative, more of us should do this for the community.',
    'What is the interview process like?',
  ],
  'Lost & Found': [
    'Shared in our street WhatsApp group.',
    'Hope you find it soon! Will keep an eye out.',
    'Thank you for being honest and posting this. 🙏',
    'Did you check with the local police station too?',
  ],
  'Civic Issues': [
    'Same problem on our street. Thanks for raising it.',
    'Added my complaint too. The more the better.',
    'Tagging the local corporator might help.',
    'This has been pending for months. Unacceptable.',
    'Can we organise a group visit to the office?',
    'Well done for following up. Please keep us posted.',
  ],
  'Buy & Sell': [
    'Is it still available?',
    'Interested. Sending you a message.',
    'Can you share more photos?',
  ],
  generic: [
    'Well said! 👏',
    'Thank you for posting this.',
    'Agree completely.',
    'This is so helpful, thanks!',
    'Love this community. ❤️',
    'Great point.',
  ],
};

/** A deliberately rude comment that gets reported (for the moderation demo). */
export const RUDE_COMMENT = 'Nobody asked for your opinion. People like you should just leave this group and stop wasting everyone\'s time.';

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

/** inDays: negative for past events. hour: local start hour (IST). */
export const EVENTS = [
  {
    c: 'nunna-village-connect', by: 'admin', slug: 'sankranti-muggulu-competition',
    title: 'Sankranti Muggulu Competition',
    description:
      'Our much-loved pre-Sankranti muggulu competition returns! Teams of up to three can participate. Colours will be provided, bring your own creativity. Prizes for the best traditional design, best colour work and best design by a child under 12. Judging by the village elders at 9 AM sharp.',
    venue: 'Ramalayam grounds, Nunna',
    inDays: 38, hour: 7, durationHours: 4, capacity: 0, attendRatio: 0.6,
  },
  {
    c: 'guntur-diaspora-hub', by: 'kiran', slug: 'guntur-diaspora-online-reunion',
    title: 'Guntur Diaspora Online Reunion',
    description:
      'An online get-together for Guntur natives everywhere. Quick introductions, a 15-minute session on how we can support government schools back home, and open conversation. Timed for India evening so friends in the Gulf, UK and US can join too.',
    isOnline: true, meetingLink: 'https://meet.google.com/ghd-reun-ion',
    inDays: 6, hour: 19, durationHours: 2, capacity: 100, attendRatio: 0.55,
  },
  {
    c: 'vijayawada-neighbours', by: 'mod', slug: 'vijayawada-blood-donation-camp',
    title: 'Community Blood Donation Camp',
    description:
      'Join us for a blood donation camp organised with the Red Cross. Every donation can save up to three lives. Please eat a light breakfast, carry an ID and stay hydrated. Donors receive a certificate and refreshments. Slots are limited to keep waiting times short.',
    venue: 'Community Hall, Benz Circle, Vijayawada',
    inDays: 9, hour: 9, durationHours: 6, capacity: 12, attendCount: 11,
  },
  {
    c: 'mangalagiri-community-circle', by: 'mod', slug: 'brahmotsavam-volunteers-meet',
    title: 'Temple Brahmotsavam Volunteers Meet',
    description:
      'Planning meeting for volunteers helping during the upcoming temple festivities. We will split into teams for queue management, prasadam distribution, elderly assistance and cleanliness. First-time volunteers are very welcome.',
    venue: 'Kalyana Mandapam, Lower Temple, Mangalagiri',
    inDays: 4, hour: 17, durationHours: 2, capacity: 25, attendRatio: 0.6,
  },
  {
    c: 'tenali-townsfolk', by: 'mod', slug: 'tenali-premier-league',
    title: 'Tenali Premier League 2026',
    description:
      'The annual tennis-ball cricket tournament is back! 12 teams, knockout format, trophies for the winners and the player of the tournament. Register your team with the organisers. Spectators welcome, bring your loudest cheers.',
    venue: 'Municipal Stadium, Tenali',
    inDays: 13, hour: 8, durationHours: 10, capacity: 0, attendRatio: 0.5,
  },
  {
    c: 'vijayawada-neighbours', by: 'mod', slug: 'punnami-ghat-cleanup-drive',
    title: 'Krishna Riverfront Cleanup Drive',
    description:
      'Help us keep the Krishna clean! We will clean the stretch from Punnami Ghat towards Bhavani Island ferry point. Gloves, bags and refreshments provided. Wear comfortable shoes and a cap.',
    venue: 'Punnami Ghat, Vijayawada',
    inDays: 2, hour: 7, durationHours: 3, capacity: 40, attendRatio: 0.55,
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'admin', slug: 'sankranti-sambaralu-bengaluru',
    title: 'Sankranti Sambaralu in Bengaluru',
    description:
      'Celebrate Sankranti away from home with your Telugu family in Bengaluru! Muggulu, gaalipatalu (kites), a traditional lunch with pongali and ariselu, and games for kids. Bring your family and friends.',
    venue: 'HSR Layout Club House, Bengaluru',
    inDays: 33, hour: 10, durationHours: 6, capacity: 80, attendRatio: 0.7,
  },
  {
    c: 'warangal-heritage-circle', by: 'admin', slug: 'warangal-fort-heritage-walk',
    title: 'Warangal Fort Heritage Walk',
    description:
      'A guided morning walk through Warangal Fort with a local historian, covering the Kakatiya gateways, the Swayambhu temple ruins and the stories behind them.',
    venue: 'Warangal Fort main entrance',
    inDays: 16, hour: 7, durationHours: 3, capacity: 30, attendRatio: 0.5, status: 'cancelled',
  },
  {
    c: 'telugu-techies-of-bengaluru', by: 'admin', slug: 'diwali-meet-bengaluru',
    title: 'Diwali Meet in Bengaluru',
    description: 'Our annual Diwali get-together with sweets from home, rangoli and a lamp-lighting ceremony.',
    venue: 'HSR Layout Club House, Bengaluru',
    inDays: -24, hour: 18, durationHours: 4, capacity: 0, attendRatio: 0.8, status: 'completed',
  },
  {
    c: 'vijayawada-neighbours', by: 'admin', slug: 'dasara-volunteer-drive',
    title: 'Dasara Queue Volunteers at Indrakeeladri',
    description: 'Volunteer shifts to help devotees with queues, water and directions during Dasara at the Kanaka Durga temple.',
    venue: 'Indrakeeladri, Vijayawada',
    inDays: -43, hour: 6, durationHours: 8, capacity: 50, attendRatio: 0.5, status: 'completed',
  },
  {
    c: 'kakinada-coastal-collective', by: 'admin', slug: 'ntr-beach-cleanup',
    title: 'NTR Beach Cleanup',
    description: 'Morning beach cleanup with the fishermen\'s association. Gloves and bags provided.',
    venue: 'NTR Beach, Kakinada',
    inDays: -11, hour: 6, durationHours: 3, capacity: 0, attendRatio: 0.7, status: 'completed',
  },
];
