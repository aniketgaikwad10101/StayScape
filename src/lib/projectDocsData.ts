export const PROJECT_INFO = {
  name: 'StayScape',
  tagline: 'Complete Hotel Management System',
  summary:
    'StayScape is a full-stack luxury hospitality management platform built with React, Vite, Tailwind CSS, Node.js, Express, and MongoDB Atlas (Mongoose ODM). It provides role-tailored dashboards, room inventory control, concurrency-safe reservations, guest CRM, billing with server-verified Razorpay test checkout, housekeeping checklists, and team access management.',
  version: '1.0.0',
  generatedFor: 'StayScape Project Blueprint & Technical Specification',
  designPalette: [
    { name: 'Deep Navy', hex: '#0B192C', usage: 'Primary brand, sidebar, dark headings, primary buttons' },
    { name: 'Obsidian Navy', hex: '#08111D', usage: 'Dark mode canvas background' },
    { name: 'Warm Ivory', hex: '#F8F5F0', usage: 'Light mode canvas background' },
    { name: 'Champagne Border', hex: '#E6DED0', usage: 'Hairline dividers and structural borders' },
    { name: 'Antique Gold', hex: '#B68D40', usage: 'Accents, active highlights, primary gold actions' },
    { name: 'Crisp White', hex: '#FFFFFF', usage: 'Light mode cards and surface elevation' },
  ],
  typography: [
    { role: 'Display & Titles', font: 'Cormorant Garamond', usage: 'Brand wordmark, page titles, modal headers' },
    { role: 'Body & Controls', font: 'Plus Jakarta Sans', usage: 'UI prose, forms, buttons, tables, navigation' },
    { role: 'Data & References', font: 'IBM Plex Mono', usage: 'Booking refs, receipts, room numbers, tabular figures' },
  ],
};

export const TECH_STACK = [
  { layer: 'Frontend Framework', technology: 'React 19 + Vite 8 + TypeScript', purpose: 'Fast modular SPA with client-side routing and strict types' },
  { layer: 'Routing', technology: 'React Router DOM', purpose: 'Protected routes, role gates, and deep-linked booking/reset URLs' },
  { layer: 'Styling & Theme', technology: 'Tailwind CSS v4', purpose: 'Responsive utility styling with dual Light/Dark mode custom variant' },
  { layer: 'Forms & Validation', technology: 'React Hook Form + Zod (server)', purpose: 'Responsive form handling and strict API input validation' },
  { layer: 'HTTP Client', technology: 'Axios', purpose: 'Centralized API layer with in-memory JWT Bearer interceptor' },
  { layer: 'Charts & Analytics', technology: 'Recharts', purpose: 'Revenue area chart, occupancy donut, booking & channel bar charts' },
  { layer: 'Icons', technology: 'Lucide React', purpose: 'Crisp minimal icons for navigation and interactive affordances' },
  { layer: 'PDF Generation', technology: 'jsPDF + jspdf-autotable', purpose: 'Client-side downloadable multi-page project PDF report' },
  { layer: 'Backend Runtime', technology: 'Node.js + Express 4', purpose: 'Unified REST API server and Vite middleware integration on port 3000' },
  { layer: 'Authentication', technology: 'JWT + bcryptjs', purpose: 'Hashed passwords, signed Bearer sessions, SHA-256 reset tokens' },
  { layer: 'Database & ODM', technology: 'MongoDB Atlas + Mongoose', purpose: 'Persistent cloud schemas with zero-config seeded in-memory preview fallback' },
  { layer: 'Payments', technology: 'Razorpay (Test Mode)', purpose: 'Server-side order creation, HMAC-SHA256 verification & raw-body webhooks' },
];

export const ROLES_MATRIX = [
  {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    dashboards: 'Full executive analytics, revenue & occupancy',
    rooms: 'Full CRUD & status',
    bookings: 'Full CRUD, check-in/out, cancel',
    guests: 'Full CRM & history',
    billing: 'Record, Razorpay, refunds',
    housekeeping: 'Assign, verify, delete',
    users: 'Create all roles incl. Super Admin, activate/deactivate',
  },
  {
    role: 'HOTEL_MANAGER',
    label: 'Hotel Manager',
    dashboards: 'Full executive analytics, revenue & occupancy',
    rooms: 'Full CRUD & status',
    bookings: 'Full CRUD, check-in/out, cancel',
    guests: 'Full CRM & history',
    billing: 'Record, Razorpay, refunds',
    housekeeping: 'Assign, verify, delete',
    users: 'Create/manage non-Super Admin roles, activate/deactivate',
  },
  {
    role: 'RECEPTIONIST',
    label: 'Receptionist',
    dashboards: 'Front desk KPIs, arrivals & departures',
    rooms: 'View & update status',
    bookings: 'Create, edit, check-in/out, cancel',
    guests: 'Add, edit, view history',
    billing: 'Record payments, Razorpay test pay',
    housekeeping: 'View, assign & verify tasks',
    users: 'View housekeeping/staff roster only',
  },
  {
    role: 'HOUSEKEEPING',
    label: 'Housekeeping',
    dashboards: 'Shift task counts & rooms needing attention',
    rooms: 'Available / Cleaning / Maintenance status only',
    bookings: 'No access',
    guests: 'No access',
    billing: 'No access',
    housekeeping: 'View & complete checklists',
    users: 'Own profile only',
  },
  {
    role: 'STAFF',
    label: 'Staff',
    dashboards: 'Operational tasks & room holds',
    rooms: 'Available / Cleaning / Maintenance status only',
    bookings: 'Read-only view',
    guests: 'No access',
    billing: 'No access',
    housekeeping: 'View & update checklists',
    users: 'Own profile only',
  },
  {
    role: 'GUEST',
    label: 'Guest',
    dashboards: 'Personal stays, spend & featured suites',
    rooms: 'Browse & check availability',
    bookings: 'Create & cancel own bookings only',
    guests: 'Own profile only',
    billing: 'View own receipts & Razorpay pay own due',
    housekeeping: 'No access',
    users: 'Own profile only',
  },
];

export const CORE_MODULES = [
  {
    name: '1. Authentication & Security',
    features:
      'Guest registration, JWT login/logout, forgot password with 15-minute SHA-256 hashed reset token, password reset, change password, profile update, account activation/deactivation, and RBAC enforcement on every Express route.',
  },
  {
    name: '2. Role-Based Dashboards',
    features:
      'Dedicated Admin/Manager/Receptionist view (8 KPIs, Recharts revenue trend, room status donut, booking volume, payment channels, arrivals/departures, activities), Housekeeping/Staff shift view, and Guest self-service portal.',
  },
  {
    name: '3. Room Management',
    features:
      'Add, edit, delete rooms (Manager/Admin), grid & table views, live date-availability checker, category/status filters, capacity, amenities, generated suite photography, maintenance notes, and statuses (AVAILABLE, RESERVED, OCCUPIED, CLEANING, MAINTENANCE).',
  },
  {
    name: '4. Booking Management',
    features:
      'Create/edit/cancel reservations, real-time room availability lookup, check-in (marks room OCCUPIED), check-out (marks room CLEANING and auto-creates turnover task), concurrency-safe per-room async lock preventing double bookings, unique booking reference, and printable tax invoice.',
  },
  {
    name: '5. Guest Management (CRM)',
    features:
      'Add and edit guest profiles, search & VIP tier filters (STANDARD, SILVER, GOLD, PRIVATE_CIRCLE), contact & ID details, stay preferences, lifetime spend calculation, and slide-over booking/payment history drawer.',
  },
  {
    name: '6. Payment & Billing',
    features:
      'Cash, UPI, and Card payment metadata records (no card numbers or CVV stored), advance deposits, pending balance tracking, manager-authorized refunds, 12% tax & discount calculations, printable payment receipts, Razorpay test-mode order creation, HMAC-SHA256 verification, and raw-body webhook verification.',
  },
  {
    name: '7. Housekeeping Management',
    features:
      'Assign cleaning/turnover/inspection/maintenance tasks to staff, priority & schedule tracking, interactive checklists synced live to backend, progress bars, completion & verification states that automatically release rooms back to AVAILABLE.',
  },
  {
    name: '8. Team & Role Administration',
    features:
      'Directory of staff and guests, create new team members with hashed credentials, update roles (Super Admin protected), and activate/deactivate accounts immediately blocking login and existing tokens.',
  },
];

export const DATABASE_SCHEMAS = [
  {
    collection: 'users',
    fields: 'name, email (unique), passwordHash, role, phone, department, isActive, guestId, resetTokenHash, resetTokenExpiresAt, lastLoginAt, timestamps',
    notes: 'Stores hashed passwords and SHA-256 hashed reset tokens only.',
  },
  {
    collection: 'rooms',
    fields: 'roomNumber (unique), title, category, floor, pricePerNight, capacity, sizeSqFt, bedType, status, amenities[], description, imageUrl, maintenanceNote, timestamps',
    notes: 'Status enum: AVAILABLE, RESERVED, OCCUPIED, CLEANING, MAINTENANCE.',
  },
  {
    collection: 'guests',
    fields: 'userId, fullName, email, phone, nationality, idType, idNumber, address, vipTier, preferences[], notes, timestamps',
    notes: 'Linked to user accounts when guests self-register.',
  },
  {
    collection: 'bookings',
    fields: 'referenceNumber (unique), guestId, roomId, checkInDate, checkOutDate, nights, guestsCount, status, pricePerNight, baseAmount, discountPercent, discountAmount, taxRate, taxAmount, totalAmount, paidAmount, paymentStatus, source, specialRequests, createdBy, timestamps',
    notes: 'Compound index on (roomId, checkInDate, checkOutDate, status) for fast conflict checks.',
  },
  {
    collection: 'payments',
    fields: 'receiptNumber (unique), bookingId, guestId, amount, type, method, status, referenceCode, cardLast4, cardBrand, upiHandle, razorpayOrderId, razorpayPaymentId, razorpaySignatureVerified, notes, recordedBy, timestamps',
    notes: 'Never stores PAN/card numbers or CVV values.',
  },
  {
    collection: 'housekeepingtasks',
    fields: 'roomId, assignedToUserId, assignedToName, title, category, priority, status, scheduledDate, scheduledTime, checklist[{id,label,done}], notes, completedAt, timestamps',
    notes: 'Auto-created on booking check-out to streamline room turnover.',
  },
  {
    collection: 'activitylogs',
    fields: 'actorName, actorRole, action, entityType, entityRef, summary, timestamps',
    notes: 'Powers the real-time dashboard activity timeline and header drawer.',
  },
];

export const API_ENDPOINTS = [
  { method: 'GET', path: '/api/meta', access: 'Public', description: 'Runtime storage mode and Razorpay configuration status' },
  { method: 'POST', path: '/api/auth/register', access: 'Public', description: 'Create new GUEST account and linked guest profile' },
  { method: 'POST', path: '/api/auth/login', access: 'Public', description: 'Verify bcrypt credentials and issue 12h JWT' },
  { method: 'GET', path: '/api/auth/me', access: 'Authenticated', description: 'Return current authenticated user profile' },
  { method: 'POST', path: '/api/auth/logout', access: 'Authenticated', description: 'Acknowledge session termination' },
  { method: 'POST', path: '/api/auth/forgot-password', access: 'Public', description: 'Generate 15-minute SHA-256 hashed reset token' },
  { method: 'POST', path: '/api/auth/reset-password', access: 'Public', description: 'Verify reset token and update password hash' },
  { method: 'POST', path: '/api/auth/change-password', access: 'Authenticated', description: 'Verify current password and update hash' },
  { method: 'PATCH', path: '/api/auth/profile', access: 'Authenticated', description: 'Update own name and phone number' },
  { method: 'GET', path: '/api/dashboard', access: 'Authenticated', description: 'Role-specific KPIs, charts, arrivals/departures, tasks' },
  { method: 'GET', path: '/api/users', access: 'Admin / Manager / Reception', description: 'List users (roster-scoped for Receptionist)' },
  { method: 'POST', path: '/api/users', access: 'Admin / Manager', description: 'Create team member with assigned role' },
  { method: 'PATCH', path: '/api/users/:id', access: 'Admin / Manager', description: 'Change role, department, or active status' },
  { method: 'GET', path: '/api/rooms', access: 'Authenticated', description: 'List/filter rooms by status, category, or search' },
  { method: 'GET', path: '/api/rooms/availability', access: 'Authenticated', description: 'Search rooms without date-overlap conflicts' },
  { method: 'POST', path: '/api/rooms', access: 'Admin / Manager', description: 'Add a new room to property inventory' },
  { method: 'PATCH', path: '/api/rooms/:id', access: 'Operations Roles', description: 'Edit room details (HK/Staff status-only)' },
  { method: 'DELETE', path: '/api/rooms/:id', access: 'Admin / Manager', description: 'Remove room without active/upcoming bookings' },
  { method: 'GET', path: '/api/guests', access: 'Front Desk Roles', description: 'Search & filter guests with spend totals' },
  { method: 'GET', path: '/api/guests/:id', access: 'Front Desk / Owner', description: 'View guest profile, booking & payment history' },
  { method: 'POST', path: '/api/guests', access: 'Front Desk Roles', description: 'Create new guest profile' },
  { method: 'PATCH', path: '/api/guests/:id', access: 'Front Desk Roles', description: 'Update guest details and preferences' },
  { method: 'GET', path: '/api/bookings', access: 'Front Desk / Staff / Owner', description: 'List reservations (scoped to own stays for Guest)' },
  { method: 'POST', path: '/api/bookings', access: 'Front Desk / Guest', description: 'Create concurrency-locked reservation with tax/discount' },
  { method: 'PATCH', path: '/api/bookings/:id', access: 'Front Desk Roles', description: 'Edit dates/guests/discount with overlap re-check' },
  { method: 'POST', path: '/api/bookings/:id/check-in', access: 'Front Desk Roles', description: 'Check in booking and set room to OCCUPIED' },
  { method: 'POST', path: '/api/bookings/:id/check-out', access: 'Front Desk Roles', description: 'Check out booking, set room CLEANING, queue task' },
  { method: 'POST', path: '/api/bookings/:id/cancel', access: 'Front Desk / Owner', description: 'Cancel reservation and release room' },
  { method: 'GET', path: '/api/bookings/:id/invoice', access: 'Front Desk / Owner', description: 'Fetch itemized tax invoice payload' },
  { method: 'GET', path: '/api/payments', access: 'Front Desk / Owner', description: 'List payment & refund ledger' },
  { method: 'POST', path: '/api/payments', access: 'Front Desk Roles', description: 'Record Cash, UPI, or Card metadata payment' },
  { method: 'POST', path: '/api/payments/refund', access: 'Admin / Manager', description: 'Issue capped refund and recompute booking balance' },
  { method: 'POST', path: '/api/payments/razorpay/order', access: 'Front Desk / Owner', description: 'Create Razorpay test-mode payment order' },
  { method: 'POST', path: '/api/payments/razorpay/verify', access: 'Front Desk / Owner', description: 'Verify HMAC-SHA256 payment signature (idempotent)' },
  { method: 'POST', path: '/api/payments/razorpay/webhook', access: 'Razorpay HMAC', description: 'Process verified raw-body payment.captured webhook' },
  { method: 'GET', path: '/api/housekeeping', access: 'Operations Roles', description: 'List tasks and assignable housekeeping staff' },
  { method: 'POST', path: '/api/housekeeping', access: 'Front Desk Roles', description: 'Assign task with checklist and schedule' },
  { method: 'PATCH', path: '/api/housekeeping/:id', access: 'Operations Roles', description: 'Update checklist, status, or assignment' },
  { method: 'DELETE', path: '/api/housekeeping/:id', access: 'Admin / Manager', description: 'Delete housekeeping task' },
  { method: 'GET', path: '/api/activities', access: 'Operations Roles', description: 'Return recent property activity feed' },
];

export const ENV_VARS = [
  { name: 'MONGODB_URI', required: 'For Atlas DB', purpose: 'MongoDB Atlas connection string. When unset, StayScape runs on an automatic in-memory preview store.' },
  { name: 'JWT_SECRET', required: 'Recommended', purpose: 'Secret for signing JWT session tokens. Defaults to an ephemeral random 256-bit key in memory.' },
  { name: 'RAZORPAY_KEY_ID', required: 'For live test mode', purpose: 'Razorpay test key ID (rzp_test_...).' },
  { name: 'RAZORPAY_KEY_SECRET', required: 'For live test mode', purpose: 'Server-only secret for Razorpay order creation & HMAC-SHA256 signature verification.' },
  { name: 'RAZORPAY_WEBHOOK_SECRET', required: 'For webhooks', purpose: 'Server-only secret for verifying x-razorpay-signature webhook headers.' },
];

export const PREVIEW_ACCOUNTS = [
  { role: 'Super Admin', email: 'admin@stayscape.hotel', note: 'Available in preview database mode via one-click sign-in' },
  { role: 'Hotel Manager', email: 'manager@stayscape.hotel', note: 'Full operations, analytics & staff management' },
  { role: 'Receptionist', email: 'reception@stayscape.hotel', note: 'Front desk bookings, guests, payments & assignments' },
  { role: 'Housekeeping', email: 'housekeeping@stayscape.hotel', note: 'Cleaning schedule, checklists & status updates' },
  { role: 'Staff', email: 'staff@stayscape.hotel', note: 'Maintenance & operational task tracking' },
  { role: 'Guest', email: 'guest@stayscape.hotel', note: 'Self-service suite browsing, bookings & invoices' },
];

export const SECURITY_CONTROLS = [
  'Passwords hashed exclusively with bcryptjs (10 salt rounds); hashes are never serialized in API responses.',
  'JWT Bearer tokens are held strictly in browser JavaScript memory (never stored in localStorage or sessionStorage).',
  'All protected endpoints enforce server-side authentication, active-account checks, role authorization, and guest ownership checks.',
  'Password reset tokens are 192-bit random values stored only as SHA-256 hashes with a 15-minute expiration window.',
  'All request payloads are validated with strict Zod schemas to block NoSQL operator injection and invalid types.',
  'Public registration always assigns the GUEST role and prevents self-elevation to privileged staff roles.',
  'Per-room asynchronous locking serializes concurrent booking mutations to prevent double-booking race conditions.',
  'Manual card payments accept optional card network and last 4 digits only — full card numbers and CVV are never collected or stored.',
  'Razorpay test verification and webhook processing use HMAC-SHA256 with timing-safe comparison (crypto.timingSafeEqual) and idempotency checks.',
  'No dangerous HTML injection sinks are used; custom URLs are sanitized to http/https/relative paths.',
];

export const SETUP_STEPS = [
  { step: '1. Install dependencies', detail: 'Run npm install in the project root.' },
  { step: '2. Configure environment', detail: 'Copy .env.example to .env and supply MONGODB_URI, JWT_SECRET, and Razorpay test keys.' },
  { step: '3. Start development server', detail: 'Run npm run dev (starts Express API + Vite middleware on port 3000).' },
  { step: '4. Type-check & build', detail: 'Run npm run lint (tsc --noEmit) followed by npm run build to compile frontend assets to dist/.' },
  { step: '5. Production launch', detail: 'Set NODE_ENV=production and run npm start to serve both the REST API and compiled SPA.' },
];

export const PROJECT_STRUCTURE = [
  { path: 'server.ts', role: 'Express REST API entry point, RBAC routes, Razorpay HMAC/webhook handlers & Vite middleware' },
  { path: 'server/types.ts', role: 'Shared backend TypeScript enums and record interfaces' },
  { path: 'server/models.ts', role: 'Mongoose ODM schemas and indexes for MongoDB Atlas' },
  { path: 'server/repository.ts', role: 'Dual-engine repository (MongoDB Atlas + in-memory fallback) with room mutex locking' },
  { path: 'server/auth.ts', role: 'JWT sign/verify, bcrypt hashing, HMAC helpers & RBAC Express middleware' },
  { path: 'server/seedData.ts', role: 'Seeded luxury hotel dataset (6 role accounts, 10 suites, guests, bookings, payments, tasks)' },
  { path: 'src/App.tsx', role: 'React Router SPA routes with ProtectedRoute and RoleGate wrappers' },
  { path: 'src/lib/api.ts', role: 'Axios client with in-memory JWT Bearer interceptor' },
  { path: 'src/context/', role: 'AuthContext, ThemeContext (Light/Dark), and ToastContext providers' },
  { path: 'src/components/', role: 'Responsive Layout shell, Activity drawer, Modal, RoomImage, and zero-pill UI primitives' },
  { path: 'src/pages/AuthPages.tsx', role: 'Split-screen Login, Register, Forgot Password & Reset Password pages' },
  { path: 'src/pages/DashboardPage.tsx', role: 'Role-specific dashboards with Recharts analytics and operational tables' },
  { path: 'src/pages/RoomsPage.tsx', role: 'Suite catalog, grid/table views, availability search & room CRUD' },
  { path: 'src/pages/BookingsPage.tsx', role: 'Reservations ledger, overlap-safe booking modal, check-in/out & printable invoice' },
  { path: 'src/pages/GuestsPage.tsx', role: 'Guest CRM, VIP filters, add/edit modal & booking history drawer' },
  { path: 'src/pages/BillingPage.tsx', role: 'Payment ledger, Cash/UPI/Card recording, refunds, Razorpay test checkout & receipts' },
  { path: 'src/pages/HousekeepingPage.tsx', role: 'Cleaning schedules, assignments & interactive checklists syncing room readiness' },
  { path: 'src/pages/TeamPage.tsx', role: 'Staff & user RBAC directory with role changes and account activation/deactivation' },
  { path: 'src/pages/ProfilePage.tsx', role: 'Profile editor, change password form & role access scope' },
  { path: 'src/pages/DocumentationPage.tsx', role: 'In-app project blueprint and downloadable PDF generator' },
];
