# FORME MENS — Premium Men's Fashion Store

A React + Vite storefront with an Express + MongoDB API.

## Included in this reviewed build

- Premium responsive storefront, category collections and product search.
- Product listing filters for category, size, colour and maximum price; sorting by newest, price and name.
- Product detail gallery with click-to-zoom, size selection, stock display and customer reviews.
- Persistent browser cart and wishlist.
- Customer registration/login with JWT (email + password).
- Checkout with Cashfree payment-session creation and server-side payment verification.
- Cash on Delivery order placement.
- Customer account order history, order status, eligible unpaid-order cancellation, return request workflow and browser print-to-PDF invoice.
- Admin dashboard for product management, product image upload, stock, homepage settings and order status; return requests can be reviewed by admin.
- Environment examples; real secrets are not included in this archive.

## Requirements

- Node.js 18 or newer (Node 20+ recommended)
- MongoDB local instance or MongoDB Atlas database
- Cashfree merchant account and keys to accept online payments

## Run locally

### 1. Backend

Open a terminal in the project folder:

```bash
cd backend
```

Copy `.env.example` to `.env`, then set a real MongoDB URI and unique secrets:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/forme_store
JWT_SECRET=use-a-long-random-secret
ADMIN_KEY=use-a-different-long-random-secret
CLIENT_URL=http://localhost:5173
CASHFREE_APP_ID=
CASHFREE_SECRET_KEY=
CASHFREE_ENV=sandbox
```

Install and start:

```bash
npm install
npm run dev
```

API health check: `http://localhost:5000/api/health`

### 2. Frontend

Open a second terminal:

```bash
cd frontend
```

Copy `.env.example` to `.env` (default API URL is `http://localhost:5000/api`), then run:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Admin

Open `http://localhost:5173/admin` and enter the `ADMIN_KEY` value from `backend/.env`.

### 4. Demo products

`backend/seed.js` clears the current Product collection before inserting demo products. Run `npm run seed` only on a fresh/demo database. Do not run it against a database containing real catalogue data.

## Important integration and launch checklist

This is a reviewed development build, not a production launch certification.

- Cashfree online payments require valid merchant keys; keep `CASHFREE_ENV=sandbox` for testing and switch to production only after merchant approval and HTTPS deployment.
- Email OTP/verification, password reset emails, order confirmation emails and shipping notifications still require an SMTP/email provider and implementation/configuration.
- Coupon application and server-side discount accounting, editable customer profile/address book, downloadable tax invoice generation, full sales-report exports and automated refund settlement are not included yet.
- Return requests can be submitted after delivery within the configured 7-day window. Admin must review the request; refunds are not automatically issued by this app.
- Return/cancellation policies, shipping charges, GST/tax details, business contact information and legal pages must be confirmed by the store owner before launch.
- Replace demo product images and text with your own licensed product photography and accurate product information.
- Rotate any credentials that were ever present in the original uploaded ZIP. This reviewed archive intentionally excludes the original `.env` file and all `node_modules` folders.

## Validation performed

- JSX syntax parsing passed for the main storefront, admin and checkout components.
- Node syntax checks passed for the edited Express server, routes and models.
- A full Vite production build could not be completed in this environment because the uploaded `node_modules` archive is missing Rollup's Linux optional native package. Run `npm install` (or `npm ci`) locally before `npm run build`.
