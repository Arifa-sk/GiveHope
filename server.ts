import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db.ts';
import { getActiveEmailProvider, sendPlatformEmail } from './server/email.ts';
import { generateDonationReceiptPdfBuffer } from './server/pdf.ts';
import {
  hashPassword,
  resolveSafeUploadPath,
  saveBase64Upload,
  SessionPayload,
  signReceiptAccessToken,
  signSandboxOrderToken,
  signSessionToken,
  verifyPassword,
  verifyRazorpaySignature,
  verifyReceiptAccessToken,
  verifySandboxOrderToken,
  verifySessionToken,
} from './server/security.ts';

dotenv.config();

interface AuthedRequest extends Request {
  auth?: SessionPayload;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    full_name: String(row.full_name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    role: String(row.role || ''),
    location: String(row.location || ''),
    skills: String(row.skills || ''),
    availability: String(row.availability || ''),
    avatar_url: String(row.avatar_url || ''),
    email_verified: Boolean(row.email_verified),
    created_at: String(row.created_at || ''),
  };
}

function getAuthFromRequest(req: Request): SessionPayload | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return verifySessionToken(token);
  }
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return verifySessionToken(req.query.token.trim());
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.auth = auth;
  next();
}

function requireRole(...roles: Array<SessionPayload['role']>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.auth.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

async function startServer() {
  const db = getDb();
  const app = express();

  app.use(express.json({ limit: '16mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public auth & gateway capabilities config
  app.get('/api/auth/config', (_req, res) => {
    const envAdminPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const claimedSetting = db
      .prepare("SELECT value FROM platform_settings WHERE key = 'admin_passcode_hash'")
      .get() as { value?: string } | undefined;
    const adminClaimRequired = !envAdminPasscode && !claimedSetting?.value;
    const razorpayConfigured = Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
    );
    res.json({
      adminClaimRequired,
      googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim()),
      googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
      razorpayMode: razorpayConfigured ? 'razorpay_live_test' : 'razorpay_demo_sandbox',
      razorpayKeyId: process.env.RAZORPAY_KEY_ID?.trim() || '',
      emailProvider: getActiveEmailProvider(),
    });
  });

  // Protected / public uploaded files
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    const resolved = resolveSafeUploadPath(filename);
    if (!resolved) {
      return res.status(404).json({ error: 'File not found.' });
    }

    const privateDoc = db
      .prepare(
        `SELECT od.id, o.organizer_user_id
         FROM organization_documents od
         JOIN organizations o ON o.id = od.organization_id
         WHERE od.file_url = ?`
      )
      .get(`/api/uploads/${filename}`) as { id: number; organizer_user_id: number } | undefined;

    if (privateDoc) {
      const auth = getAuthFromRequest(req);
      if (!auth || (auth.role !== 'admin' && auth.userId !== privateDoc.organizer_user_id)) {
        return res.status(403).json({ error: 'Restricted verification document.' });
      }
    }

    res.sendFile(resolved);
  });

  // Demo verification document preview for seeded organizations (Admin / owning Organizer only)
  app.get('/api/demo-doc/:docName', requireAuth, (req: AuthedRequest, res) => {
    if (req.auth!.role !== 'admin' && req.auth!.role !== 'organizer') {
      return res.status(403).json({ error: 'Restricted verification document.' });
    }
    const cleanName = String(req.params.docName || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '');
    const pdfBuffer = generateDonationReceiptPdfBuffer({
      receiptNumber: 'DOC-VERIFIED',
      donationDate: new Date().toISOString(),
      donorName: 'Authorized NGO Verification File',
      donorEmail: req.auth!.email,
      donorPhone: 'Verified Registry',
      isAnonymous: false,
      organizationName: cleanName,
      registrationNumber: 'Submitted via GiveHope Onboarding',
      bankAccountMasked: 'Verified on file',
      campaignTitle: 'Document Verification Record',
      amountInr: 0,
      paymentMethod: 'Official Document',
      transactionRef: cleanName,
      paymentStatus: 'On File for Admin Review',
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${cleanName}"`);
    res.send(pdfBuffer);
  });

  // ---------------------------------------------------------------------------
  // PUBLIC ENDPOINTS
  // ---------------------------------------------------------------------------

  app.get('/api/public/overview', (_req, res) => {
    const orgCount = db
      .prepare("SELECT COUNT(*) AS count FROM organizations WHERE status = 'Approved'")
      .get() as { count: number };
    const donationStats = db
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total_amount, COUNT(*) AS count FROM donations WHERE payment_status = 'Successful'")
      .get() as { total_amount: number; count: number };
    const volunteerCount = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'volunteer'")
      .get() as { count: number };
    const activeCampaignCount = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         WHERE c.status = 'Active' AND o.status = 'Approved'`
      )
      .get() as { count: number };

    const featuredOrganizations = db
      .prepare(
        `SELECT o.id, o.name, o.org_type, o.city, o.state, o.category, o.description, o.logo_url, o.cover_url, o.status,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.organization_id = o.id AND d.payment_status = 'Successful'), 0) AS total_raised,
          COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved'), 0) AS avg_rating,
          (SELECT COUNT(*) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved') AS review_count
         FROM organizations o
         WHERE o.status = 'Approved'
         ORDER BY total_raised DESC, o.id ASC
         LIMIT 6`
      )
      .all();

    const activeCampaigns = db
      .prepare(
        `SELECT c.*, o.name AS organization_name, o.city AS organization_city, o.state AS organization_state,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised,
          (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful') AS donor_count
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         WHERE c.status = 'Active' AND o.status = 'Approved'
         ORDER BY c.id ASC
         LIMIT 6`
      )
      .all();

    const opportunities = db
      .prepare(
        `SELECT vo.*, o.name AS organization_name, o.city AS organization_city
         FROM volunteer_opportunities vo
         JOIN organizations o ON o.id = vo.organization_id
         WHERE o.status = 'Approved'
         ORDER BY vo.event_date ASC
         LIMIT 6`
      )
      .all();

    res.json({
      stats: {
        organizationsSupported: Number(orgCount.count),
        donationsReceivedInr: Number(donationStats.total_amount),
        donationTransactions: Number(donationStats.count),
        volunteersRegistered: Number(volunteerCount.count),
        activeCampaigns: Number(activeCampaignCount.count),
        estimatedPeopleHelped: Math.max(120, Math.round(Number(donationStats.total_amount) / 140)),
        isDemoData: true,
      },
      featuredOrganizations,
      activeCampaigns,
      opportunities,
    });
  });

  app.get('/api/public/search-suggestions', (req, res) => {
    const rawQ = String(req.query.q || '').trim().toLowerCase();
    const scope = String(req.query.scope || 'organizations') === 'campaigns' ? 'campaigns' : 'organizations';
    const escaped = rawQ.replace(/[\\%_]/g, '\\$&');
    const likePattern = `%${escaped}%`;

    const suggestions: Array<{
      id: string;
      kind: 'organization' | 'campaign' | 'category';
      entityId?: number;
      organizationId?: number;
      label: string;
      sublabel: string;
      category: string;
    }> = [];

    if (scope === 'organizations') {
      const baseCategories = ['Old Age Homes', 'Orphanages'];
      const dbCats = db
        .prepare(`SELECT DISTINCT category FROM organizations WHERE status = 'Approved'`)
        .all() as Array<{ category: string }>;
      const allCats = Array.from(new Set([...baseCategories, ...dbCats.map((c) => c.category)])).sort();

      for (const cat of allCats) {
        if (!rawQ || cat.toLowerCase().includes(rawQ) || (cat === 'Old Age Homes' && 'elderly care'.includes(rawQ))) {
          suggestions.push({
            id: `cat-${cat}`,
            kind: 'category',
            label: cat,
            sublabel: 'Cause Category · Filter verified organizations',
            category: cat,
          });
        }
      }

      const orgRows = (
        rawQ
          ? db
              .prepare(
                `SELECT id, name, category, city, state
                 FROM organizations
                 WHERE status = 'Approved'
                   AND (
                     LOWER(name) LIKE ? ESCAPE '\\'
                     OR LOWER(category) LIKE ? ESCAPE '\\'
                     OR LOWER(city) LIKE ? ESCAPE '\\'
                     OR LOWER(state) LIKE ? ESCAPE '\\'
                     OR LOWER(description) LIKE ? ESCAPE '\\'
                   )
                 ORDER BY name ASC
                 LIMIT 6`
              )
              .all(likePattern, likePattern, likePattern, likePattern, likePattern)
          : db
              .prepare(
                `SELECT id, name, category, city, state
                 FROM organizations
                 WHERE status = 'Approved'
                 ORDER BY id ASC
                 LIMIT 5`
              )
              .all()
      ) as Array<{ id: number; name: string; category: string; city: string; state: string }>;

      for (const org of orgRows) {
        suggestions.push({
          id: `org-${org.id}`,
          kind: 'organization',
          entityId: org.id,
          organizationId: org.id,
          label: org.name,
          sublabel: `Verified Organization · ${org.category} · ${org.city}, ${org.state}`,
          category: org.category,
        });
      }
    } else {
      const dbCats = db
        .prepare(
          `SELECT DISTINCT c.category
           FROM campaigns c
           JOIN organizations o ON o.id = c.organization_id
           WHERE c.status = 'Active' AND o.status = 'Approved'`
        )
        .all() as Array<{ category: string }>;

      for (const row of dbCats) {
        if (!rawQ || row.category.toLowerCase().includes(rawQ)) {
          suggestions.push({
            id: `camp-cat-${row.category}`,
            kind: 'category',
            label: row.category,
            sublabel: 'Campaign Cause · Filter active campaigns',
            category: row.category,
          });
        }
      }

      const campRows = (
        rawQ
          ? db
              .prepare(
                `SELECT c.id, c.organization_id, c.title, c.category, o.name AS organization_name
                 FROM campaigns c
                 JOIN organizations o ON o.id = c.organization_id
                 WHERE c.status = 'Active' AND o.status = 'Approved'
                   AND (
                     LOWER(c.title) LIKE ? ESCAPE '\\'
                     OR LOWER(c.category) LIKE ? ESCAPE '\\'
                     OR LOWER(c.beneficiary_details) LIKE ? ESCAPE '\\'
                     OR LOWER(c.description) LIKE ? ESCAPE '\\'
                     OR LOWER(o.name) LIKE ? ESCAPE '\\'
                   )
                 ORDER BY c.created_at DESC
                 LIMIT 6`
              )
              .all(likePattern, likePattern, likePattern, likePattern, likePattern)
          : db
              .prepare(
                `SELECT c.id, c.organization_id, c.title, c.category, o.name AS organization_name
                 FROM campaigns c
                 JOIN organizations o ON o.id = c.organization_id
                 WHERE c.status = 'Active' AND o.status = 'Approved'
                 ORDER BY c.created_at DESC
                 LIMIT 5`
              )
              .all()
      ) as Array<{ id: number; organization_id: number; title: string; category: string; organization_name: string }>;

      for (const camp of campRows) {
        suggestions.push({
          id: `camp-${camp.id}`,
          kind: 'campaign',
          entityId: camp.id,
          organizationId: camp.organization_id,
          label: camp.title,
          sublabel: `Active Campaign · ${camp.organization_name} · ${camp.category}`,
          category: camp.category,
        });
      }
    }

    res.json({ suggestions: suggestions.slice(0, 8) });
  });

  app.get('/api/public/organizations', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const location = String(req.query.location || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'funded');

    let orderClause = 'total_raised DESC, o.id DESC';
    if (sort === 'newest') orderClause = 'o.created_at DESC';
    if (sort === 'rated') orderClause = 'avg_rating DESC, review_count DESC';
    if (sort === 'name') orderClause = 'o.name ASC';

    const rows = db
      .prepare(
        `SELECT o.id, o.name, o.org_type, o.registration_number, o.address, o.city, o.state, o.pin_code,
          o.contact_phone, o.contact_email, o.website, o.description, o.category, o.logo_url, o.cover_url, o.status, o.created_at,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.organization_id = o.id AND d.payment_status = 'Successful'), 0) AS total_raised,
          (SELECT COUNT(*) FROM campaigns c WHERE c.organization_id = o.id AND c.status = 'Active') AS active_campaigns_count,
          COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved'), 0) AS avg_rating,
          (SELECT COUNT(*) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved') AS review_count
         FROM organizations o
         WHERE o.status = 'Approved'
         ORDER BY ${orderClause}`
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows.filter((org) => {
      const nameMatch =
        !search ||
        String(org.name).toLowerCase().includes(search) ||
        String(org.category).toLowerCase().includes(search) ||
        String(org.city).toLowerCase().includes(search) ||
        String(org.state).toLowerCase().includes(search) ||
        String(org.description).toLowerCase().includes(search);
      const orgCat = String(org.category);
      const catMatch =
        !category ||
        category === 'All' ||
        orgCat === category ||
        (category === 'Old Age Homes' && orgCat === 'Elderly Care');
      const locText = `${org.city} ${org.state}`.toLowerCase();
      const locMatch = !location || location === 'all' || locText.includes(location);
      return nameMatch && catMatch && locMatch;
    });

    const categories = Array.from(
      new Set(['Old Age Homes', 'Orphanages', ...rows.map((r) => String(r.category))])
    ).sort();
    const locations = Array.from(new Set(rows.map((r) => `${r.city}, ${r.state}`))).sort();

    res.json({ organizations: filtered, categories, locations });
  });

  app.get('/api/public/organizations/:id', (req, res) => {
    const orgId = Number(req.params.id);
    if (!Number.isInteger(orgId) || orgId <= 0) {
      return res.status(400).json({ error: 'Invalid organization ID.' });
    }

    const org = db
      .prepare(
        `SELECT o.id, o.name, o.org_type, o.registration_number, o.address, o.city, o.state, o.pin_code,
          o.contact_phone, o.contact_email, o.website, o.description, o.category,
          o.bank_account_holder, o.bank_account_masked, o.bank_name,
          o.logo_url, o.cover_url, o.gallery_urls_json, o.status, o.created_at,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.organization_id = o.id AND d.payment_status = 'Successful'), 0) AS total_raised,
          (SELECT COUNT(*) FROM donations d WHERE d.organization_id = o.id AND d.payment_status = 'Successful') AS total_donors,
          COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved'), 0) AS avg_rating,
          (SELECT COUNT(*) FROM reviews r WHERE r.organization_id = o.id AND r.status = 'Approved') AS review_count
         FROM organizations o
         WHERE o.id = ? AND o.status = 'Approved'`
      )
      .get(orgId);

    if (!org) {
      return res.status(404).json({ error: 'Verified organization not found.' });
    }

    const campaigns = db
      .prepare(
        `SELECT c.*,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised,
          (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful') AS donor_count
         FROM campaigns c
         WHERE c.organization_id = ? AND c.status = 'Active'
         ORDER BY c.created_at DESC`
      )
      .all(orgId);

    const opportunities = db
      .prepare(
        `SELECT * FROM volunteer_opportunities WHERE organization_id = ? ORDER BY event_date ASC`
      )
      .all(orgId);

    const reviews = db
      .prepare(
        `SELECT r.id, r.rating, r.title, r.comment, r.created_at, u.full_name AS donor_name
         FROM reviews r
         JOIN users u ON u.id = r.donor_user_id
         WHERE r.organization_id = ? AND r.status = 'Approved'
         ORDER BY r.created_at DESC`
      )
      .all(orgId);

    const recentDonations = db
      .prepare(
        `SELECT id, amount, CASE WHEN is_anonymous = 1 THEN 'Anonymous Supporter' ELSE donor_name END AS display_name,
          message, created_at
         FROM donations
         WHERE organization_id = ? AND payment_status = 'Successful'
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all(orgId);

    // Check if logged-in donor is eligible to leave a review and fetch their existing review if any
    const auth = getAuthFromRequest(req);
    let canReview = false;
    let eligibleDonationId: number | null = null;
    let myReview: Record<string, unknown> | null = null;
    if (auth && auth.role === 'donor') {
      const donationRow = db
        .prepare(
          `SELECT id FROM donations
           WHERE organization_id = ?
             AND (donor_user_id = ? OR LOWER(donor_email) = LOWER(?))
             AND payment_status = 'Successful'
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(orgId, auth.userId, auth.email) as { id?: number } | undefined;
      if (donationRow?.id) {
        canReview = true;
        eligibleDonationId = Number(donationRow.id);
      }
      myReview =
        (db
          .prepare(
            `SELECT id, rating, title, comment, status, admin_note, created_at
             FROM reviews
             WHERE organization_id = ? AND donor_user_id = ?`
          )
          .get(orgId, auth.userId) as Record<string, unknown> | undefined) || null;
    }

    res.json({
      organization: {
        ...org,
        gallery_urls: JSON.parse(String(org.gallery_urls_json || '[]')),
      },
      campaigns,
      opportunities,
      reviews,
      recentDonations,
      canReview,
      eligibleDonationId,
      myReview,
    });
  });

  app.get('/api/public/campaigns', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();

    const rows = db
      .prepare(
        `SELECT c.*, o.name AS organization_name, o.city AS organization_city, o.state AS organization_state,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised,
          (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful') AS donor_count
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         WHERE c.status = 'Active' AND o.status = 'Approved'
         ORDER BY c.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows.filter((c) => {
      const matchesSearch =
        !search ||
        String(c.title).toLowerCase().includes(search) ||
        String(c.category).toLowerCase().includes(search) ||
        String(c.beneficiary_details || '').toLowerCase().includes(search) ||
        String(c.description).toLowerCase().includes(search) ||
        String(c.organization_name).toLowerCase().includes(search);
      const matchesCat = !category || category === 'All' || String(c.category) === category;
      return matchesSearch && matchesCat;
    });

    const categories = Array.from(new Set(rows.map((r) => String(r.category)))).sort();
    res.json({ campaigns: filtered, categories });
  });

  app.get('/api/public/opportunities', (_req, res) => {
    const opportunities = db
      .prepare(
        `SELECT vo.*, o.name AS organization_name, o.city AS organization_city, o.state AS organization_state
         FROM volunteer_opportunities vo
         JOIN organizations o ON o.id = vo.organization_id
         WHERE o.status = 'Approved'
         ORDER BY vo.event_date ASC`
      )
      .all();
    res.json({ opportunities });
  });

  app.get('/api/public/opportunities/:id', (req, res) => {
    const oppId = Number(req.params.id);
    if (!Number.isInteger(oppId) || oppId <= 0) {
      return res.status(400).json({ error: 'Invalid opportunity ID.' });
    }
    const opportunity = db
      .prepare(
        `SELECT vo.*, o.name AS organization_name, o.city AS organization_city, o.state AS organization_state,
          o.category AS organization_category, o.description AS organization_description
         FROM volunteer_opportunities vo
         JOIN organizations o ON o.id = vo.organization_id
         WHERE vo.id = ? AND o.status = 'Approved'`
      )
      .get(oppId) as Record<string, unknown> | undefined;
    if (!opportunity) {
      return res.status(404).json({ error: 'Volunteer opportunity not found.' });
    }

    const auth = getAuthFromRequest(req);
    let myApplicationStatus: string | null = null;
    if (auth && auth.role === 'volunteer') {
      const appRow = db
        .prepare('SELECT status FROM volunteer_applications WHERE opportunity_id = ? AND volunteer_user_id = ?')
        .get(oppId, auth.userId) as { status?: string } | undefined;
      myApplicationStatus = appRow?.status || null;
    }

    res.json({ opportunity: { ...opportunity, my_application_status: myApplicationStatus } });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION ENDPOINTS
  // ---------------------------------------------------------------------------

  app.post('/api/auth/register/volunteer', async (req, res) => {
    const { fullName, email, phone, password, confirmPassword, location, skills, availability, avatarDataUrl } =
      req.body || {};

    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    const cleanLoc = String(location || '').trim();
    const cleanSkills = String(skills || '').trim();
    const cleanAvail = String(availability || '').trim();

    if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!EMAIL_REGEX.test(cleanEmail)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (cleanPhone.length < 8) return res.status(400).json({ error: 'Please enter a valid phone number.' });
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (!cleanLoc) return res.status(400).json({ error: 'Please enter your city or location.' });
    if (!cleanSkills) return res.status(400).json({ error: 'Please enter your skills or interests.' });
    if (!cleanAvail) return res.status(400).json({ error: 'Please select or enter your availability.' });

    const existing = db.prepare('SELECT id, email_verified, role FROM users WHERE email = ?').get(cleanEmail) as
      | { id: number; email_verified: number; role: string }
      | undefined;
    if (existing && existing.email_verified === 1) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    let avatarUrl = '';
    if (typeof avatarDataUrl === 'string' && avatarDataUrl.startsWith('data:')) {
      try {
        avatarUrl = saveBase64Upload(avatarDataUrl, 'volunteer-avatar', ['image/jpeg', 'image/png', 'image/webp']).fileUrl;
      } catch (err) {
        return res.status(400).json({ error: (err as Error).message });
      }
    }

    const hash = hashPassword(password);
    if (existing && existing.email_verified === 0 && existing.role === 'volunteer') {
      db.prepare(
        `UPDATE users SET full_name = ?, phone = ?, password_hash = ?, location = ?, skills = ?, availability = ?, avatar_url = ? WHERE id = ?`
      ).run(cleanName, cleanPhone, hash, cleanLoc, cleanSkills, cleanAvail, avatarUrl, existing.id);
    } else if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    } else {
      db.prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, location, skills, availability, avatar_url, email_verified)
         VALUES (?, ?, ?, ?, 'volunteer', ?, ?, ?, ?, 0)`
      ).run(cleanName, cleanEmail, cleanPhone, hash, cleanLoc, cleanSkills, cleanAvail, avatarUrl);
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 1000 * 60 * 15;
    db.prepare(`UPDATE verification_codes SET used = 1 WHERE email = ? AND purpose = 'email_verify'`).run(cleanEmail);
    db.prepare(
      `INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, 'email_verify', ?)`
    ).run(cleanEmail, otp, expiresAt);

    const mailResult = await sendPlatformEmail(db, {
      to: cleanEmail,
      recipientName: cleanName,
      templateType: 'otp_verify',
      subject: 'Verify your GiveHope Volunteer Account',
      html: `<p>Hello ${cleanName},</p><p>Your verification code for GiveHope – Helping Hands is <strong>${otp}</strong>. This code expires in 15 minutes.</p>`,
      text: `Hello ${cleanName}, your GiveHope verification code is ${otp}. Valid for 15 minutes.`,
    });

    res.status(201).json({
      verificationRequired: true,
      email: cleanEmail,
      message: 'Verification OTP sent to your email address.',
      demoOtpPreview: mailResult.status !== 'Sent' ? otp : undefined,
    });
  });

  app.post('/api/auth/register/donor', async (req, res) => {
    const { fullName, email, phone, password, confirmPassword, location } = req.body || {};

    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').trim();
    const cleanLoc = String(location || '').trim();

    if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!EMAIL_REGEX.test(cleanEmail)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (cleanPhone.length < 8) return res.status(400).json({ error: 'Please enter a valid phone number.' });
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (!cleanLoc) return res.status(400).json({ error: 'Please enter your location.' });

    const existing = db.prepare('SELECT id, email_verified, role FROM users WHERE email = ?').get(cleanEmail) as
      | { id: number; email_verified: number; role: string }
      | undefined;

    if (existing && existing.email_verified === 1) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = hashPassword(password);
    if (existing && existing.email_verified === 0 && existing.role === 'donor') {
      db.prepare(
        `UPDATE users SET full_name = ?, phone = ?, password_hash = ?, location = ? WHERE id = ?`
      ).run(cleanName, cleanPhone, hash, cleanLoc, existing.id);
    } else {
      db.prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, location, email_verified)
         VALUES (?, ?, ?, ?, 'donor', ?, 0)`
      ).run(cleanName, cleanEmail, cleanPhone, hash, cleanLoc);
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 1000 * 60 * 15;
    db.prepare(`UPDATE verification_codes SET used = 1 WHERE email = ? AND purpose = 'email_verify'`).run(cleanEmail);
    db.prepare(
      `INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, 'email_verify', ?)`
    ).run(cleanEmail, otp, expiresAt);

    const mailResult = await sendPlatformEmail(db, {
      to: cleanEmail,
      recipientName: cleanName,
      templateType: 'otp_verify',
      subject: 'Verify your GiveHope Donor Account',
      html: `<p>Hello ${cleanName},</p><p>Your verification code for GiveHope – Helping Hands is <strong>${otp}</strong>. This code expires in 15 minutes.</p>`,
      text: `Hello ${cleanName}, your GiveHope verification code is ${otp}. Valid for 15 minutes.`,
    });

    res.status(201).json({
      verificationRequired: true,
      email: cleanEmail,
      message: 'Verification OTP sent to your email address.',
      demoOtpPreview: mailResult.status !== 'Sent' ? otp : undefined,
    });
  });

  app.post('/api/auth/verify-email-otp', (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const cleanOtp = String(req.body?.otp || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || cleanOtp.length !== 6) {
      return res.status(400).json({ error: 'Please provide a valid email and 6-digit verification code.' });
    }

    const codeRow = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE email = ? AND code = ? AND purpose = 'email_verify' AND used = 0
         ORDER BY id DESC LIMIT 1`
      )
      .get(cleanEmail, cleanOtp) as { id: number; expires_at: number } | undefined;

    if (!codeRow || codeRow.expires_at < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }

    db.prepare('UPDATE verification_codes SET used = 1 WHERE id = ?').run(codeRow.id);
    db.prepare('UPDATE users SET email_verified = 1 WHERE email = ?').run(cleanEmail);

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail)!;
    const token = signSessionToken({
      userId: Number(user.id),
      role: String(user.role) as SessionPayload['role'],
      email: cleanEmail,
    });

    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/resend-otp', async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as Record<string, unknown> | undefined;
    if (!user) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    const otp = String(crypto.randomInt(100000, 999999));
    db.prepare(`UPDATE verification_codes SET used = 1 WHERE email = ? AND purpose = 'email_verify'`).run(cleanEmail);
    db.prepare(
      `INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, 'email_verify', ?)`
    ).run(cleanEmail, otp, Date.now() + 1000 * 60 * 15);

    const mailResult = await sendPlatformEmail(db, {
      to: cleanEmail,
      recipientName: String(user.full_name),
      templateType: 'otp_verify',
      subject: 'Your new GiveHope verification code',
      html: `<p>Your GiveHope verification code is <strong>${otp}</strong>.</p>`,
      text: `Your GiveHope verification code is ${otp}.`,
    });

    res.json({
      message: 'A new verification code has been sent.',
      demoOtpPreview: mailResult.status !== 'Sent' ? otp : undefined,
    });
  });

  app.post('/api/auth/register/organizer', async (req, res) => {
    const body = req.body || {};
    const {
      organizerName,
      email,
      phone,
      password,
      confirmPassword,
      orgName,
      orgType,
      registrationNumber,
      address,
      city,
      state,
      pinCode,
      orgPhone,
      orgEmail,
      website,
      description,
      category,
      bankAccountHolder,
      bankAccountNumber,
      bankIfsc,
      bankName,
      documents,
      logoDataUrl,
      coverDataUrl,
      galleryDataUrls,
    } = body;

    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOrgEmail = String(orgEmail || '').trim().toLowerCase();

    if (!String(organizerName || '').trim()) return res.status(400).json({ error: 'Organizer full name is required.' });
    if (!EMAIL_REGEX.test(cleanEmail)) return res.status(400).json({ error: 'Valid organizer email is required.' });
    if (String(phone || '').trim().length < 8) return res.status(400).json({ error: 'Valid phone number is required.' });
    if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
    if (!String(orgName || '').trim()) return res.status(400).json({ error: 'Organization name is required.' });
    if (!String(orgType || '').trim()) return res.status(400).json({ error: 'Organization type is required.' });
    if (!String(registrationNumber || '').trim()) return res.status(400).json({ error: 'Registration number is required.' });
    if (!String(address || '').trim() || !String(city || '').trim() || !String(state || '').trim() || !String(pinCode || '').trim()) {
      return res.status(400).json({ error: 'Complete organization address, city, state, and PIN code are required.' });
    }
    if (!EMAIL_REGEX.test(cleanOrgEmail)) return res.status(400).json({ error: 'Valid organization email is required.' });
    if (!String(description || '').trim() || String(description).trim().length < 20) {
      return res.status(400).json({ error: 'Please provide an organization description (minimum 20 characters).' });
    }
    if (!String(category || '').trim()) return res.status(400).json({ error: 'Main cause category is required.' });
    if (!String(bankAccountHolder || '').trim() || !String(bankAccountNumber || '').trim() || !String(bankIfsc || '').trim() || !String(bankName || '').trim()) {
      return res.status(400).json({ error: 'Complete bank account verification details are required.' });
    }

    const existing = db.prepare('SELECT id, email_verified, role FROM users WHERE email = ?').get(cleanEmail) as
      | { id: number; email_verified: number; role: string }
      | undefined;
    if (existing && (existing.email_verified === 1 || existing.role !== 'organizer')) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const docInputs = Array.isArray(documents) ? documents : [];
    const requiredDocTypes = ['registration_certificate', 'identity_proof', 'bank_verification'];
    for (const reqType of requiredDocTypes) {
      const found = docInputs.find((d: { docType?: string; dataUrl?: string }) => d.docType === reqType && d.dataUrl);
      if (!found) {
        return res.status(400).json({ error: `Please upload the required verification document (${reqType.replace(/_/g, ' ')}).` });
      }
    }

    try {
      const savedLogo =
        typeof logoDataUrl === 'string' && logoDataUrl.startsWith('data:')
          ? saveBase64Upload(logoDataUrl, 'org-logo', ['image/jpeg', 'image/png', 'image/webp']).fileUrl
          : '/src/assets/images/hero_helping_hands_1796002634481.jpg';
      const savedCover =
        typeof coverDataUrl === 'string' && coverDataUrl.startsWith('data:')
          ? saveBase64Upload(coverDataUrl, 'org-cover', ['image/jpeg', 'image/png', 'image/webp']).fileUrl
          : '/src/assets/images/hero_helping_hands_1796002634481.jpg';

      const savedGallery: string[] = [];
      if (Array.isArray(galleryDataUrls)) {
        for (const item of galleryDataUrls.slice(0, 4)) {
          if (typeof item === 'string' && item.startsWith('data:')) {
            savedGallery.push(saveBase64Upload(item, 'org-gallery', ['image/jpeg', 'image/png', 'image/webp']).fileUrl);
          }
        }
      }

      const savedDocs: Array<{ docType: string; fileName: string; fileUrl: string; mimeType: string }> = [];
      for (const d of docInputs) {
        if (d?.dataUrl && d?.docType) {
          const uploaded = saveBase64Upload(String(d.dataUrl), String(d.fileName || d.docType));
          savedDocs.push({
            docType: String(d.docType),
            fileName: String(d.fileName || uploaded.fileName),
            fileUrl: uploaded.fileUrl,
            mimeType: uploaded.mimeType,
          });
        }
      }

      const acctDigits = String(bankAccountNumber).replace(/\s+/g, '');
      const maskedAccount = `XXXX XXXX ${acctDigits.slice(-4).padStart(4, 'X')}`;

      if (existing && existing.email_verified === 0 && existing.role === 'organizer') {
        const prevOrgs = db.prepare('SELECT id FROM organizations WHERE organizer_user_id = ?').all(existing.id) as Array<{ id: number }>;
        for (const po of prevOrgs) {
          db.prepare('DELETE FROM organization_documents WHERE organization_id = ?').run(po.id);
        }
        db.prepare('DELETE FROM organizations WHERE organizer_user_id = ?').run(existing.id);
        db.prepare('DELETE FROM users WHERE id = ?').run(existing.id);
      }

      const userResult = db
        .prepare(
          `INSERT INTO users (full_name, email, phone, password_hash, role, location, email_verified)
           VALUES (?, ?, ?, ?, 'organizer', ?, 0)`
        )
        .run(
          String(organizerName).trim(),
          cleanEmail,
          String(phone).trim(),
          hashPassword(password),
          `${String(city).trim()}, ${String(state).trim()}`
        );

      const organizerUserId = Number(userResult.lastInsertRowid);

      const orgResult = db
        .prepare(
          `INSERT INTO organizations (
            organizer_user_id, name, org_type, registration_number, address, city, state, pin_code,
            contact_phone, contact_email, website, description, category,
            bank_account_holder, bank_account_masked, bank_ifsc, bank_name,
            logo_url, cover_url, gallery_urls_json, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
        )
        .run(
          organizerUserId,
          String(orgName).trim(),
          String(orgType).trim(),
          String(registrationNumber).trim(),
          String(address).trim(),
          String(city).trim(),
          String(state).trim(),
          String(pinCode).trim(),
          String(orgPhone || phone).trim(),
          cleanOrgEmail,
          String(website || '').trim(),
          String(description).trim(),
          String(category).trim(),
          String(bankAccountHolder).trim(),
          maskedAccount,
          String(bankIfsc).trim().toUpperCase(),
          String(bankName).trim(),
          savedLogo,
          savedCover,
          JSON.stringify(savedGallery)
        );

      const orgId = Number(orgResult.lastInsertRowid);
      const insertDoc = db.prepare(
        `INSERT INTO organization_documents (organization_id, doc_type, file_name, file_url, mime_type) VALUES (?, ?, ?, ?, ?)`
      );
      for (const sd of savedDocs) {
        insertDoc.run(orgId, sd.docType, sd.fileName, sd.fileUrl, sd.mimeType);
      }

      const otp = String(crypto.randomInt(100000, 999999));
      const expiresAt = Date.now() + 1000 * 60 * 15;
      db.prepare(`UPDATE verification_codes SET used = 1 WHERE email = ? AND purpose = 'email_verify'`).run(cleanEmail);
      db.prepare(
        `INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, 'email_verify', ?)`
      ).run(cleanEmail, otp, expiresAt);

      const mailResult = await sendPlatformEmail(db, {
        to: cleanEmail,
        recipientName: String(organizerName).trim(),
        templateType: 'otp_verify',
        subject: 'Verify your GiveHope Organizer Account',
        html: `<p>Hello ${String(organizerName).trim()},</p><p>Your verification code for GiveHope – Helping Hands Organizer Onboarding is <strong>${otp}</strong>. This code expires in 15 minutes.</p>`,
        text: `Hello ${String(organizerName).trim()}, your GiveHope verification code is ${otp}. Valid for 15 minutes.`,
      });

      res.status(201).json({
        success: true,
        verificationRequired: true,
        email: cleanEmail,
        message: 'Organization details submitted! Please verify your email OTP to activate your organizer sign-in.',
        organizationId: orgId,
        demoOtpPreview: mailResult.status !== 'Sent' ? otp : undefined,
      });
    } catch (err) {
      return res.status(400).json({ error: (err as Error).message });
    }
  });

  // Admin first-run setup claim (only active if ADMIN_PASSCODE env var is empty & no admin hash exists yet)
  app.post('/api/auth/admin/claim', (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const existingClaim = db
      .prepare("SELECT value FROM platform_settings WHERE key = 'admin_passcode_hash'")
      .get() as { value?: string } | undefined;

    if (envPass || existingClaim?.value) {
      return res.status(403).json({ error: 'Admin account has already been configured.' });
    }

    const cleanName = String(req.body?.fullName || 'Platform Administrator').trim();
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid administrator email.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    }

    const hash = hashPassword(password);
    db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('admin_passcode_hash', ?)").run(hash);
    db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('admin_email', ?)").run(cleanEmail);

    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id?: number } | undefined;
    let adminUserId: number;
    if (existingUser?.id) {
      db.prepare("UPDATE users SET password_hash = ?, role = 'admin', email_verified = 1, full_name = ? WHERE id = ?").run(
        hash,
        cleanName,
        existingUser.id
      );
      adminUserId = Number(existingUser.id);
    } else {
      adminUserId = Number(
        db
          .prepare(
            `INSERT INTO users (full_name, email, phone, password_hash, role, location, email_verified)
             VALUES (?, ?, '', ?, 'admin', 'Headquarters', 1)`
          )
          .run(cleanName, cleanEmail, hash).lastInsertRowid
      );
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(adminUserId)!;
    const token = signSessionToken({ userId: adminUserId, role: 'admin', email: cleanEmail });
    res.status(201).json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const expectedRole = String(req.body?.role || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail) || !password) {
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }

    // Special handling for Admin login when process.env.ADMIN_PASSCODE is configured
    if (expectedRole === 'admin') {
      const envPass = (process.env.ADMIN_PASSCODE || '').trim();
      const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

      if (envPass) {
        if (envAdminEmail && cleanEmail !== envAdminEmail) {
          return res.status(401).json({ error: 'Invalid administrator credentials.' });
        }
        const a = Buffer.from(password);
        const b = Buffer.from(envPass);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return res.status(401).json({ error: 'Invalid administrator credentials.' });
        }
        let adminRow = db.prepare("SELECT * FROM users WHERE email = ? AND role = 'admin'").get(cleanEmail) as
          | Record<string, unknown>
          | undefined;
        if (!adminRow) {
          const id = Number(
            db
              .prepare(
                `INSERT INTO users (full_name, email, phone, password_hash, role, location, email_verified)
                 VALUES ('Platform Administrator', ?, '', ?, 'admin', 'Headquarters', 1)`
              )
              .run(cleanEmail, hashPassword(envPass)).lastInsertRowid
          );
          adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id)!;
        }
        const token = signSessionToken({ userId: Number(adminRow.id), role: 'admin', email: cleanEmail });
        return res.json({ token, user: sanitizeUser(adminRow) });
      }
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as
      | Record<string, unknown>
      | undefined;

    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email address or password.' });
    }

    if (expectedRole && String(user.role) !== expectedRole) {
      return res.status(403).json({
        error: `This account is registered as a ${String(user.role)}. Please sign in from the ${String(user.role)} portal.`,
      });
    }

    if (String(user.role) !== 'admin' && Number(user.email_verified) === 0) {
      return res.status(403).json({
        error: 'Please verify your email address before signing in.',
        verificationRequired: true,
        email: cleanEmail,
      });
    }

    const token = signSessionToken({
      userId: Number(user.id),
      role: String(user.role) as SessionPayload['role'],
      email: cleanEmail,
    });

    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/google', async (req, res) => {
    const { credential, role } = req.body || {};
    const targetRole = String(role || '');
    if (!['volunteer', 'donor', 'organizer'].includes(targetRole)) {
      return res.status(400).json({ error: 'Google sign-in is available for Volunteer, Donor, and Organizer portals.' });
    }
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId || !credential) {
      return res.status(400).json({
        error: 'Google OAuth Client ID is not configured in environment variables. Please sign in with email and password or configure GOOGLE_CLIENT_ID.',
      });
    }

    try {
      const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(credential))}`);
      if (!verifyRes.ok) {
        return res.status(401).json({ error: 'Invalid Google credential.' });
      }
      const tokenInfo = (await verifyRes.json()) as { aud?: string; email?: string; name?: string; sub?: string };
      if (tokenInfo.aud !== clientId || !tokenInfo.email) {
        return res.status(401).json({ error: 'Google token audience mismatch.' });
      }

      const cleanEmail = tokenInfo.email.toLowerCase();
      let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as Record<string, unknown> | undefined;
      if (!user) {
        if (targetRole === 'organizer') {
          return res.status(404).json({
            error: 'No registered organization found for this Google email. Please complete the Organization Registration form first.',
          });
        }
        const id = Number(
          db
            .prepare(
              `INSERT INTO users (full_name, email, phone, password_hash, role, location, email_verified, google_id)
               VALUES (?, ?, '', ?, ?, '', 1, ?)`
            )
            .run(tokenInfo.name || cleanEmail.split('@')[0], cleanEmail, hashPassword(crypto.randomBytes(16).toString('hex')), targetRole, tokenInfo.sub || '')
            .lastInsertRowid
        );
        user = db.prepare('SELECT * FROM users WHERE id = ?').get(id)!;
      } else if (String(user.role) !== targetRole) {
        return res.status(403).json({
          error: `This Google account is already registered as a ${String(user.role)}.`,
        });
      }

      const token = signSessionToken({
        userId: Number(user.id),
        role: String(user.role) as SessionPayload['role'],
        email: cleanEmail,
      });
      res.json({ token, user: sanitizeUser(user) });
    } catch {
      res.status(500).json({ error: 'Failed to verify Google sign-in.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as Record<string, unknown> | undefined;
    if (!user) {
      return res.json({ message: 'If an account matches that email, a password reset code has been sent.' });
    }

    const code = String(crypto.randomInt(100000, 999999));
    db.prepare(`UPDATE verification_codes SET used = 1 WHERE email = ? AND purpose = 'password_reset'`).run(cleanEmail);
    db.prepare(
      `INSERT INTO verification_codes (email, code, purpose, expires_at) VALUES (?, ?, 'password_reset', ?)`
    ).run(cleanEmail, code, Date.now() + 1000 * 60 * 15);

    const mailResult = await sendPlatformEmail(db, {
      to: cleanEmail,
      recipientName: String(user.full_name),
      templateType: 'password_reset',
      subject: 'GiveHope Password Reset Code',
      html: `<p>Your password reset code is <strong>${code}</strong>. Valid for 15 minutes.</p>`,
      text: `Your GiveHope password reset code is ${code}. Valid for 15 minutes.`,
    });

    res.json({
      message: 'If an account matches that email, a password reset code has been sent.',
      demoOtpPreview: mailResult.status !== 'Sent' ? code : undefined,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!EMAIL_REGEX.test(cleanEmail) || code.length !== 6) {
      return res.status(400).json({ error: 'Please enter your email and 6-digit reset code.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    const codeRow = db
      .prepare(
        `SELECT * FROM verification_codes
         WHERE email = ? AND code = ? AND purpose = 'password_reset' AND used = 0
         ORDER BY id DESC LIMIT 1`
      )
      .get(cleanEmail, code) as { id: number; expires_at: number } | undefined;

    if (!codeRow || codeRow.expires_at < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    db.prepare('UPDATE verification_codes SET used = 1 WHERE id = ?').run(codeRow.id);
    db.prepare('UPDATE users SET password_hash = ? WHERE email = ?').run(hashPassword(newPassword), cleanEmail);
    res.json({ message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.auth!.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const { fullName, phone, location, skills, availability } = req.body || {};
    const cleanName = String(fullName || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Full name cannot be empty.' });
    }
    db.prepare(
      `UPDATE users SET full_name = ?, phone = ?, location = ?, skills = ?, availability = ? WHERE id = ?`
    ).run(
      cleanName,
      String(phone || '').trim(),
      String(location || '').trim(),
      String(skills || '').trim(),
      String(availability || '').trim(),
      req.auth!.userId
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.auth!.userId)!;
    res.json({ user: sanitizeUser(updated) });
  });

  // ---------------------------------------------------------------------------
  // DONATION & RAZORPAY TEST MODE ENDPOINTS
  // ---------------------------------------------------------------------------

  app.post('/api/donations/create-order', async (req: AuthedRequest, res) => {
    const auth = getAuthFromRequest(req);
    const {
      organizationId,
      campaignId,
      amount,
      donorName,
      donorEmail,
      donorPhone,
      message,
      isAnonymous,
      paymentMethod,
    } = req.body || {};

    const orgId = Number(organizationId);
    const cleanAmount = Math.round(Number(amount));
    const cleanName = String(donorName || '').trim();
    const cleanEmail = String(donorEmail || '').trim().toLowerCase();
    const cleanPhone = String(donorPhone || '').trim();

    if (!Number.isInteger(orgId) || orgId <= 0) {
      return res.status(400).json({ error: 'Please select a valid verified organization.' });
    }
    if (!Number.isFinite(cleanAmount) || cleanAmount < 10 || cleanAmount > 5000000) {
      return res.status(400).json({ error: 'Donation amount must be between ₹10 and ₹50,00,000.' });
    }
    if (cleanName.length < 2) return res.status(400).json({ error: 'Donor name is required.' });
    if (!EMAIL_REGEX.test(cleanEmail)) return res.status(400).json({ error: 'Valid donor email is required for receipt delivery.' });
    if (cleanPhone.length < 8) return res.status(400).json({ error: 'Valid phone number is required.' });

    const org = db
      .prepare("SELECT * FROM organizations WHERE id = ? AND status = 'Approved'")
      .get(orgId) as Record<string, unknown> | undefined;
    if (!org) {
      return res.status(400).json({ error: 'Only admin-approved organizations can receive donations.' });
    }

    let validCampaignId: number | null = null;
    if (campaignId) {
      const camp = db
        .prepare("SELECT * FROM campaigns WHERE id = ? AND organization_id = ? AND status = 'Active'")
        .get(Number(campaignId), orgId) as Record<string, unknown> | undefined;
      if (!camp) {
        return res.status(400).json({ error: 'Selected campaign is not active.' });
      }
      validCampaignId = Number(camp.id);
    }

    const donationInsert = db
      .prepare(
        `INSERT INTO donations (
          donor_user_id, organization_id, campaign_id, amount, donor_name, donor_email, donor_phone,
          message, is_anonymous, payment_method, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
      )
      .run(
        auth?.userId || null,
        orgId,
        validCampaignId,
        cleanAmount,
        cleanName,
        cleanEmail,
        cleanPhone,
        String(message || '').trim().slice(0, 500),
        isAnonymous ? 1 : 0,
        String(paymentMethod || 'UPI').trim()
      );

    const donationId = Number(donationInsert.lastInsertRowid);
    const amountPaise = cleanAmount * 100;

    let orderId = `order_rzp_test_${crypto.randomBytes(6).toString('hex')}`;
    let mode: 'razorpay_live_test' | 'razorpay_demo_sandbox' = 'razorpay_demo_sandbox';
    const rzpKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const rzpSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

    if (rzpKeyId && rzpSecret) {
      try {
        const authBasic = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `gh_don_${donationId}`,
            notes: {
              organization: String(org.name),
              donation_id: String(donationId),
            },
          }),
        });
        if (rzpRes.ok) {
          const rzpOrder = (await rzpRes.json()) as { id: string };
          orderId = rzpOrder.id;
          mode = 'razorpay_live_test';
        }
      } catch (err) {
        console.error('Razorpay order creation fallback to sandbox:', err);
      }
    }

    db.prepare(
      `INSERT INTO payment_transactions (donation_id, gateway, gateway_order_id, amount, currency, status, raw_payload)
       VALUES (?, 'razorpay_test', ?, ?, 'INR', 'Pending', ?)`
    ).run(donationId, orderId, cleanAmount, JSON.stringify({ mode, amountPaise }));

    const sandboxToken = signSandboxOrderToken(orderId, cleanAmount);

    res.status(201).json({
      donationId,
      orderId,
      amount: cleanAmount,
      amountPaise,
      currency: 'INR',
      mode,
      razorpayKeyId: mode === 'razorpay_live_test' ? rzpKeyId : '',
      sandboxToken: mode === 'razorpay_demo_sandbox' ? sandboxToken : '',
      organization: {
        id: org.id,
        name: org.name,
        registration_number: org.registration_number,
        bank_account_masked: org.bank_account_masked,
        bank_name: org.bank_name,
      },
    });
  });

  app.post('/api/donations/verify-payment', async (req, res) => {
    const {
      donationId,
      orderId,
      paymentId,
      signature,
      sandboxToken,
      outcome, // 'success' | 'failed'
    } = req.body || {};

    const dId = Number(donationId);
    const tx = db
      .prepare(
        `SELECT pt.*, d.organization_id, d.campaign_id, d.donor_name, d.donor_email, d.donor_phone,
          d.is_anonymous, d.payment_method, d.amount AS donation_amount, d.created_at AS donation_date
         FROM payment_transactions pt
         JOIN donations d ON d.id = pt.donation_id
         WHERE pt.donation_id = ? AND pt.gateway_order_id = ?`
      )
      .get(dId, String(orderId || '')) as Record<string, unknown> | undefined;

    if (!tx) {
      return res.status(404).json({ error: 'Payment transaction order not found.' });
    }

    if (String(tx.status) === 'Successful') {
      const existingDon = db.prepare('SELECT * FROM donations WHERE id = ?').get(dId)!;
      return res.json({
        status: 'Successful',
        donation: existingDon,
        receiptAccessToken: signReceiptAccessToken(dId),
      });
    }

    if (outcome === 'failed') {
      db.prepare("UPDATE donations SET payment_status = 'Failed' WHERE id = ?").run(dId);
      db.prepare(
        `UPDATE payment_transactions SET status = 'Failed', raw_payload = ? WHERE id = ?`
      ).run(JSON.stringify({ outcome: 'cancelled_or_failed_at_gateway' }), tx.id);
      return res.status(400).json({
        status: 'Failed',
        error: 'Payment was cancelled or declined at the gateway. No amount was charged.',
      });
    }

    const rzpSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const txPayload = JSON.parse(String(tx.raw_payload || '{}')) as { mode?: string };
    let verified = false;
    let finalPaymentId = String(paymentId || '');
    let finalSignature = String(signature || '');

    if (txPayload.mode === 'razorpay_live_test' && rzpSecret) {
      verified = verifyRazorpaySignature(String(orderId), finalPaymentId, finalSignature, rzpSecret);
    } else {
      verified = verifySandboxOrderToken(String(orderId), Number(tx.donation_amount), String(sandboxToken || ''));
      if (verified && !finalPaymentId) {
        finalPaymentId = `pay_rzp_test_${crypto.randomBytes(6).toString('hex')}`;
        finalSignature = `sig_verified_${crypto.randomBytes(8).toString('hex')}`;
      }
    }

    if (!verified) {
      db.prepare("UPDATE donations SET payment_status = 'Failed' WHERE id = ?").run(dId);
      db.prepare("UPDATE payment_transactions SET status = 'Failed' WHERE id = ?").run(tx.id);
      return res.status(400).json({ status: 'Failed', error: 'Payment signature verification failed.' });
    }

    const receiptNumber = `GH-${new Date().getFullYear()}-${String(1000 + dId)}`;

    db.prepare("UPDATE donations SET payment_status = 'Successful', receipt_number = ? WHERE id = ?").run(
      receiptNumber,
      dId
    );
    db.prepare(
      `UPDATE payment_transactions
       SET status = 'Successful', gateway_payment_id = ?, gateway_signature = ?, raw_payload = ?
       WHERE id = ?`
    ).run(finalPaymentId, finalSignature, JSON.stringify({ verified: true, mode: txPayload.mode }), tx.id);

    const org = db.prepare('SELECT * FROM organizations WHERE id = ?').get(tx.organization_id) as Record<string, unknown>;
    const camp = tx.campaign_id
      ? (db.prepare('SELECT title FROM campaigns WHERE id = ?').get(tx.campaign_id) as { title?: string } | undefined)
      : undefined;

    const pdfBuffer = generateDonationReceiptPdfBuffer({
      receiptNumber,
      donationDate: String(tx.donation_date),
      donorName: String(tx.donor_name),
      donorEmail: String(tx.donor_email),
      donorPhone: String(tx.donor_phone || ''),
      isAnonymous: Boolean(tx.is_anonymous),
      organizationName: String(org.name),
      registrationNumber: String(org.registration_number),
      bankAccountMasked: String(org.bank_account_masked),
      campaignTitle: camp?.title ? String(camp.title) : null,
      amountInr: Number(tx.donation_amount),
      paymentMethod: String(tx.payment_method),
      transactionRef: finalPaymentId,
      paymentStatus: 'Successful',
    });

    const emailDispatch = await sendPlatformEmail(db, {
      to: String(tx.donor_email),
      recipientName: String(tx.donor_name),
      templateType: 'donation_receipt',
      subject: `Thank you! Your GiveHope Donation Receipt (${receiptNumber})`,
      html: `<p>Dear ${String(tx.donor_name)},</p>
        <p>Thank you for your generous donation of <strong>₹${Number(tx.donation_amount).toLocaleString('en-IN')}</strong> to <strong>${String(org.name)}</strong>${camp?.title ? ` (${camp.title})` : ''}.</p>
        <p>Receipt Number: <strong>${receiptNumber}</strong><br/>Transaction ID: <strong>${finalPaymentId}</strong></p>
        <p>Your official PDF donation receipt is attached to this email.</p>`,
      text: `Dear ${String(tx.donor_name)}, thank you for donating INR ${Number(tx.donation_amount).toLocaleString('en-IN')} to ${String(org.name)}. Receipt: ${receiptNumber}, Transaction ID: ${finalPaymentId}. PDF receipt attached.`,
      attachment: {
        filename: `${receiptNumber}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    });

    const updatedDonation = db
      .prepare(
        `SELECT d.*, o.name AS organization_name, o.registration_number, o.bank_account_masked,
          c.title AS campaign_title, pt.gateway_payment_id AS transaction_ref
         FROM donations d
         JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN campaigns c ON c.id = d.campaign_id
         LEFT JOIN payment_transactions pt ON pt.donation_id = d.id
         WHERE d.id = ?`
      )
      .get(dId);

    res.json({
      status: 'Successful',
      donation: updatedDonation,
      receiptAccessToken: signReceiptAccessToken(dId),
      emailDispatch,
    });
  });

  app.get('/api/donations/:id/receipt.pdf', (req, res) => {
    const donationId = Number(req.params.id);
    if (!Number.isInteger(donationId) || donationId <= 0) {
      return res.status(400).json({ error: 'Invalid donation ID.' });
    }

    const row = db
      .prepare(
        `SELECT d.*, o.name AS organization_name, o.registration_number, o.bank_account_masked,
          o.organizer_user_id, c.title AS campaign_title, pt.gateway_payment_id AS transaction_ref
         FROM donations d
         JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN campaigns c ON c.id = d.campaign_id
         LEFT JOIN payment_transactions pt ON pt.donation_id = d.id
         WHERE d.id = ? AND d.payment_status = 'Successful'`
      )
      .get(donationId) as Record<string, unknown> | undefined;

    if (!row) {
      return res.status(404).json({ error: 'Receipt not found for this donation.' });
    }

    const auth = getAuthFromRequest(req);
    const receiptToken = typeof req.query.rt === 'string' ? req.query.rt : '';
    const allowedByToken = receiptToken ? verifyReceiptAccessToken(receiptToken, donationId) : false;
    const allowedByUser =
      auth &&
      (auth.role === 'admin' ||
        auth.userId === Number(row.donor_user_id) ||
        auth.userId === Number(row.organizer_user_id));

    if (!allowedByToken && !allowedByUser) {
      return res.status(403).json({ error: 'Unauthorized to download this receipt.' });
    }

    const pdf = generateDonationReceiptPdfBuffer({
      receiptNumber: String(row.receipt_number || `GH-${donationId}`),
      donationDate: String(row.created_at),
      donorName: String(row.donor_name),
      donorEmail: String(row.donor_email),
      donorPhone: String(row.donor_phone || ''),
      isAnonymous: Boolean(row.is_anonymous),
      organizationName: String(row.organization_name),
      registrationNumber: String(row.registration_number),
      bankAccountMasked: String(row.bank_account_masked),
      campaignTitle: row.campaign_title ? String(row.campaign_title) : null,
      amountInr: Number(row.amount),
      paymentMethod: String(row.payment_method),
      transactionRef: String(row.transaction_ref || row.receipt_number),
      paymentStatus: String(row.payment_status),
    });

    const filename = `${String(row.receipt_number || `GiveHope-Receipt-${donationId}`)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdf);
  });

  // ---------------------------------------------------------------------------
  // DONOR DASHBOARD & REVIEWS
  // ---------------------------------------------------------------------------

  app.get('/api/donor/dashboard', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)!;

    const donations = db
      .prepare(
        `SELECT d.*, o.name AS organization_name, o.city AS organization_city, o.category AS organization_category,
          c.title AS campaign_title, pt.gateway_payment_id AS transaction_ref
         FROM donations d
         JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN campaigns c ON c.id = d.campaign_id
         LEFT JOIN payment_transactions pt ON pt.donation_id = d.id
         WHERE d.donor_user_id = ?
         ORDER BY d.created_at DESC`
      )
      .all(userId) as Array<Record<string, unknown>>;

    const successfulDonations = donations.filter((d) => d.payment_status === 'Successful');
    const totalDonated = successfulDonations.reduce((acc, d) => acc + Number(d.amount), 0);
    const orgsSupported = new Set(successfulDonations.map((d) => Number(d.organization_id))).size;

    const savedOrganizations = db
      .prepare(
        `SELECT o.id, o.name, o.city, o.state, o.category, o.logo_url, o.description
         FROM saved_organizations so
         JOIN organizations o ON o.id = so.organization_id
         WHERE so.user_id = ? AND o.status = 'Approved'
         ORDER BY so.created_at DESC`
      )
      .all(userId);

    const activeCampaigns = db
      .prepare(
        `SELECT c.*, o.name AS organization_name,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         WHERE c.status = 'Active' AND o.status = 'Approved'
         ORDER BY c.created_at DESC
         LIMIT 6`
      )
      .all();

    const myReviews = db
      .prepare(
        `SELECT r.*, o.name AS organization_name
         FROM reviews r
         JOIN organizations o ON o.id = r.organization_id
         WHERE r.donor_user_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(userId);

    res.json({
      profile: sanitizeUser(user),
      stats: {
        totalDonated,
        organizationsSupported: orgsSupported,
        successfulCount: successfulDonations.length,
      },
      donations,
      savedOrganizations,
      activeCampaigns,
      myReviews,
    });
  });

  app.post('/api/donor/saved-organizations/:orgId', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
    const orgId = Number(req.params.orgId);
    const existing = db
      .prepare('SELECT id FROM saved_organizations WHERE user_id = ? AND organization_id = ?')
      .get(req.auth!.userId, orgId) as { id?: number } | undefined;

    if (existing?.id) {
      db.prepare('DELETE FROM saved_organizations WHERE id = ?').run(existing.id);
      return res.json({ saved: false });
    }
    const org = db.prepare("SELECT id FROM organizations WHERE id = ? AND status = 'Approved'").get(orgId);
    if (!org) return res.status(404).json({ error: 'Organization not found.' });
    db.prepare('INSERT INTO saved_organizations (user_id, organization_id) VALUES (?, ?)').run(req.auth!.userId, orgId);
    res.json({ saved: true });
  });

  app.post('/api/reviews', requireAuth, requireRole('donor'), (req: AuthedRequest, res) => {
    const { organizationId, rating, title, comment } = req.body || {};
    const orgId = Number(organizationId);
    const numRating = Number(rating);
    const cleanTitle = String(title || '').trim();
    const cleanComment = String(comment || '').trim();

    if (!Number.isInteger(orgId) || orgId <= 0) return res.status(400).json({ error: 'Invalid organization.' });
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    }
    if (cleanTitle.length < 3) return res.status(400).json({ error: 'Please add a short review headline.' });
    if (cleanComment.length < 10) return res.status(400).json({ error: 'Please write at least 10 characters in your review.' });

    // Server-side verification: donor must have a verified successful donation to this organization
    const verifiedDonation = db
      .prepare(
        `SELECT id FROM donations
         WHERE organization_id = ?
           AND (donor_user_id = ? OR LOWER(donor_email) = LOWER(?))
           AND payment_status = 'Successful'
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(orgId, req.auth!.userId, req.auth!.email) as { id?: number } | undefined;

    if (!verifiedDonation?.id) {
      return res.status(403).json({
        error: 'Only verified donors who have completed a donation to this organization can submit a review.',
      });
    }

    const existingReview = db
      .prepare('SELECT id FROM reviews WHERE organization_id = ? AND donor_user_id = ?')
      .get(orgId, req.auth!.userId) as { id?: number } | undefined;

    if (existingReview?.id) {
      db.prepare(
        `UPDATE reviews SET rating = ?, title = ?, comment = ?, status = 'Pending', admin_note = '' WHERE id = ?`
      ).run(numRating, cleanTitle, cleanComment, existingReview.id);
      return res.json({
        message: 'Your updated review has been submitted for admin moderation.',
        reviewId: existingReview.id,
      });
    }

    const result = db
      .prepare(
        `INSERT INTO reviews (organization_id, donor_user_id, donation_id, rating, title, comment, status)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
      )
      .run(orgId, req.auth!.userId, verifiedDonation.id, numRating, cleanTitle, cleanComment);

    res.status(201).json({
      message: 'Thank you! Your review has been submitted and will appear publicly after admin moderation.',
      reviewId: Number(result.lastInsertRowid),
    });
  });

  // ---------------------------------------------------------------------------
  // VOLUNTEER DASHBOARD & APPLICATIONS
  // ---------------------------------------------------------------------------

  app.get('/api/volunteer/dashboard', requireAuth, requireRole('volunteer'), (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)!;

    const opportunities = db
      .prepare(
        `SELECT vo.*, o.name AS organization_name, o.city AS organization_city,
          (SELECT va.status FROM volunteer_applications va WHERE va.opportunity_id = vo.id AND va.volunteer_user_id = ?) AS my_application_status
         FROM volunteer_opportunities vo
         JOIN organizations o ON o.id = vo.organization_id
         WHERE o.status = 'Approved'
         ORDER BY vo.event_date ASC`
      )
      .all(userId);

    const applications = db
      .prepare(
        `SELECT va.*, vo.title AS opportunity_title, vo.description AS opportunity_description,
          vo.location, vo.event_date, vo.event_time, vo.required_skills,
          o.name AS organization_name
         FROM volunteer_applications va
         JOIN volunteer_opportunities vo ON vo.id = va.opportunity_id
         JOIN organizations o ON o.id = vo.organization_id
         WHERE va.volunteer_user_id = ?
         ORDER BY va.created_at DESC`
      )
      .all(userId);

    res.json({
      profile: sanitizeUser(user),
      opportunities,
      applications,
    });
  });

  app.post('/api/volunteer/apply', requireAuth, requireRole('volunteer'), (req: AuthedRequest, res) => {
    const { opportunityId, motivation, availability, fullName, phone, location, skills } = req.body || {};
    const oppId = Number(opportunityId);
    if (!Number.isInteger(oppId) || oppId <= 0) {
      return res.status(400).json({ error: 'Invalid opportunity ID.' });
    }

    const opp = db
      .prepare(
        `SELECT vo.id FROM volunteer_opportunities vo
         JOIN organizations o ON o.id = vo.organization_id
         WHERE vo.id = ? AND o.status = 'Approved'`
      )
      .get(oppId);
    if (!opp) {
      return res.status(404).json({ error: 'Volunteer opportunity not found.' });
    }

    const existing = db
      .prepare('SELECT id FROM volunteer_applications WHERE opportunity_id = ? AND volunteer_user_id = ?')
      .get(oppId, req.auth!.userId);
    if (existing) {
      return res.status(409).json({ error: 'You have already applied for this opportunity.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.auth!.userId) as Record<string, unknown>;
    const cleanPhone = String(phone || user.phone || '').trim();
    const cleanLocation = String(location || user.location || '').trim();
    const cleanSkills = String(skills || user.skills || '').trim();
    const cleanAvail = String(availability || user.availability || 'Flexible').trim();
    const cleanName = String(fullName || user.full_name || '').trim();

    db.prepare(
      `UPDATE users
       SET full_name = ?, phone = ?, location = ?, skills = ?, availability = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(cleanName, cleanPhone, cleanLocation, cleanSkills, cleanAvail, req.auth!.userId);

    const result = db
      .prepare(
        `INSERT INTO volunteer_applications (opportunity_id, volunteer_user_id, motivation, availability, status)
         VALUES (?, ?, ?, ?, 'Pending')`
      )
      .run(
        oppId,
        req.auth!.userId,
        String(motivation || 'Eager to support the community event.').trim(),
        cleanAvail
      );

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      message: 'Your volunteer application has been submitted.',
    });
  });

  // ---------------------------------------------------------------------------
  // ORGANIZER DASHBOARD, CAMPAIGNS & OPPORTUNITIES
  // ---------------------------------------------------------------------------

  app.get('/api/organizer/dashboard', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)!;
    const org = db.prepare('SELECT * FROM organizations WHERE organizer_user_id = ?').get(userId) as
      | Record<string, unknown>
      | undefined;

    if (!org) {
      return res.status(404).json({ error: 'No organization profile found for this account.' });
    }

    const orgId = Number(org.id);
    const documents = db
      .prepare('SELECT * FROM organization_documents WHERE organization_id = ? ORDER BY uploaded_at DESC')
      .all(orgId);

    const campaigns = db
      .prepare(
        `SELECT c.*,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised,
          (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful') AS donor_count
         FROM campaigns c
         WHERE c.organization_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(orgId);

    const donations = db
      .prepare(
        `SELECT d.*, c.title AS campaign_title, pt.gateway_payment_id AS transaction_ref
         FROM donations d
         LEFT JOIN campaigns c ON c.id = d.campaign_id
         LEFT JOIN payment_transactions pt ON pt.donation_id = d.id
         WHERE d.organization_id = ?
         ORDER BY d.created_at DESC`
      )
      .all(orgId) as Array<Record<string, unknown>>;

    const successfulDonations = donations.filter((d) => d.payment_status === 'Successful');
    const totalRaised = successfulDonations.reduce((sum, d) => sum + Number(d.amount), 0);

    const opportunities = db
      .prepare('SELECT * FROM volunteer_opportunities WHERE organization_id = ? ORDER BY event_date ASC')
      .all(orgId);

    const volunteerApplications = db
      .prepare(
        `SELECT va.*, vo.title AS opportunity_title, vo.event_date,
          u.full_name AS volunteer_name, u.email AS volunteer_email, u.phone AS volunteer_phone,
          u.skills AS volunteer_skills, u.location AS volunteer_location
         FROM volunteer_applications va
         JOIN volunteer_opportunities vo ON vo.id = va.opportunity_id
         JOIN users u ON u.id = va.volunteer_user_id
         WHERE vo.organization_id = ?
         ORDER BY va.created_at DESC`
      )
      .all(orgId);

    res.json({
      profile: sanitizeUser(user),
      organization: org,
      documents,
      stats: {
        totalRaised,
        successfulDonationsCount: successfulDonations.length,
        activeCampaignsCount: campaigns.filter((c) => c.status === 'Active').length,
        pendingApplicationsCount: volunteerApplications.filter((a) => a.status === 'Pending').length,
      },
      campaigns,
      donations,
      opportunities,
      volunteerApplications,
    });
  });

  app.patch('/api/organizer/organization', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const org = db
      .prepare('SELECT * FROM organizations WHERE organizer_user_id = ?')
      .get(req.auth!.userId) as Record<string, unknown> | undefined;
    if (!org) return res.status(404).json({ error: 'Organization not found.' });

    const { description, contactPhone, contactEmail, website, address, city, state, pinCode, resubmitForReview, newDocument } =
      req.body || {};

    let nextStatus = String(org.status);
    if (resubmitForReview && (org.status === 'Documents Required' || org.status === 'Rejected')) {
      nextStatus = 'Pending';
    }

    db.prepare(
      `UPDATE organizations
       SET description = ?, contact_phone = ?, contact_email = ?, website = ?, address = ?, city = ?, state = ?, pin_code = ?,
           status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      String(description || org.description).trim(),
      String(contactPhone || org.contact_phone).trim(),
      String(contactEmail || org.contact_email).trim(),
      String(website ?? org.website).trim(),
      String(address || org.address).trim(),
      String(city || org.city).trim(),
      String(state || org.state).trim(),
      String(pinCode || org.pin_code).trim(),
      nextStatus,
      org.id
    );

    if (newDocument?.dataUrl) {
      try {
        const uploaded = saveBase64Upload(String(newDocument.dataUrl), String(newDocument.fileName || 'supporting.pdf'));
        db.prepare(
          `INSERT INTO organization_documents (organization_id, doc_type, file_name, file_url, mime_type)
           VALUES (?, 'supporting', ?, ?, ?)`
        ).run(org.id, String(newDocument.fileName || uploaded.fileName), uploaded.fileUrl, uploaded.mimeType);
      } catch (err) {
        return res.status(400).json({ error: (err as Error).message });
      }
    }

    res.json({ message: 'Organization details updated successfully.', status: nextStatus });
  });

  app.post('/api/organizer/campaigns', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const org = db
      .prepare('SELECT * FROM organizations WHERE organizer_user_id = ?')
      .get(req.auth!.userId) as Record<string, unknown> | undefined;
    if (!org) return res.status(404).json({ error: 'Organization not found.' });
    if (org.status !== 'Approved') {
      return res.status(403).json({ error: 'Only admin-approved organizations can create fundraising campaigns.' });
    }

    const {
      title,
      description,
      category,
      targetAmount,
      startDate,
      endDate,
      beneficiaryDetails,
      imageDataUrl,
      supportingDocDataUrl,
      saveAsDraft,
    } = req.body || {};

    const cleanTitle = String(title || '').trim();
    const cleanDesc = String(description || '').trim();
    const cleanTarget = Math.round(Number(targetAmount));

    if (cleanTitle.length < 5) return res.status(400).json({ error: 'Campaign title must be at least 5 characters.' });
    if (cleanDesc.length < 20) return res.status(400).json({ error: 'Campaign description must be at least 20 characters.' });
    if (!Number.isFinite(cleanTarget) || cleanTarget < 1000) {
      return res.status(400).json({ error: 'Target amount must be at least ₹1,000.' });
    }
    if (!startDate || !endDate) return res.status(400).json({ error: 'Start date and end date are required.' });
    if (!String(beneficiaryDetails || '').trim()) {
      return res.status(400).json({ error: 'Beneficiary details are required.' });
    }

    let imageUrl = '/src/assets/images/campaign_clean_water_1796002635910.jpg';
    let supportingDocUrl = '';
    try {
      if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:')) {
        imageUrl = saveBase64Upload(imageDataUrl, 'campaign-cover', ['image/jpeg', 'image/png', 'image/webp']).fileUrl;
      }
      if (typeof supportingDocDataUrl === 'string' && supportingDocDataUrl.startsWith('data:')) {
        supportingDocUrl = saveBase64Upload(supportingDocDataUrl, 'campaign-supporting').fileUrl;
      }
    } catch (err) {
      return res.status(400).json({ error: (err as Error).message });
    }

    const status = saveAsDraft ? 'Draft' : 'Pending Approval';
    const result = db
      .prepare(
        `INSERT INTO campaigns (
          organization_id, title, description, category, image_url, target_amount,
          start_date, end_date, beneficiary_details, supporting_doc_url, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        org.id,
        cleanTitle,
        cleanDesc,
        String(category || org.category).trim(),
        imageUrl,
        cleanTarget,
        String(startDate),
        String(endDate),
        String(beneficiaryDetails).trim(),
        supportingDocUrl,
        status
      );

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      status,
      message: saveAsDraft
        ? 'Campaign saved as draft.'
        : 'Campaign submitted for admin approval before public listing.',
    });
  });

  app.patch('/api/organizer/campaigns/:id/submit', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const campId = Number(req.params.id);
    const org = db.prepare('SELECT id FROM organizations WHERE organizer_user_id = ?').get(req.auth!.userId) as
      | { id: number }
      | undefined;
    if (!org) return res.status(404).json({ error: 'Organization not found.' });

    const camp = db
      .prepare('SELECT * FROM campaigns WHERE id = ? AND organization_id = ?')
      .get(campId, org.id) as Record<string, unknown> | undefined;
    if (!camp) return res.status(404).json({ error: 'Campaign not found.' });

    db.prepare("UPDATE campaigns SET status = 'Pending Approval' WHERE id = ?").run(campId);
    res.json({ message: 'Campaign submitted for admin approval.' });
  });

  app.post('/api/organizer/opportunities', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const org = db
      .prepare('SELECT * FROM organizations WHERE organizer_user_id = ?')
      .get(req.auth!.userId) as Record<string, unknown> | undefined;
    if (!org || org.status !== 'Approved') {
      return res.status(403).json({ error: 'Only approved organizations can post volunteer opportunities.' });
    }
    const { title, description, location, eventDate, eventTime, requiredSkills, slots } = req.body || {};
    if (!String(title || '').trim() || !String(description || '').trim() || !eventDate) {
      return res.status(400).json({ error: 'Title, description, and event date are required.' });
    }
    const result = db
      .prepare(
        `INSERT INTO volunteer_opportunities (organization_id, title, description, location, event_date, event_time, required_skills, slots)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        org.id,
        String(title).trim(),
        String(description).trim(),
        String(location || `${org.city}, ${org.state}`).trim(),
        String(eventDate),
        String(eventTime || '09:00 AM – 01:00 PM').trim(),
        String(requiredSkills || 'Community Spirit').trim(),
        Math.max(1, Number(slots || 15))
      );
    res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Volunteer opportunity published.' });
  });

  app.patch('/api/organizer/applications/:id', requireAuth, requireRole('organizer'), (req: AuthedRequest, res) => {
    const appId = Number(req.params.id);
    const nextStatus = String(req.body?.status || '');
    if (!['Accepted', 'Rejected', 'Completed'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }

    const row = db
      .prepare(
        `SELECT va.id
         FROM volunteer_applications va
         JOIN volunteer_opportunities vo ON vo.id = va.opportunity_id
         JOIN organizations o ON o.id = vo.organization_id
         WHERE va.id = ? AND o.organizer_user_id = ?`
      )
      .get(appId, req.auth!.userId);

    if (!row) return res.status(404).json({ error: 'Application not found for your organization.' });

    db.prepare("UPDATE volunteer_applications SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
      nextStatus,
      appId
    );
    res.json({ message: `Volunteer application marked as ${nextStatus}.` });
  });

  // ---------------------------------------------------------------------------
  // ADMIN DASHBOARD ENDPOINTS
  // ---------------------------------------------------------------------------

  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    const approvedOrgs = db.prepare("SELECT COUNT(*) AS count FROM organizations WHERE status = 'Approved'").get() as { count: number };
    const pendingOrgs = db.prepare("SELECT COUNT(*) AS count FROM organizations WHERE status IN ('Pending', 'Documents Required')").get() as { count: number };
    const activeCampaigns = db.prepare("SELECT COUNT(*) AS count FROM campaigns WHERE status = 'Active'").get() as { count: number };
    const pendingCampaigns = db.prepare("SELECT COUNT(*) AS count FROM campaigns WHERE status = 'Pending Approval'").get() as { count: number };
    const totalDonations = db
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM donations WHERE payment_status = 'Successful'")
      .get() as { total: number; count: number };

    const organizations = db
      .prepare(
        `SELECT o.*, u.full_name AS organizer_name, u.email AS organizer_email, u.phone AS organizer_phone,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.organization_id = o.id AND d.payment_status = 'Successful'), 0) AS total_raised
         FROM organizations o
         JOIN users u ON u.id = o.organizer_user_id
         ORDER BY CASE o.status WHEN 'Pending' THEN 0 WHEN 'Documents Required' THEN 1 WHEN 'Approved' THEN 2 ELSE 3 END, o.created_at DESC`
      )
      .all();

    const documents = db.prepare('SELECT * FROM organization_documents ORDER BY uploaded_at DESC').all();

    const campaigns = db
      .prepare(
        `SELECT c.*, o.name AS organization_name, o.contact_email AS organization_email,
          u.email AS organizer_email, u.full_name AS organizer_name,
          COALESCE((SELECT SUM(d.amount) FROM donations d WHERE d.campaign_id = c.id AND d.payment_status = 'Successful'), 0) AS amount_raised
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         JOIN users u ON u.id = o.organizer_user_id
         ORDER BY CASE c.status WHEN 'Pending Approval' THEN 0 WHEN 'Active' THEN 1 ELSE 2 END, c.created_at DESC`
      )
      .all();

    const users = db
      .prepare('SELECT id, full_name, email, phone, role, location, skills, availability, email_verified, created_at FROM users ORDER BY created_at DESC')
      .all();

    const donations = db
      .prepare(
        `SELECT d.*, o.name AS organization_name, c.title AS campaign_title, pt.gateway_payment_id AS transaction_ref
         FROM donations d
         JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN campaigns c ON c.id = d.campaign_id
         LEFT JOIN payment_transactions pt ON pt.donation_id = d.id
         ORDER BY d.created_at DESC`
      )
      .all();

    const transactions = db
      .prepare(
        `SELECT pt.*, d.donor_name, d.donor_email, o.name AS organization_name
         FROM payment_transactions pt
         JOIN donations d ON d.id = pt.donation_id
         JOIN organizations o ON o.id = d.organization_id
         ORDER BY pt.created_at DESC`
      )
      .all();

    const volunteerApplications = db
      .prepare(
        `SELECT va.*, vo.title AS opportunity_title, o.name AS organization_name,
          u.full_name AS volunteer_name, u.email AS volunteer_email, u.skills AS volunteer_skills
         FROM volunteer_applications va
         JOIN volunteer_opportunities vo ON vo.id = va.opportunity_id
         JOIN organizations o ON o.id = vo.organization_id
         JOIN users u ON u.id = va.volunteer_user_id
         ORDER BY va.created_at DESC`
      )
      .all();

    const reviews = db
      .prepare(
        `SELECT r.*, o.name AS organization_name, u.full_name AS donor_name, u.email AS donor_email
         FROM reviews r
         JOIN organizations o ON o.id = r.organization_id
         JOIN users u ON u.id = r.donor_user_id
         ORDER BY CASE r.status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END, r.created_at DESC`
      )
      .all();

    const contactMessages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
    const emailLogs = db.prepare('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 50').all();
    const settingsRows = db.prepare("SELECT key, value FROM platform_settings WHERE key != 'admin_passcode_hash'").all() as Array<{
      key: string;
      value: string;
    }>;
    const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

    res.json({
      stats: {
        totalUsers: Number(totalUsers.count),
        approvedOrganizations: Number(approvedOrgs.count),
        pendingOrganizations: Number(pendingOrgs.count),
        activeCampaigns: Number(activeCampaigns.count),
        pendingCampaigns: Number(pendingCampaigns.count),
        totalSuccessfulDonationsInr: Number(totalDonations.total),
        successfulDonationsCount: Number(totalDonations.count),
        pendingReviewsCount: reviews.filter((r) => r.status === 'Pending').length,
      },
      organizations,
      documents,
      campaigns,
      users,
      donations,
      transactions,
      volunteerApplications,
      reviews,
      contactMessages,
      emailLogs,
      settings,
    });
  });

  app.patch('/api/admin/organizations/:id/status', requireAuth, requireRole('admin'), async (req, res) => {
    const orgId = Number(req.params.id);
    const { status, adminNote } = req.body || {};
    if (!['Approved', 'Rejected', 'Documents Required', 'Pending'].includes(String(status))) {
      return res.status(400).json({ error: 'Invalid organization verification status.' });
    }

    const org = db
      .prepare(
        `SELECT o.*, u.email AS organizer_email, u.full_name AS organizer_name
         FROM organizations o
         JOIN users u ON u.id = o.organizer_user_id
         WHERE o.id = ?`
      )
      .get(orgId) as Record<string, unknown> | undefined;

    if (!org) return res.status(404).json({ error: 'Organization not found.' });

    const note = String(adminNote || '').trim();
    db.prepare("UPDATE organizations SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      note,
      orgId
    );

    const templateType =
      status === 'Approved' ? 'org_approved' : status === 'Documents Required' ? 'org_docs_required' : 'org_rejected';
    const subjectMap: Record<string, string> = {
      Approved: `Congratulations! ${org.name} has been approved on GiveHope`,
      'Documents Required': `Action Required: Additional documents needed for ${org.name}`,
      Rejected: `Organization verification update for ${org.name}`,
    };

    if (status !== 'Pending') {
      await sendPlatformEmail(db, {
        to: String(org.organizer_email),
        recipientName: String(org.organizer_name),
        templateType,
        subject: subjectMap[String(status)] || `Organization update: ${org.name}`,
        html: `<p>Hello ${String(org.organizer_name)},</p>
          <p>The verification status for <strong>${String(org.name)}</strong> has been updated to: <strong>${String(status)}</strong>.</p>
          ${note ? `<p>Reviewer Note: ${note}</p>` : ''}
          <p>Sign in to your Organizer Dashboard on GiveHope – Helping Hands to view full details.</p>`,
        text: `Hello ${String(org.organizer_name)}, ${String(org.name)} status updated to ${String(status)}. ${note ? `Note: ${note}` : ''}`,
      });
    }

    res.json({ message: `Organization status updated to ${status}. Notification sent to organizer.` });
  });

  app.patch('/api/admin/campaigns/:id/status', requireAuth, requireRole('admin'), async (req, res) => {
    const campId = Number(req.params.id);
    const { status, adminNote } = req.body || {};
    if (!['Active', 'Rejected', 'Completed', 'Pending Approval'].includes(String(status))) {
      return res.status(400).json({ error: 'Invalid campaign status.' });
    }

    const camp = db
      .prepare(
        `SELECT c.*, o.name AS organization_name, u.email AS organizer_email, u.full_name AS organizer_name
         FROM campaigns c
         JOIN organizations o ON o.id = c.organization_id
         JOIN users u ON u.id = o.organizer_user_id
         WHERE c.id = ?`
      )
      .get(campId) as Record<string, unknown> | undefined;

    if (!camp) return res.status(404).json({ error: 'Campaign not found.' });

    const note = String(adminNote || '').trim();
    db.prepare('UPDATE campaigns SET status = ?, admin_note = ? WHERE id = ?').run(status, note, campId);

    if (status === 'Active' || status === 'Rejected') {
      await sendPlatformEmail(db, {
        to: String(camp.organizer_email),
        recipientName: String(camp.organizer_name),
        templateType: status === 'Active' ? 'campaign_approved' : 'campaign_rejected',
        subject:
          status === 'Active'
            ? `Your campaign "${camp.title}" is now live on GiveHope!`
            : `Campaign review update: "${camp.title}"`,
        html: `<p>Hello ${String(camp.organizer_name)},</p>
          <p>Your campaign <strong>${String(camp.title)}</strong> for ${String(camp.organization_name)} has been marked as <strong>${String(status)}</strong>.</p>
          ${note ? `<p>Admin Note: ${note}</p>` : ''}`,
        text: `Hello ${String(camp.organizer_name)}, your campaign "${String(camp.title)}" status is now ${String(status)}. ${note}`,
      });
    }

    res.json({ message: `Campaign status updated to ${status}.` });
  });

  app.patch('/api/admin/reviews/:id/status', requireAuth, requireRole('admin'), (req, res) => {
    const reviewId = Number(req.params.id);
    const { status, adminNote } = req.body || {};
    if (!['Approved', 'Rejected', 'Pending'].includes(String(status))) {
      return res.status(400).json({ error: 'Invalid review status.' });
    }
    const existing = db.prepare('SELECT id FROM reviews WHERE id = ?').get(reviewId);
    if (!existing) return res.status(404).json({ error: 'Review not found.' });

    db.prepare('UPDATE reviews SET status = ?, admin_note = ? WHERE id = ?').run(
      status,
      String(adminNote || '').trim(),
      reviewId
    );
    res.json({ message: `Review ${status.toLowerCase()} successfully.` });
  });

  app.patch('/api/admin/donations/:id/refund', requireAuth, requireRole('admin'), (req, res) => {
    const donationId = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM donations WHERE id = ?').get(donationId);
    if (!existing) return res.status(404).json({ error: 'Donation not found.' });

    db.prepare("UPDATE donations SET payment_status = 'Refunded' WHERE id = ?").run(donationId);
    db.prepare("UPDATE payment_transactions SET status = 'Refunded' WHERE donation_id = ?").run(donationId);
    res.json({ message: 'Donation marked as Refunded.' });
  });

  app.patch('/api/admin/contact-messages/:id', requireAuth, requireRole('admin'), (req, res) => {
    const msgId = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!['Unread', 'Reviewed', 'Resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, msgId);
    res.json({ message: 'Contact message updated.' });
  });

  app.patch('/api/admin/settings', requireAuth, requireRole('admin'), (req, res) => {
    const allowedKeys = ['platform_name', 'support_email', 'support_phone', 'platform_fee_percent', 'demo_notice'];
    const body = req.body || {};
    const stmt = db.prepare('INSERT OR REPLACE INTO platform_settings (key, value) VALUES (?, ?)');
    for (const k of allowedKeys) {
      if (body[k] !== undefined) {
        stmt.run(k, String(body[k]).trim());
      }
    }
    res.json({ message: 'Platform settings updated.' });
  });

  // ---------------------------------------------------------------------------
  // CONTACT US
  // ---------------------------------------------------------------------------

  app.post('/api/contact', (req, res) => {
    const { name, email, phone, subject, message } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanSubject = String(subject || '').trim();
    const cleanMessage = String(message || '').trim();

    if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!EMAIL_REGEX.test(cleanEmail)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (cleanSubject.length < 3) return res.status(400).json({ error: 'Please enter a subject.' });
    if (cleanMessage.length < 10) return res.status(400).json({ error: 'Please enter a detailed message (at least 10 characters).' });

    db.prepare(
      `INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)`
    ).run(cleanName, cleanEmail, String(phone || '').trim(), cleanSubject, cleanMessage);

    res.status(201).json({
      message: 'Your inquiry has been received. Our support team will respond shortly.',
    });
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC SERVING
  // ---------------------------------------------------------------------------

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GiveHope server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
