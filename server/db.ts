import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'givehope.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  initSchema(db);
  seedInitialDemoData(db);
  ensureHomeDirectoryCategories(db);
  ensureVolunteerOpportunities(db);
  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('donor', 'volunteer', 'organizer', 'admin')),
      location TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      email_verified INTEGER NOT NULL DEFAULT 0,
      google_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS verification_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organizer_user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      org_type TEXT NOT NULL,
      registration_number TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      bank_account_holder TEXT NOT NULL,
      bank_account_masked TEXT NOT NULL,
      bank_ifsc TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      gallery_urls_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Documents Required')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS organization_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL CHECK (doc_type IN ('registration_certificate', 'identity_proof', 'bank_verification', 'supporting')),
      file_name TEXT NOT NULL,
      file_url TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      target_amount INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      beneficiary_details TEXT NOT NULL,
      supporting_doc_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending Approval' CHECK (status IN ('Draft', 'Pending Approval', 'Active', 'Completed', 'Rejected')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE SET NULL,
      amount INTEGER NOT NULL,
      donor_name TEXT NOT NULL,
      donor_email TEXT NOT NULL,
      donor_phone TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      is_anonymous INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Successful', 'Failed', 'Refunded')),
      receipt_number TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donation_id INTEGER NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      gateway TEXT NOT NULL DEFAULT 'razorpay_test',
      gateway_order_id TEXT NOT NULL,
      gateway_payment_id TEXT NOT NULL DEFAULT '',
      gateway_signature TEXT NOT NULL DEFAULT '',
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Successful', 'Failed', 'Refunded')),
      raw_payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS volunteer_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      location TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      required_skills TEXT NOT NULL,
      slots INTEGER NOT NULL DEFAULT 20,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS volunteer_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id INTEGER NOT NULL REFERENCES volunteer_opportunities(id) ON DELETE CASCADE,
      volunteer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      motivation TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected', 'Completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(opportunity_id, volunteer_user_id)
    );

    CREATE TABLE IF NOT EXISTS saved_organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, organization_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      donor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      donation_id INTEGER REFERENCES donations(id) ON DELETE SET NULL,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Unread' CHECK (status IN ('Unread', 'Reviewed', 'Resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      template_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      provider TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      provider_message_id TEXT NOT NULL DEFAULT '',
      has_pdf_attachment INTEGER NOT NULL DEFAULT 0,
      preview_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedInitialDemoData(db: DatabaseSync): void {
  const existingCount = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (existingCount.count > 0) return;

  const demoPasswordHash = hashPassword('GiveHope@2026');

  // Seed demo Donor, Volunteer, and Organizers (never seed Admin credentials)
  const insertUser = db.prepare(
    `INSERT INTO users (full_name, email, phone, password_hash, role, location, skills, availability, email_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  const donorId = Number(
    insertUser.run(
      'Ananya Sharma',
      'donor@givehope.org',
      '+91 98201 44510',
      demoPasswordHash,
      'donor',
      'Bengaluru, Karnataka',
      '',
      ''
    ).lastInsertRowid
  );

  const donor2Id = Number(
    insertUser.run(
      'Rohan Kulkarni',
      'rohan.donor@givehope.org',
      '+91 98450 22911',
      demoPasswordHash,
      'donor',
      'Pune, Maharashtra',
      '',
      ''
    ).lastInsertRowid
  );

  const volunteerId = Number(
    insertUser.run(
      'Meera Krishnan',
      'volunteer@givehope.org',
      '+91 97412 88320',
      demoPasswordHash,
      'volunteer',
      'Chennai, Tamil Nadu',
      'Teaching, Community Outreach, First Aid',
      'Weekends (Saturday & Sunday)'
    ).lastInsertRowid
  );

  const org1UserId = Number(
    insertUser.run(
      'Rajesh Nair',
      'organizer@givehope.org',
      '+91 98111 55200',
      demoPasswordHash,
      'organizer',
      'Bengaluru, Karnataka',
      '',
      ''
    ).lastInsertRowid
  );

  const org2UserId = Number(
    insertUser.run(
      'Farida Begum',
      'annapurna.org@givehope.org',
      '+91 99301 77412',
      demoPasswordHash,
      'organizer',
      'Hyderabad, Telangana',
      '',
      ''
    ).lastInsertRowid
  );

  const org3UserId = Number(
    insertUser.run(
      'Dr. Arvind Menon',
      'silvercare.org@givehope.org',
      '+91 98470 31029',
      demoPasswordHash,
      'organizer',
      'Kochi, Kerala',
      '',
      ''
    ).lastInsertRowid
  );

  const org4PendingUserId = Number(
    insertUser.run(
      'Suresh Deshmukh',
      'pending.org@givehope.org',
      '+91 97654 10892',
      demoPasswordHash,
      'organizer',
      'Nagpur, Maharashtra',
      '',
      ''
    ).lastInsertRowid
  );

  const insertOrg = db.prepare(
    `INSERT INTO organizations (
      organizer_user_id, name, org_type, registration_number, address, city, state, pin_code,
      contact_phone, contact_email, website, description, category,
      bank_account_holder, bank_account_masked, bank_ifsc, bank_name,
      logo_url, cover_url, gallery_urls_json, status, admin_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const org1Id = Number(
    insertOrg.run(
      org1UserId,
      'Vidya Jyoti Learning Foundation',
      'Public Charitable Trust',
      'TR-KA-2019-004812',
      '42 Indiranagar 2nd Stage, Near BDA Park',
      'Bengaluru',
      'Karnataka',
      '560038',
      '+91 80 4123 8890',
      'contact@vidyajyoti.demo',
      'https://vidyajyoti.demo',
      'Providing free after-school learning centers, notebooks, STEM kits, and scholarships for first-generation school learners across urban and peri-urban neighborhoods.',
      'Education',
      'Vidya Jyoti Learning Foundation',
      'XXXX XXXX 4821',
      'HDFC0000184',
      'HDFC Bank',
      '/src/assets/images/org_education_kids_1796002635510.jpg',
      '/src/assets/images/org_education_kids_1796002635510.jpg',
      JSON.stringify(['/src/assets/images/org_education_kids_1796002635510.jpg', '/src/assets/images/hero_helping_hands_1796002634481.jpg']),
      'Approved',
      'All registration, PAN/80G, and trustee bank mandate documents verified.'
    ).lastInsertRowid
  );

  const org2Id = Number(
    insertOrg.run(
      org2UserId,
      'Annapurna Community Kitchens',
      'Section 8 Non-Profit Company',
      'NP-TS-2020-009145',
      '18 Jubilee Hills Road No. 12',
      'Hyderabad',
      'Telangana',
      '500033',
      '+91 40 2355 7710',
      'hello@annapurnakitchens.demo',
      'https://annapurnakitchens.demo',
      'Operating hygienic neighborhood kitchens that prepare and distribute warm, balanced meals daily for daily-wage families, hospital visitors, and school children.',
      'Food Relief',
      'Annapurna Community Kitchens',
      'XXXX XXXX 9104',
      'SBIN0004321',
      'State Bank of India',
      '/src/assets/images/org_food_relief_1796002636095.jpg',
      '/src/assets/images/org_food_relief_1796002636095.jpg',
      JSON.stringify(['/src/assets/images/org_food_relief_1796002636095.jpg']),
      'Approved',
      'FSSAI kitchen compliance and trust registration verified.'
    ).lastInsertRowid
  );

  const org3Id = Number(
    insertOrg.run(
      org3UserId,
      'SilverCare Senior & Health Trust',
      'Registered Society',
      'SOC-KL-2018-002310',
      '7 Marine Drive Courtyard Lane',
      'Kochi',
      'Kerala',
      '682031',
      '+91 484 239 4412',
      'care@silvercaretrust.demo',
      'https://silvercaretrust.demo',
      'Supporting abandoned senior citizens with residential care, geriatric physiotherapy, mobile medical camps, and rural clean water initiatives.',
      'Elderly Care',
      'SilverCare Senior & Health Trust',
      'XXXX XXXX 6502',
      'ICIC0000842',
      'ICICI Bank',
      '/src/assets/images/org_elderly_care_1796002634863.jpg',
      '/src/assets/images/org_elderly_care_1796002634863.jpg',
      JSON.stringify(['/src/assets/images/org_elderly_care_1796002634863.jpg', '/src/assets/images/campaign_medical_camp_1796002636618.jpg']),
      'Approved',
      'Verified clinical trusteeship and bank account details.'
    ).lastInsertRowid
  );

  const org4Id = Number(
    insertOrg.run(
      org4PendingUserId,
      'Nirmal Rural Shelter & Relief',
      'Public Charitable Trust',
      'TR-MH-2024-011890',
      '104 Sitabuldi Main Road',
      'Nagpur',
      'Maharashtra',
      '440012',
      '+91 712 254 0091',
      'team@nirmalshelter.demo',
      '',
      'Providing winter blankets, emergency flood kits, and temporary shelter beds for displaced rural families in Vidarbha.',
      'Community Support',
      'Nirmal Rural Shelter & Relief',
      'XXXX XXXX 3371',
      'BARB0NAGPUR',
      'Bank of Baroda',
      '/src/assets/images/hero_helping_hands_1796002634481.jpg',
      '/src/assets/images/hero_helping_hands_1796002634481.jpg',
      JSON.stringify([]),
      'Pending',
      ''
    ).lastInsertRowid
  );

  const insertDoc = db.prepare(
    `INSERT INTO organization_documents (organization_id, doc_type, file_name, file_url, mime_type) VALUES (?, ?, ?, ?, ?)`
  );
  for (const oid of [org1Id, org2Id, org3Id, org4Id]) {
    insertDoc.run(oid, 'registration_certificate', 'trust_registration_certificate.pdf', '/api/demo-doc/trust_registration_certificate.pdf', 'application/pdf');
    insertDoc.run(oid, 'identity_proof', 'authorized_representative_id.pdf', '/api/demo-doc/authorized_representative_id.pdf', 'application/pdf');
    insertDoc.run(oid, 'bank_verification', 'cancelled_cheque_verification.pdf', '/api/demo-doc/cancelled_cheque_verification.pdf', 'application/pdf');
  }

  const insertCampaign = db.prepare(
    `INSERT INTO campaigns (
      organization_id, title, description, category, image_url, target_amount, start_date, end_date,
      beneficiary_details, supporting_doc_url, status, admin_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const camp1Id = Number(
    insertCampaign.run(
      org1Id,
      'Solar Learning Hubs & School Kits for 400 Children',
      'Equip four community study centers with solar study lamps, bilingual storybooks, geometry boxes, and school backpacks for the upcoming academic term.',
      'Education',
      '/src/assets/images/org_education_kids_1796002635510.jpg',
      150000,
      '2026-10-01',
      '2027-02-28',
      '400 primary and middle school children across 4 Bengaluru wards.',
      '/api/demo-doc/campaign_budget_sheet.pdf',
      'Active',
      'Verified budget breakdown and beneficiary school roster.'
    ).lastInsertRowid
  );

  const camp2Id = Number(
    insertCampaign.run(
      org3Id,
      'Clean Drinking Water Filtration Stations for 6 Villages',
      'Install gravity-fed UV and sand water filtration kiosks with community maintenance training so rural families have safe drinking water year-round.',
      'Clean Water',
      '/src/assets/images/campaign_clean_water_1796002635910.jpg',
      240000,
      '2026-10-15',
      '2027-03-31',
      '1,800 residents across 6 panchayat villages in Ernakulam district.',
      '/api/demo-doc/water_station_blueprint.pdf',
      'Active',
      'Engineering quote and panchayat NOC verified.'
    ).lastInsertRowid
  );

  const camp3Id = Number(
    insertCampaign.run(
      org3Id,
      'Mobile Medical Clinics & Senior Eye Care Camps',
      'Fund weekly doctor-led mobile health camps providing blood pressure screening, diabetes medicines, cataract referrals, and mobility aids.',
      'Healthcare',
      '/src/assets/images/campaign_medical_camp_1796002636618.jpg',
      180000,
      '2026-11-01',
      '2027-03-15',
      '650 senior citizens and low-income residents across coastal clinics.',
      '/api/demo-doc/medical_camp_schedule.pdf',
      'Active',
      'Medical council roster verified.'
    ).lastInsertRowid
  );

  insertCampaign.run(
    org2Id,
    'Mid-Day Nutrition Kitchen Expansion',
    'Add two high-capacity steam cookers and insulated meal transport containers to serve 500 additional hot lunches daily.',
    'Food Relief',
    '/src/assets/images/org_food_relief_1796002636095.jpg',
    200000,
    '2026-12-01',
    '2027-04-30',
    '500 daily-wage workers and school families.',
    '/api/demo-doc/kitchen_equipment_quote.pdf',
    'Pending Approval',
    ''
  );

  // Seed verified successful donations & transactions (so raised amounts are 100% database-driven)
  const insertDonation = db.prepare(
    `INSERT INTO donations (
      donor_user_id, organization_id, campaign_id, amount, donor_name, donor_email, donor_phone,
      message, is_anonymous, payment_method, payment_status, receipt_number, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertTx = db.prepare(
    `INSERT INTO payment_transactions (
      donation_id, gateway, gateway_order_id, gateway_payment_id, gateway_signature, amount, currency, status, raw_payload, created_at
    ) VALUES (?, 'razorpay_test', ?, ?, ?, ?, 'INR', 'Successful', ?, ?)`
  );

  const seededDonations = [
    {
      donorUserId: donorId,
      orgId: org1Id,
      campId: camp1Id,
      amount: 25000,
      name: 'Ananya Sharma',
      email: 'donor@givehope.org',
      phone: '+91 98201 44510',
      msg: 'Wishing every student a bright academic year ahead.',
      anon: 0,
      method: 'UPI (Razorpay Test)',
      receipt: 'GH-2026-1001',
      date: '2026-11-12 10:15:00',
    },
    {
      donorUserId: donor2Id,
      orgId: org1Id,
      campId: camp1Id,
      amount: 42000,
      name: 'Rohan Kulkarni',
      email: 'rohan.donor@givehope.org',
      phone: '+91 98450 22911',
      msg: 'Happy to contribute toward solar study lamps.',
      anon: 0,
      method: 'NetBanking (Razorpay Test)',
      receipt: 'GH-2026-1002',
      date: '2026-11-15 14:30:00',
    },
    {
      donorUserId: donorId,
      orgId: org3Id,
      campId: camp2Id,
      amount: 65000,
      name: 'Ananya Sharma',
      email: 'donor@givehope.org',
      phone: '+91 98201 44510',
      msg: 'Clean drinking water changes entire communities.',
      anon: 0,
      method: 'UPI (Razorpay Test)',
      receipt: 'GH-2026-1003',
      date: '2026-11-18 09:45:00',
    },
    {
      donorUserId: donor2Id,
      orgId: org3Id,
      campId: camp3Id,
      amount: 54000,
      name: 'Rohan Kulkarni',
      email: 'rohan.donor@givehope.org',
      phone: '+91 98450 22911',
      msg: 'For the mobile senior eye care camps.',
      anon: 0,
      method: 'Card (Razorpay Test)',
      receipt: 'GH-2026-1004',
      date: '2026-11-21 16:20:00',
    },
    {
      donorUserId: donorId,
      orgId: org2Id,
      campId: null,
      amount: 15000,
      name: 'Ananya Sharma',
      email: 'donor@givehope.org',
      phone: '+91 98201 44510',
      msg: 'Keep up the warm community meals.',
      anon: 0,
      method: 'UPI (Razorpay Test)',
      receipt: 'GH-2026-1005',
      date: '2026-11-24 11:05:00',
    },
  ];

  const insertedDonationIds: number[] = [];
  seededDonations.forEach((d, idx) => {
    const did = Number(
      insertDonation.run(
        d.donorUserId,
        d.orgId,
        d.campId,
        d.amount,
        d.name,
        d.email,
        d.phone,
        d.msg,
        d.anon,
        d.method,
        'Successful',
        d.receipt,
        d.date
      ).lastInsertRowid
    );
    insertedDonationIds.push(did);
    insertTx.run(
      did,
      `order_demo_gh_${1001 + idx}`,
      `pay_demo_gh_${1001 + idx}`,
      `sig_demo_verified_${1001 + idx}`,
      d.amount,
      JSON.stringify({ mode: 'demo_seed', verified: true }),
      d.date
    );
  });

  // Seed Volunteer Opportunities
  const insertOpp = db.prepare(
    `INSERT INTO volunteer_opportunities (organization_id, title, description, location, event_date, event_time, required_skills, slots)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const opp1Id = Number(
    insertOpp.run(
      org1Id,
      'Weekend Math & Reading Mentor',
      'Assist primary students with reading comprehension, foundational arithmetic, and creative science worksheets at our Indiranagar center.',
      'Bengaluru, Karnataka',
      '2026-12-06',
      '09:30 AM – 01:00 PM',
      'Teaching, Patience, English or Kannada',
      15
    ).lastInsertRowid
  );

  const opp2Id = Number(
    insertOpp.run(
      org2Id,
      'Community Kitchen Meal Packaging & Distribution',
      'Help sort fresh produce, pack biodegradable meal boxes, and assist with orderly distribution at the Jubilee Hills center.',
      'Hyderabad, Telangana',
      '2026-12-08',
      '11:00 AM – 02:30 PM',
      'Teamwork, Food Handling, Logistics',
      25
    ).lastInsertRowid
  );

  const opp3Id = Number(
    insertOpp.run(
      org3Id,
      'Senior Care Courtyard Companion & Health Camp Desk',
      'Spend quality afternoon time reading with seniors and help coordinate registration tables during our monthly health checkup camp.',
      'Kochi, Kerala',
      '2026-12-13',
      '10:00 AM – 03:00 PM',
      'Communication, First Aid, Caregiving',
      12
    ).lastInsertRowid
  );

  // Seed Volunteer Applications
  const insertApp = db.prepare(
    `INSERT INTO volunteer_applications (opportunity_id, volunteer_user_id, motivation, availability, status) VALUES (?, ?, ?, ?, ?)`
  );
  insertApp.run(opp1Id, volunteerId, 'I have tutored middle school children for two years and love weekend mentoring.', 'Weekends (Saturday & Sunday)', 'Accepted');
  insertApp.run(opp3Id, volunteerId, 'Previously coordinated college blood & eye camps; happy to assist seniors.', 'Saturdays', 'Completed');

  // Saved org for demo donor
  db.prepare('INSERT INTO saved_organizations (user_id, organization_id) VALUES (?, ?)').run(donorId, org1Id);

  // Seed Reviews (2 Approved, 1 Pending moderation)
  const insertReview = db.prepare(
    `INSERT INTO reviews (organization_id, donor_user_id, donation_id, rating, title, comment, status, admin_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertReview.run(
    org1Id,
    donorId,
    insertedDonationIds[0],
    5,
    'Transparent updates and real classroom impact',
    'Received my PDF receipt immediately and saw photos of the solar lamps delivered to the Indiranagar learning center two weeks later.',
    'Approved',
    'Verified donor review.',
    '2026-11-19 12:00:00'
  );
  insertReview.run(
    org3Id,
    donor2Id,
    insertedDonationIds[3],
    5,
    'Well-organized medical camps for seniors',
    'My grandmother attended one of their Kochi outreach camps. The volunteer doctors were thorough and respectful.',
    'Approved',
    'Verified donor review.',
    '2026-11-23 16:40:00'
  );
  insertReview.run(
    org2Id,
    donorId,
    insertedDonationIds[4],
    4,
    'Great daily meal service, hoping for more weekend updates',
    'Very clean kitchen operations and quick receipt delivery. Would love monthly meal count summaries.',
    'Pending',
    '',
    '2026-11-26 09:10:00'
  );

  // Seed a sample contact message
  db.prepare(
    `INSERT INTO contact_messages (name, email, phone, subject, message, status) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    'Vikram Patel',
    'vikram.patel@example.org',
    '+91 98765 43210',
    'Corporate Volunteer Day Inquiry',
    'Our university NSS team of 30 students would like to partner with verified kitchens in December. Please advise how to coordinate.',
    'Unread'
  );

  // Seed platform settings
  const insertSetting = db.prepare('INSERT INTO platform_settings (key, value) VALUES (?, ?)');
  insertSetting.run('platform_name', 'GiveHope – Helping Hands');
  insertSetting.run('support_email', 'support@givehope.org');
  insertSetting.run('support_phone', '+91 80 4900 2210');
  insertSetting.run('platform_fee_percent', '0');
  insertSetting.run('demo_notice', 'Demo dataset seeded for college demonstration');
}

function ensureHomeDirectoryCategories(db: DatabaseSync): void {
  const ensureSeedOrg = (cfg: {
    userEmail: string;
    userName: string;
    userPhone: string;
    userLocation: string;
    name: string;
    orgType: string;
    regNo: string;
    address: string;
    city: string;
    state: string;
    pin: string;
    phone: string;
    email: string;
    website: string;
    description: string;
    category: string;
    bankHolder: string;
    bankMasked: string;
    ifsc: string;
    bankName: string;
    logoUrl: string;
    coverUrl: string;
    adminNote: string;
  }) => {
    const existingOrg = db
      .prepare('SELECT id FROM organizations WHERE name = ? LIMIT 1')
      .get(cfg.name) as { id?: number } | undefined;
    if (existingOrg?.id) return;

    const existingUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(cfg.userEmail) as { id?: number } | undefined;

    let orgUserId: number;
    if (existingUser?.id) {
      orgUserId = Number(existingUser.id);
    } else {
      orgUserId = Number(
        db
          .prepare(
            `INSERT INTO users (full_name, email, phone, password_hash, role, location, skills, availability, email_verified)
             VALUES (?, ?, ?, ?, 'organizer', ?, '', '', 1)`
          )
          .run(cfg.userName, cfg.userEmail, cfg.userPhone, hashPassword('GiveHope@2026'), cfg.userLocation)
          .lastInsertRowid
      );
    }

    const orgRes = db
      .prepare(
        `INSERT INTO organizations (
          organizer_user_id, name, org_type, registration_number, address, city, state, pin_code,
          contact_phone, contact_email, website, description, category,
          bank_account_holder, bank_account_masked, bank_ifsc, bank_name,
          logo_url, cover_url, gallery_urls_json, status, admin_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Approved', ?)`
      )
      .run(
        orgUserId,
        cfg.name,
        cfg.orgType,
        cfg.regNo,
        cfg.address,
        cfg.city,
        cfg.state,
        cfg.pin,
        cfg.phone,
        cfg.email,
        cfg.website,
        cfg.description,
        cfg.category,
        cfg.bankHolder,
        cfg.bankMasked,
        cfg.ifsc,
        cfg.bankName,
        cfg.logoUrl,
        cfg.coverUrl,
        JSON.stringify([cfg.logoUrl, cfg.coverUrl]),
        cfg.adminNote
      );

    const orgId = Number(orgRes.lastInsertRowid);
    const insertDoc = db.prepare(
      `INSERT INTO organization_documents (organization_id, doc_type, file_name, file_url, mime_type) VALUES (?, ?, ?, ?, ?)`
    );
    insertDoc.run(orgId, 'registration_certificate', 'trust_registration_certificate.pdf', '/api/demo-doc/trust_registration_certificate.pdf', 'application/pdf');
    insertDoc.run(orgId, 'identity_proof', 'authorized_representative_id.pdf', '/api/demo-doc/authorized_representative_id.pdf', 'application/pdf');
    insertDoc.run(orgId, 'bank_verification', 'cancelled_cheque_verification.pdf', '/api/demo-doc/cancelled_cheque_verification.pdf', 'application/pdf');
  };

  ensureSeedOrg({
    userEmail: 'aasha.orphanage@givehope.org',
    userName: 'Kavita Joshi',
    userPhone: '+91 98220 66104',
    userLocation: 'Pune, Maharashtra',
    name: 'Aasha Bal Bhavan Orphanage',
    orgType: 'Public Charitable Trust',
    regNo: 'TR-MH-2017-003912',
    address: '14 Kothrud Paud Road, Near Saraswati Mandir',
    city: 'Pune',
    state: 'Maharashtra',
    pin: '411038',
    phone: '+91 20 2543 7788',
    email: 'care@aashabalbhavan.demo',
    website: 'https://aashabalbhavan.demo',
    description:
      'A nurturing residential home and school support orphanage caring for 85 orphaned and abandoned children with nutritious meals, counseling, and formal education.',
    category: 'Orphanages',
    bankHolder: 'Aasha Bal Bhavan Trust',
    bankMasked: 'XXXX XXXX 7719',
    ifsc: 'SBIN0001122',
    bankName: 'State Bank of India',
    logoUrl: '/src/assets/images/bg_orphanages_bright_1796007457117.jpg',
    coverUrl: '/src/assets/images/bg_orphanages_bright_1796007457117.jpg',
    adminNote: 'Orphanage registration, child welfare compliance, and bank details verified.',
  });

  ensureSeedOrg({
    userEmail: 'sneha.orphanage@givehope.org',
    userName: 'Lakshmi Narayanan',
    userPhone: '+91 98401 33421',
    userLocation: 'Chennai, Tamil Nadu',
    name: 'Sneha Sadan Children Home',
    orgType: 'Registered Society',
    regNo: 'SOC-TN-2016-006142',
    address: '29 Besant Avenue, Adyar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pin: '600020',
    phone: '+91 44 2491 5502',
    email: 'hello@snehasadan.demo',
    website: 'https://snehasadan.demo',
    description:
      'Providing a bright, joyful family-style orphanage home for 64 children with after-school tutoring, creative arts, health checkups, and warm daily nutrition.',
    category: 'Orphanages',
    bankHolder: 'Sneha Sadan Welfare Society',
    bankMasked: 'XXXX XXXX 5520',
    ifsc: 'HDFC0000412',
    bankName: 'HDFC Bank',
    logoUrl: '/src/assets/images/org_education_kids_1796002635510.jpg',
    coverUrl: '/src/assets/images/org_education_kids_1796002635510.jpg',
    adminNote: 'Juvenile care license, 80G certificate, and bank mandate verified.',
  });

  ensureSeedOrg({
    userEmail: 'shanti.oldage@givehope.org',
    userName: 'Harishankar Iyer',
    userPhone: '+91 98802 11904',
    userLocation: 'Bengaluru, Karnataka',
    name: 'Shanti Niketan Senior Living Home',
    orgType: 'Public Charitable Trust',
    regNo: 'TR-KA-2015-008320',
    address: '52 Jayanagar 4th Block, Garden Street',
    city: 'Bengaluru',
    state: 'Karnataka',
    pin: '560011',
    phone: '+91 80 2663 4419',
    email: 'care@shantiniketansenior.demo',
    website: 'https://shantiniketansenior.demo',
    description:
      'A peaceful sunlit old age home offering dignified accommodation, 24/7 nursing care, balanced diets, physiotherapy, and joyful community companionship for 70 elders.',
    category: 'Old Age Homes',
    bankHolder: 'Shanti Niketan Senior Care Trust',
    bankMasked: 'XXXX XXXX 6148',
    ifsc: 'ICIC0000271',
    bankName: 'ICICI Bank',
    logoUrl: '/src/assets/images/bg_old_age_homes_bright_1796007457752.jpg',
    coverUrl: '/src/assets/images/bg_old_age_homes_bright_1796007457752.jpg',
    adminNote: 'Senior care trust deed, municipal safety certificate, and bank account verified.',
  });
}

function ensureVolunteerOpportunities(db: DatabaseSync): void {
  const approvedOrgs = db
    .prepare("SELECT id, name, city, state FROM organizations WHERE status = 'Approved' ORDER BY id ASC")
    .all() as Array<{ id: number; name: string; city: string; state: string }>;
  if (approvedOrgs.length === 0) return;

  const findOrg = (keyword: string) =>
    approvedOrgs.find((o) => o.name.toLowerCase().includes(keyword)) || approvedOrgs[0];

  const desired = [
    {
      title: 'Help with Clothes',
      org: findOrg('silvercare') || findOrg('annapurna'),
      description:
        'Sort, size-tag, and pack clean donated winter garments, blankets, and daily wear for shelter residents and low-income families.',
      location: 'Kochi, Kerala',
      event_date: '2026-12-07',
      event_time: '10:00 AM – 01:30 PM',
      required_skills: 'Garment Sorting, Packaging, Community Care',
      slots: 18,
    },
    {
      title: 'Donate Books to Orphans',
      org: findOrg('aasha') || findOrg('vidya'),
      description:
        'Organize donated storybooks, school textbooks, and reading workbooks into age-tiered mini libraries and read aloud with children.',
      location: 'Pune, Maharashtra',
      event_date: '2026-12-09',
      event_time: '03:00 PM – 06:00 PM',
      required_skills: 'Book Cataloging, Storytelling, Child Engagement',
      slots: 14,
    },
    {
      title: 'Food Distribution',
      org: findOrg('annapurna'),
      description:
        'Assist community kitchen teams in packing warm nutritious lunch boxes and serving meals cleanly to daily-wage families.',
      location: 'Hyderabad, Telangana',
      event_date: '2026-12-11',
      event_time: '11:30 AM – 02:30 PM',
      required_skills: 'Food Hygiene, Meal Packing, Teamwork',
      slots: 24,
    },
    {
      title: 'Childcare Support',
      org: findOrg('aasha') || findOrg('vidya'),
      description:
        'Support orphanage caregivers with afternoon homework guidance, art crafts, and recreational games for children aged 5 to 12.',
      location: 'Pune, Maharashtra',
      event_date: '2026-12-13',
      event_time: '02:00 PM – 05:30 PM',
      required_skills: 'Patience, Mentoring, Arts & Activities',
      slots: 12,
    },
    {
      title: 'Health Camps',
      org: findOrg('silvercare'),
      description:
        'Coordinate patient check-in desks, assist nurses with queue flow, and guide elderly attendees through vision and vitals screenings.',
      location: 'Kochi, Kerala',
      event_date: '2026-12-15',
      event_time: '09:00 AM – 02:00 PM',
      required_skills: 'Patient Intake, First Aid, Caregiving',
      slots: 16,
    },
    {
      title: 'Community Support',
      org: findOrg('vidya'),
      description:
        'Help neighborhood resource centers distribute family essentials, register new learners, and support weekend civic workshops.',
      location: 'Bengaluru, Karnataka',
      event_date: '2026-12-18',
      event_time: '10:00 AM – 02:00 PM',
      required_skills: 'Coordination, Outreach, Communication',
      slots: 20,
    },
  ];

  const existsStmt = db.prepare('SELECT id FROM volunteer_opportunities WHERE title = ? LIMIT 1');
  const insertStmt = db.prepare(
    `INSERT INTO volunteer_opportunities (organization_id, title, description, location, event_date, event_time, required_skills, slots)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const opp of desired) {
    const found = existsStmt.get(opp.title) as { id?: number } | undefined;
    if (!found?.id) {
      insertStmt.run(
        opp.org.id,
        opp.title,
        opp.description,
        opp.location,
        opp.event_date,
        opp.event_time,
        opp.required_skills,
        opp.slots
      );
    }
  }
}

