
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");

const Event = require("../src/models/Event");
const User = require("../src/models/User");

const DEMO_NOTE =
    "DEMO LISTING: Event date, ticket availability and pricing are fictional and are provided for Seat & Scene development and testing. This is not an official event announcement.";

// Each event has its own ticket categories.
// Format: [category name, ticket price in INR, total seats]
const tier = (name, price, seats) => ({
    name,
    price,
    totalSeats: seats,
    availableSeats: seats
});

const demoEvents = [

    // =====================================================
    // 1. MUSIC & CONCERTS
    // =====================================================

    {
        eventCode: "SSC-MUS-001",
        name: "Coldplay: Music of the Spheres – India",
        category: "Music & Concerts",
        venue: "Narendra Modi Stadium, Ahmedabad",
        startsAt: "2027-01-24T13:30:00.000Z",
        endsAt: "2027-01-24T17:30:00.000Z",
        description: "A spectacular stadium-scale concert demo listing.",
        tiers: [
            tier("General Admission", 2499, 45000),
            tier("Silver", 3999, 25000),
            tier("Gold", 5999, 15000),
            tier("Premium Lounge", 9999, 8000),
            tier("VVIP Experience", 19999, 2000)
        ]
    },
    {
        eventCode: "SSC-MUS-002",
        name: "BTS World Tour – India",
        category: "Music & Concerts",
        venue: "DY Patil Stadium, Navi Mumbai",
        startsAt: "2027-02-14T13:30:00.000Z",
        endsAt: "2027-02-14T17:30:00.000Z",
        description: "A large-scale K-pop stadium concert demo listing.",
        tiers: [
            tier("General", 2999, 22000),
            tier("Silver", 4999, 15000),
            tier("Gold", 7999, 10000),
            tier("VIP Soundcheck", 12999, 5000),
            tier("VVIP Fan Experience", 24999, 1500)
        ]
    },
    {
        eventCode: "SSC-MUS-003",
        name: "Arijit Singh Live in Concert",
        category: "Music & Concerts",
        venue: "Jawaharlal Nehru Stadium, New Delhi",
        startsAt: "2027-03-07T13:30:00.000Z",
        endsAt: "2027-03-07T17:00:00.000Z",
        description: "Live musical performance featuring popular songs.",
        tiers: [
            tier("General Ground", 1499, 18000),
            tier("Silver", 2499, 10000),
            tier("Gold", 3999, 6000),
            tier("Platinum", 6999, 2000)
        ]
    },
    {
        eventCode: "SSC-MUS-004",
        name: "Diljit Dosanjh – India Live Tour",
        category: "Music & Concerts",
        venue: "Gachibowli Stadium, Hyderabad",
        startsAt: "2027-04-18T13:30:00.000Z",
        endsAt: "2027-04-18T17:30:00.000Z",
        description: "A Punjabi music concert demo listing.",
        tiers: [
            tier("General Admission", 1999, 12000),
            tier("Silver Deck", 3499, 7000),
            tier("Gold Deck", 5999, 3500),
            tier("VIP Lounge", 9999, 1000)
        ]
    },
    {
        eventCode: "SSC-MUS-005",
        name: "Sunburn Festival – India Edition",
        category: "Music & Concerts",
        venue: "Vagator Beach, Goa",
        startsAt: "2027-05-22T11:30:00.000Z",
        endsAt: "2027-05-22T18:30:00.000Z",
        description: "An electronic dance music festival demo listing.",
        tiers: [
            tier("Festival General Pass", 1999, 10000),
            tier("Early Access", 2999, 5000),
            tier("Premium Deck", 5999, 2500),
            tier("VIP Experience", 9999, 1000),
            tier("Backstage Access", 14999, 300)
        ]
    },


    // =====================================================
    // 2. THEATRE EVENTS
    // =====================================================

    {
        eventCode: "SSC-THR-001",
        name: "Humare Ram ft. Ashutosh Rana",
        category: "Theatre Events",
        venue: "Kamani Auditorium, New Delhi",
        startsAt: "2027-01-30T13:30:00.000Z",
        endsAt: "2027-01-30T17:00:00.000Z",
        description: "A theatrical production based on the Ramayana.",
        tiers: [
            tier("Balcony", 799, 250),
            tier("Silver", 1299, 300),
            tier("Gold", 1999, 200),
            tier("Royal Front Row", 2999, 80)
        ]
    },
    {
        eventCode: "SSC-THR-002",
        name: "Mughal-e-Azam – The Musical",
        category: "Theatre Events",
        venue: "NCPA Jamshed Bhabha Theatre, Mumbai",
        startsAt: "2027-02-21T13:30:00.000Z",
        endsAt: "2027-02-21T17:00:00.000Z",
        description: "A grand Indian theatrical musical demo listing.",
        tiers: [
            tier("Balcony", 999, 300),
            tier("Silver", 1799, 250),
            tier("Gold", 2499, 180),
            tier("Platinum", 3499, 100)
        ]
    },
    {
        eventCode: "SSC-THR-003",
        name: "The Great Indian Musical",
        category: "Theatre Events",
        venue: "Nita Mukesh Ambani Cultural Centre, Mumbai",
        startsAt: "2027-03-14T13:30:00.000Z",
        endsAt: "2027-03-14T17:00:00.000Z",
        description: "A musical showcase celebrating Indian culture.",
        tiers: [
            tier("Silver", 1499, 350),
            tier("Gold", 2499, 250),
            tier("Platinum", 3999, 150),
            tier("Royal Circle", 5999, 80),
            tier("VIP Experience", 8999, 30)
        ]
    },
    {
        eventCode: "SSC-THR-004",
        name: "The Phantom of the Opera – Theatre Showcase",
        category: "Theatre Events",
        venue: "Chowdiah Memorial Hall, Bengaluru",
        startsAt: "2027-04-11T13:30:00.000Z",
        endsAt: "2027-04-11T16:30:00.000Z",
        description: "A musical theatre showcase demo listing.",
        tiers: [
            tier("Balcony", 799, 220),
            tier("Stalls", 1499, 300),
            tier("Premium Stalls", 2499, 100)
        ]
    },
    {
        eventCode: "SSC-THR-005",
        name: "Delhi Theatre Festival 2027",
        category: "Theatre Events",
        venue: "Ravindra Bharathi, Hyderabad",
        startsAt: "2027-05-02T13:30:00.000Z",
        endsAt: "2027-05-02T17:30:00.000Z",
        description: "A showcase of contemporary Indian theatre.",
        tiers: [
            tier("General", 499, 400),
            tier("Silver", 899, 250),
            tier("Gold", 1499, 150),
            tier("Festival Pass", 2499, 100)
        ]
    },


    // =====================================================
    // 3. STAND-UP COMEDY
    // =====================================================

    {
        eventCode: "SSC-COM-001",
        name: "Zakir Khan Live",
        category: "Stand-up Comedy",
        venue: "Siri Fort Auditorium, New Delhi",
        startsAt: "2027-02-06T13:30:00.000Z",
        endsAt: "2027-02-06T15:30:00.000Z",
        description: "A live stand-up comedy special demo listing.",
        tiers: [
            tier("Balcony", 799, 300),
            tier("Silver", 1199, 250),
            tier("Gold", 1699, 180),
            tier("Front Row", 2499, 70)
        ]
    },
    {
        eventCode: "SSC-COM-002",
        name: "Gaurav Gupta Live",
        category: "Stand-up Comedy",
        venue: "Shanmukhananda Hall, Mumbai",
        startsAt: "2027-03-06T13:30:00.000Z",
        endsAt: "2027-03-06T15:30:00.000Z",
        description: "A live stand-up performance demo listing.",
        tiers: [
            tier("Silver", 599, 400),
            tier("Gold", 999, 300),
            tier("Premium", 1499, 150)
        ]
    },
    {
        eventCode: "SSC-COM-003",
        name: "Amit Tandon – Aise Kaise",
        category: "Stand-up Comedy",
        venue: "Balgandharva Rang Mandir, Pune",
        startsAt: "2027-04-03T13:30:00.000Z",
        endsAt: "2027-04-03T15:30:00.000Z",
        description: "A Hindi comedy show demo listing.",
        tiers: [
            tier("Balcony", 499, 250),
            tier("Silver", 899, 300),
            tier("Gold", 1299, 180),
            tier("VIP", 1999, 70)
        ]
    },
    {
        eventCode: "SSC-COM-004",
        name: "Anubhav Singh Bassi Live",
        category: "Stand-up Comedy",
        venue: "Kalaivanar Arangam, Chennai",
        startsAt: "2027-05-08T13:30:00.000Z",
        endsAt: "2027-05-08T15:30:00.000Z",
        description: "A live comedy performance demo listing.",
        tiers: [
            tier("Silver", 699, 350),
            tier("Gold", 1099, 250),
            tier("Platinum", 1699, 120)
        ]
    },
    {
        eventCode: "SSC-COM-005",
        name: "Harsh Gujral – Live Comedy",
        category: "Stand-up Comedy",
        venue: "Tagore Theatre, Chandigarh",
        startsAt: "2027-06-05T13:30:00.000Z",
        endsAt: "2027-06-05T15:30:00.000Z",
        description: "A live Hindi stand-up comedy show demo listing.",
        tiers: [
            tier("General", 499, 300),
            tier("Silver", 799, 200),
            tier("Gold", 1199, 150),
            tier("Platinum", 1799, 80),
            tier("Front Row", 2499, 30)
        ]
    },


    // =====================================================
    // 4. ART & EXHIBITIONS
    // =====================================================

    {
        eventCode: "SSC-ART-001",
        name: "India Art Fair 2027",
        category: "Art & Exhibitions",
        venue: "NSIC Exhibition Grounds, Okhla, New Delhi",
        startsAt: "2027-02-04T04:30:00.000Z",
        endsAt: "2027-02-07T13:30:00.000Z",
        description: "A contemporary art and gallery exhibition demo listing.",
        tiers: [
            tier("General Day Pass", 499, 5000),
            tier("Student Pass", 299, 1500),
            tier("Premium Day Pass", 999, 1500),
            tier("Collector Pass", 2499, 500),
            tier("VIP Preview", 4999, 200)
        ]
    },
    {
        eventCode: "SSC-ART-002",
        name: "Kochi-Muziris Biennale Showcase",
        category: "Art & Exhibitions",
        venue: "Aspinwall House, Fort Kochi",
        startsAt: "2027-03-20T04:30:00.000Z",
        endsAt: "2027-03-20T13:30:00.000Z",
        description: "An international contemporary art showcase demo listing.",
        tiers: [
            tier("General", 300, 2000),
            tier("Student", 150, 1000),
            tier("Guided Tour", 799, 300),
            tier("Curator Experience", 1499, 100)
        ]
    },
    {
        eventCode: "SSC-ART-003",
        name: "Digital Art Expo 2027",
        category: "Art & Exhibitions",
        venue: "Jio World Convention Centre, Mumbai",
        startsAt: "2027-04-17T04:30:00.000Z",
        endsAt: "2027-04-17T13:30:00.000Z",
        description: "An immersive digital art and technology exhibition.",
        tiers: [
            tier("General", 599, 3000),
            tier("Student", 299, 1000),
            tier("Premium Access", 1199, 1000),
            tier("Interactive Experience", 1999, 300)
        ]
    },
    {
        eventCode: "SSC-ART-004",
        name: "Contemporary Art Showcase",
        category: "Art & Exhibitions",
        venue: "Bikaner House, New Delhi",
        startsAt: "2027-05-15T04:30:00.000Z",
        endsAt: "2027-05-15T13:30:00.000Z",
        description: "A curated contemporary art exhibition demo listing.",
        tiers: [
            tier("General", 399, 1000),
            tier("Gallery Pass", 699, 500),
            tier("Artist Interaction", 1299, 200)
        ]
    },
    {
        eventCode: "SSC-ART-005",
        name: "Sculpture & Modern Art Exhibition",
        category: "Art & Exhibitions",
        venue: "Jawahar Kala Kendra, Jaipur",
        startsAt: "2027-06-12T04:30:00.000Z",
        endsAt: "2027-06-12T13:30:00.000Z",
        description: "A modern sculpture and fine art exhibition.",
        tiers: [
            tier("General", 299, 1500),
            tier("Student", 149, 500),
            tier("Premium Gallery", 799, 300),
            tier("Curated Tour", 1299, 100)
        ]
    },


    // =====================================================
    // 5. OUTDOOR & FESTIVALS
    // =====================================================

    {
        eventCode: "SSC-OUT-001",
        name: "Rann Utsav – The White Desert Festival",
        category: "Outdoor & Festivals",
        venue: "Rann Utsav Tent City, Dhordo, Kutch",
        startsAt: "2027-01-17T11:30:00.000Z",
        endsAt: "2027-01-17T18:30:00.000Z",
        description: "A cultural celebration in the White Rann.",
        tiers: [
            tier("Festival Day Pass", 999, 3000),
            tier("Cultural Evening", 1499, 1500),
            tier("Premium Tent Experience", 4999, 500),
            tier("Royal Tent Experience", 8999, 150)
        ]
    },
    {
        eventCode: "SSC-OUT-002",
        name: "Hornbill Cultural Festival",
        category: "Outdoor & Festivals",
        venue: "Kisama Heritage Village, Kohima, Nagaland",
        startsAt: "2027-12-01T03:30:00.000Z",
        endsAt: "2027-12-01T13:30:00.000Z",
        description: "A cultural festival featuring music and regional traditions.",
        tiers: [
            tier("General Entry", 500, 5000),
            tier("Student Entry", 250, 1500),
            tier("Festival Plus", 999, 1000),
            tier("Premium Cultural Pass", 1999, 300),
            tier("VIP Pass", 2999, 100)
        ]
    },
    {
        eventCode: "SSC-OUT-003",
        name: "NH7 Weekender – Music & Culture",
        category: "Outdoor & Festivals",
        venue: "Mahalaxmi Lawns, Pune",
        startsAt: "2027-02-27T10:30:00.000Z",
        endsAt: "2027-02-27T18:30:00.000Z",
        description: "An open-air music and culture festival demo listing.",
        tiers: [
            tier("General Festival Pass", 1499, 8000),
            tier("Early Entry", 2199, 3000),
            tier("Premium Deck", 3999, 1500),
            tier("VIP Festival Pass", 6999, 500)
        ]
    },
    {
        eventCode: "SSC-OUT-004",
        name: "Delhi Food Festival",
        category: "Outdoor & Festivals",
        venue: "Dilli Haat INA, New Delhi",
        startsAt: "2027-03-27T05:30:00.000Z",
        endsAt: "2027-03-27T15:30:00.000Z",
        description: "A food festival celebrating regional Indian cuisines.",
        tiers: [
            tier("General Entry", 199, 5000),
            tier("Food Explorer Pass", 499, 2000),
            tier("Foodie Premium Pass", 999, 500)
        ]
    },
    {
        eventCode: "SSC-OUT-005",
        name: "Delhi Winter Carnival",
        category: "Outdoor & Festivals",
        venue: "Sunder Nursery, New Delhi",
        startsAt: "2027-12-18T06:30:00.000Z",
        endsAt: "2027-12-18T16:30:00.000Z",
        description: "An outdoor winter carnival with food, music and activities.",
        tiers: [
            tier("General Entry", 299, 4000),
            tier("Family Pass", 799, 1000),
            tier("Premium Lounge", 1499, 300),
            tier("VIP Experience", 2499, 100)
        ]
    },


    // =====================================================
    // 6. AMUSEMENT PARKS
    // =====================================================

    {
        eventCode: "SSC-AMP-001",
        name: "Imagicaa Adventure Park Experience",
        category: "Amusement Parks",
        venue: "Imagicaa Theme Park, Khopoli, Maharashtra",
        startsAt: "2027-04-02T03:30:00.000Z",
        endsAt: "2027-04-02T13:30:00.000Z",
        description: "A full-day theme park and attraction experience.",
        tiers: [
            tier("Regular Day Pass", 1499, 5000),
            tier("Express Ride Pass", 2199, 2000),
            tier("Unlimited Premium Pass", 2999, 1000),
            tier("Family Experience Pass", 4999, 500)
        ]
    },
    {
        eventCode: "SSC-AMP-002",
        name: "Wonderla Bengaluru – Adventure Day",
        category: "Amusement Parks",
        venue: "Wonderla Amusement Park, Bengaluru",
        startsAt: "2027-04-24T03:30:00.000Z",
        endsAt: "2027-04-24T13:30:00.000Z",
        description: "A full-day amusement and water park experience.",
        tiers: [
            tier("Regular Entry", 1299, 4000),
            tier("Fast Track", 1999, 1500),
            tier("Premium Entry", 2499, 700),
            tier("Family Package", 3999, 300)
        ]
    },
    {
        eventCode: "SSC-AMP-003",
        name: "Wonderla Hyderabad – Splash Bash",
        category: "Amusement Parks",
        venue: "Wonderla Amusement Park, Hyderabad",
        startsAt: "2027-05-22T03:30:00.000Z",
        endsAt: "2027-05-22T13:30:00.000Z",
        description: "A water park and amusement experience.",
        tiers: [
            tier("Regular Entry", 1199, 3500),
            tier("Fast Track", 1899, 1200),
            tier("Premium Entry", 2499, 500)
        ]
    },
    {
        eventCode: "SSC-AMP-004",
        name: "Worlds of Wonder – Adventure Day",
        category: "Amusement Parks",
        venue: "Worlds of Wonder, Noida, Uttar Pradesh",
        startsAt: "2027-06-19T03:30:00.000Z",
        endsAt: "2027-06-19T13:30:00.000Z",
        description: "An amusement and water park day experience.",
        tiers: [
            tier("Regular Pass", 999, 3000),
            tier("Water Park Pass", 1299, 2000),
            tier("Combo Pass", 1699, 1000),
            tier("Fast Track Pass", 2299, 400),
            tier("Family Pass", 3499, 200)
        ]
    },
    {
        eventCode: "SSC-AMP-005",
        name: "Adventure Island – Summer Fun Day",
        category: "Amusement Parks",
        venue: "Adventure Island, Rohini, New Delhi",
        startsAt: "2027-07-10T03:30:00.000Z",
        endsAt: "2027-07-10T13:30:00.000Z",
        description: "A family amusement park experience demo listing.",
        tiers: [
            tier("General", 699, 2500),
            tier("Unlimited Rides", 999, 1200),
            tier("Fast Track", 1499, 500),
            tier("Family Package", 2499, 200)
        ]
    },


    // =====================================================
    // 7. KIDS & FAMILY
    // =====================================================

    {
        eventCode: "SSC-KID-001",
        name: "Disney on Ice – Magical Celebration",
        category: "Kids & Family",
        venue: "Jio World Garden, Mumbai",
        startsAt: "2027-08-07T10:30:00.000Z",
        endsAt: "2027-08-07T13:30:00.000Z",
        description: "A family entertainment and ice-show demo listing.",
        tiers: [
            tier("Silver", 999, 1000),
            tier("Gold", 1799, 700),
            tier("Platinum", 2999, 400),
            tier("VIP Family Experience", 4999, 150)
        ]
    },
    {
        eventCode: "SSC-KID-002",
        name: "Peppa Pig Live – Family Show",
        category: "Kids & Family",
        venue: "Siri Fort Sports Complex, New Delhi",
        startsAt: "2027-08-21T10:30:00.000Z",
        endsAt: "2027-08-21T12:30:00.000Z",
        description: "A children's live entertainment demo listing.",
        tiers: [
            tier("Standard", 499, 700),
            tier("Premium", 899, 400),
            tier("Front Row", 1499, 150)
        ]
    },
    {
        eventCode: "SSC-KID-003",
        name: "The Lion King – Family Musical",
        category: "Kids & Family",
        venue: "Gachibowli Indoor Stadium, Hyderabad",
        startsAt: "2027-09-04T10:30:00.000Z",
        endsAt: "2027-09-04T13:30:00.000Z",
        description: "A family musical theatre demo listing.",
        tiers: [
            tier("Balcony", 699, 800),
            tier("Silver", 1199, 500),
            tier("Gold", 1999, 300),
            tier("Royal Circle", 2999, 100)
        ]
    },
    {
        eventCode: "SSC-KID-004",
        name: "Masha and the Bear – Live",
        category: "Kids & Family",
        venue: "Phoenix Marketcity Courtyard, Chennai",
        startsAt: "2027-09-18T10:30:00.000Z",
        endsAt: "2027-09-18T12:30:00.000Z",
        description: "A live family entertainment demo listing.",
        tiers: [
            tier("General", 399, 600),
            tier("Silver", 699, 350),
            tier("Premium Family", 1199, 150)
        ]
    },
    {
        eventCode: "SSC-KID-005",
        name: "Kids Carnival & Magic Show",
        category: "Kids & Family",
        venue: "Palace Grounds, Bengaluru",
        startsAt: "2027-10-02T05:30:00.000Z",
        endsAt: "2027-10-02T13:30:00.000Z",
        description: "A family festival with magic and children's activities.",
        tiers: [
            tier("Kids Entry", 299, 1500),
            tier("Family Pass", 799, 700),
            tier("Premium Family Pass", 1299, 300),
            tier("VIP Experience", 1999, 100)
        ]
    },


    // =====================================================
    // 8. ADVENTURE & FUN
    // =====================================================

    {
        eventCode: "SSC-ADV-001",
        name: "Hot Air Balloon Fiesta",
        category: "Adventure & Fun",
        venue: "Aamby Valley City, Lonavala, Maharashtra",
        startsAt: "2027-01-09T01:30:00.000Z",
        endsAt: "2027-01-09T10:30:00.000Z",
        description: "A hot air balloon and outdoor adventure demo listing.",
        tiers: [
            tier("Ground Festival Pass", 499, 1000),
            tier("Balloon Ride", 2999, 200),
            tier("Sunrise Premium Ride", 4999, 100),
            tier("VIP Couple Experience", 8999, 40)
        ]
    },
    {
        eventCode: "SSC-ADV-002",
        name: "Himalayan Adventure Fest",
        category: "Adventure & Fun",
        venue: "Solang Valley, Manali, Himachal Pradesh",
        startsAt: "2027-02-13T03:30:00.000Z",
        endsAt: "2027-02-13T13:30:00.000Z",
        description: "An outdoor adventure festival demo listing.",
        tiers: [
            tier("Festival Entry", 599, 1500),
            tier("Adventure Pack", 1499, 700),
            tier("Premium Adventure Pack", 2999, 300),
            tier("Expedition Experience", 4999, 100),
            tier("VIP Mountain Experience", 6999, 40)
        ]
    },
    {
        eventCode: "SSC-ADV-003",
        name: "Aravalli Nature & Adventure Fest",
        category: "Adventure & Fun",
        venue: "Aravalli Biodiversity Park, Gurugram",
        startsAt: "2027-03-13T02:30:00.000Z",
        endsAt: "2027-03-13T10:30:00.000Z",
        description: "A nature, trekking and outdoor activity demo listing.",
        tiers: [
            tier("General Entry", 299, 1000),
            tier("Guided Nature Trail", 699, 400),
            tier("Adventure Pass", 1299, 150)
        ]
    },
    {
        eventCode: "SSC-ADV-004",
        name: "Rishikesh River Rafting Adventure",
        category: "Adventure & Fun",
        venue: "Shivpuri River Rafting Base, Rishikesh",
        startsAt: "2027-04-10T02:30:00.000Z",
        endsAt: "2027-04-10T10:30:00.000Z",
        description: "A river rafting and adventure sports demo listing.",
        tiers: [
            tier("Basic Rafting", 999, 500),
            tier("Extended Rafting", 1499, 300),
            tier("Premium Adventure", 2499, 120),
            tier("Private Group Experience", 4999, 30)
        ]
    },
    {
        eventCode: "SSC-ADV-005",
        name: "Pawna Lake Camping & Music Fest",
        category: "Adventure & Fun",
        venue: "Pawna Lake Camping Grounds, Lonavala",
        startsAt: "2027-05-29T09:30:00.000Z",
        endsAt: "2027-05-30T05:30:00.000Z",
        description: "An overnight camping, music and outdoor experience.",
        tiers: [
            tier("Camping Entry", 999, 500),
            tier("Lake View Tent", 1999, 250),
            tier("Premium Tent", 3499, 120),
            tier("Couple Experience", 4999, 60)
        ]
    }

];

async function seedEvents() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is missing from .env");
    }

    await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000
    });

    console.log("Connected to MongoDB.");

    const admin = await User.findOne({ role: "admin" }).select("_id");

    if (!admin) {
        throw new Error(
            "No admin account found. Run npm run seed:admin first."
        );
    }

    let inserted = 0;
    let skipped = 0;

    const eventCodes = new Set();

    for (const item of demoEvents) {
        if (eventCodes.has(item.eventCode)) {
            throw new Error(`Duplicate seed event code: ${item.eventCode}`);
        }

        eventCodes.add(item.eventCode);

        const existingEvent = await Event.findOne({
            eventCode: item.eventCode
        }).select("_id eventCode");

        // Never overwrite an existing event.
        // This protects inventory and booking references when rerun.
        if (existingEvent) {
            console.log(`SKIPPED: ${item.eventCode} already exists.`);
            skipped++;
            continue;
        }

        const startsAt = new Date(item.startsAt);
        const endsAt = new Date(item.endsAt);

        if (
            Number.isNaN(startsAt.getTime()) ||
            Number.isNaN(endsAt.getTime()) ||
            startsAt <= new Date() ||
            endsAt <= startsAt
        ) {
            throw new Error(
                `Invalid or non-future dates for ${item.eventCode}`
            );
        }

        if (item.tiers.length < 3 || item.tiers.length > 5) {
            throw new Error(
                `${item.eventCode} must have between 3 and 5 categories.`
            );
        }

        const categoryNames = item.tiers.map(
            category => category.name.trim().toLowerCase()
        );

        if (new Set(categoryNames).size !== categoryNames.length) {
            throw new Error(
                `Duplicate ticket category in ${item.eventCode}`
            );
        }

        const ticketCategories = item.tiers.map(category => {
            if (
                !Number.isSafeInteger(category.totalSeats) ||
                category.totalSeats < 1 ||
                !Number.isFinite(category.price) ||
                category.price < 0
            ) {
                throw new Error(
                    `Invalid inventory or price in ${item.eventCode}`
                );
            }

            return {
                name: category.name,
                price: category.price,
                totalSeats: category.totalSeats,
                availableSeats: category.totalSeats
            };
        });

        await Event.create({
            eventCode: item.eventCode,
            name: item.name,
            description: `${item.description}\n\n${DEMO_NOTE}`,
            venue: item.venue,
            category: item.category,
            startsAt,
            endsAt,
            ticketCategories,
            status: "published",
            createdBy: admin._id
        });

        inserted++;

        console.log(
            `INSERTED: ${item.eventCode} | ${item.name} | ${ticketCategories.length} categories`
        );
    }

    console.log("\n========== SEED SUMMARY ==========");
    console.log(`Total configured events: ${demoEvents.length}`);
    console.log(`New events inserted:    ${inserted}`);
    console.log(`Existing events skipped: ${skipped}`);

    const summary = await Event.aggregate([
        {
            $match: {
                eventCode: { $in: demoEvents.map(item => item.eventCode) }
            }
        },
        {
            $group: {
                _id: "$category",
                count: { $sum: 1 }
            }
        },
        {
            $sort: { _id: 1 }
        }
    ]);

    console.log("\nCategory summary:");

    summary.forEach(item => {
        console.log(`${item._id}: ${item.count} events`);
    });

    const totalSeeded = await Event.countDocuments({
        eventCode: { $in: demoEvents.map(item => item.eventCode) }
    });

    console.log(`\nTotal matching demo events in database: ${totalSeeded}`);
    console.log("==================================\n");
}

seedEvents()
    .catch(error => {
        console.error("\nEvent seeding failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
