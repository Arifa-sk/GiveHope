export type UserRole = 'donor' | 'volunteer' | 'organizer' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  location: string;
  skills: string;
  availability: string;
  avatar_url: string;
  email_verified: boolean;
  created_at: string;
}

export interface AuthConfig {
  adminClaimRequired: boolean;
  googleConfigured: boolean;
  googleClientId: string;
  razorpayMode: 'razorpay_live_test' | 'razorpay_demo_sandbox';
  razorpayKeyId: string;
  emailProvider: 'resend' | 'sendgrid' | 'smtp_sandbox';
}

export interface OrganizationSummary {
  id: number;
  name: string;
  org_type: string;
  registration_number?: string;
  address?: string;
  city: string;
  state: string;
  pin_code?: string;
  contact_phone?: string;
  contact_email?: string;
  website?: string;
  category: string;
  description: string;
  logo_url: string;
  cover_url: string;
  gallery_urls?: string[];
  bank_account_holder?: string;
  bank_account_masked?: string;
  bank_name?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Documents Required';
  admin_note?: string;
  total_raised: number;
  total_donors?: number;
  active_campaigns_count?: number;
  avg_rating: number;
  review_count: number;
  created_at?: string;
}

export interface Campaign {
  id: number;
  organization_id: number;
  organization_name?: string;
  organization_city?: string;
  organization_state?: string;
  title: string;
  description: string;
  category: string;
  image_url: string;
  target_amount: number;
  amount_raised: number;
  donor_count?: number;
  start_date: string;
  end_date: string;
  beneficiary_details: string;
  supporting_doc_url?: string;
  status: 'Draft' | 'Pending Approval' | 'Active' | 'Completed' | 'Rejected';
  admin_note?: string;
  created_at: string;
}

export interface VolunteerOpportunity {
  id: number;
  organization_id: number;
  organization_name?: string;
  organization_city?: string;
  organization_state?: string;
  title: string;
  description: string;
  location: string;
  event_date: string;
  event_time: string;
  required_skills: string;
  slots: number;
  my_application_status?: string | null;
}

export interface VolunteerApplication {
  id: number;
  opportunity_id: number;
  volunteer_user_id: number;
  opportunity_title: string;
  opportunity_description?: string;
  organization_name?: string;
  location?: string;
  event_date?: string;
  event_time?: string;
  required_skills?: string;
  volunteer_name?: string;
  volunteer_email?: string;
  volunteer_phone?: string;
  volunteer_skills?: string;
  volunteer_location?: string;
  motivation: string;
  availability: string;
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Completed';
  created_at: string;
}

export interface DonationRecord {
  id: number;
  organization_id: number;
  organization_name: string;
  organization_city?: string;
  organization_category?: string;
  campaign_id: number | null;
  campaign_title: string | null;
  amount: number;
  donor_name: string;
  donor_email: string;
  donor_phone: string;
  message: string;
  is_anonymous: number;
  payment_method: string;
  payment_status: 'Pending' | 'Successful' | 'Failed' | 'Refunded';
  receipt_number: string;
  transaction_ref?: string;
  bank_account_masked?: string;
  registration_number?: string;
  created_at: string;
}

export interface Review {
  id: number;
  organization_id: number;
  organization_name?: string;
  donor_name: string;
  donor_email?: string;
  rating: number;
  title: string;
  comment: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_note?: string;
  created_at: string;
}

export interface VolunteerApplicationDraft {
  opportunityId: number;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  skills: string;
  availability: string;
  focusChoice: string;
  message: string;
}

export type FeatureTopicId =
  | 'direct-donations'
  | 'connect-organizations'
  | 'student-volunteering'
  | 'celebrate-bonds'
  | 'organizer-registrations'
  | 'transparent-information'
  | 'adoption-services';

export type AppRoute =
  | { page: 'home' }
  | { page: 'about' }
  | { page: 'feature-detail'; topic: FeatureTopicId }
  | { page: 'organizations'; initialCategory?: string; initialSearch?: string }
  | { page: 'org-detail'; orgId: number }
  | { page: 'campaigns' }
  | { page: 'volunteer-public' }
  | { page: 'volunteer-opportunity'; opportunityId: number }
  | { page: 'contact' }
  | { page: 'choose-role'; intent?: 'signin' | 'signup' }
  | { page: 'auth-volunteer'; mode?: 'signin' | 'register' }
  | { page: 'auth-donor'; mode?: 'signin' | 'register' }
  | { page: 'auth-organizer'; mode?: 'signin' | 'register' }
  | { page: 'admin-login' }
  | { page: 'donate'; orgId?: number; campaignId?: number }
  | { page: 'dashboard-donor' }
  | { page: 'dashboard-volunteer' }
  | { page: 'dashboard-organizer' }
  | { page: 'dashboard-admin' };
