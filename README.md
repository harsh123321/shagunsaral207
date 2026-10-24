# Shagun Saral 207 — Society Management & Financial Transparency Portal

**Location:** Gandhinagar, Gujarat, India  
**Total Units:** 192 Flats across Blocks A (50), B (50), C (46), and D (46)

A complete, production-grade society management portal built for committee members and residents of **Shagun Saral 207**. Engineered with a core focus on total financial transparency, accurate accounting calculations, strict audit trails, and modern UI/UX with dark mode support.

---

## 🌟 Key Features

### 1. Financial Transparency & Accountability
- **Paise-Precision Accounting:** All monetary amounts are recorded and calculated as integer paise ($1\text{ INR} = 100\text{ paise}$) to eliminate floating-point rounding errors.
- **Dedicated Society Funds:** Ring-fenced General Maintenance Fund, Sinking Fund, Festival Fund, and Lift & Reserve Funds.
- **Complete Income & Expense Ledger:** Income transaction classification, multi-tier expense approval workflows, vendor tracking, and digital receipt generation.

### 2. Committee-Only Bank Reconciliation
- **Restricted Access:** Society bank balance and reconciliation records are accessible exclusively to committee members (`SUPER_ADMIN` and `COMMITTEE_MEMBER`).
- **Ledger vs. Statement Verification:** Compares verified physical bank statements against the cumulative society ledger in real time, calculating and flagging variances.
- **Audit History:** Full log of past reconciliation statements, closing dates, reconciler identities, and audit notes.

### 3. Maintenance Billing & Collection System
- **Official 192 Flat Mapping:** Block A (50), Block B (50), Block C (46), and Block D (46) with official floor and unit numbering (e.g., A-101 to A-1302).
- **Atomic Payment Processing:** Uses atomic `prisma.$transaction` handling multi-month bill allocations and automatic credit balance rollover.
- **Dignified Account Categorization:** Non-stigmatizing statuses (**"Unpaid"** and **"Overdue"**) instead of legacy defaulter labels.
- **Monthly Collection Analytics:** Collection percentages, block-by-block comparison, quick search, and one-click CSV export.

### 4. Community & Resident Services
- **Festival Funds & Celebrations:** Budget targets, voluntary and mandatory contribution tracking, celebration schedules, and expense reports.
- **Donation Management:** Public, anonymous, or member-only visibility with instantaneous 80G/society receipt numbers.
- **Complaints & Maintenance Requests:** Resident ticket submission, priority levels, assignment, and status timeline.
- **Notices, Rules & Bylaws:** Digital notice board and downloadable society documentation.

### 5. Modern Design System & Dark Mode
- Full light and dark mode support with instant zero-flash theme persistence via inline hydration script.
- Responsive design tailored for desktops, tablets, and smartphones.

---

## 🛠 Tech Stack

- **Framework:** Next.js (App Router, Turbopack, Server Actions)
- **Frontend:** React 19, Tailwind CSS, Lucide Icons, Radix UI
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** NextAuth.js v5 (Session-based, Role-Based Access Control)
- **Validation & Security:** Zod, Bcrypt.js, RBAC permissions matrix

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+ or 20+
- PostgreSQL database

### 2. Environment Setup
Copy the example environment configuration:
```bash
cp .env.example .env
```
Update your `.env` file with your database connection string and secret key:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/shagunsaral207"
AUTH_SECRET="your-generated-secure-random-secret"
AUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_NAME="Shagun Saral 207"
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Database Setup & Seeding
Push the Prisma schema to your PostgreSQL database and seed the default 192 flats, blocks, committee accounts, and rates:
```bash
npx prisma db push
npx prisma db seed
```

### 5. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 👥 Default Roles & Test Credentials

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@shagunsaral207.com` | `Admin@123` | Full system control, bank reconciliation, flat mapping, audit logs |
| **Committee Member**| `treasurer@shagunsaral207.com` | `Committee@123` | Financial records, payment recording, expense approval, bank statements |
| **Resident** | `resident.a101@shagunsaral207.com` | `Resident@123` | Personal maintenance bills, receipts, complaints, announcements |

---

## 🌿 Git Branches

- `master` — Clean, production-ready release branch.
- `test-local` — Local testing and validation branch.

---

## 📄 License
Internal proprietary portal for **Shagun Saral 207 Co-operative Housing Society, Gandhinagar, Gujarat, India**.
