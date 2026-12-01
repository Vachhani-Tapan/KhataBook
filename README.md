# KhataBook App

A full-featured mobile ledger, billing, and inventory management application built with **React Native**, **Expo**, and **Expo Router**, connected to the **KhataBook Backend** (Node.js, Express, MongoDB Atlas).

---

## Features

### 1. Parties & Digital Khata (Ledger)
- **Customers & Suppliers**: Separate tabs with live **"You will give"** and **"You will get"** totals.
- **Party Ledger (`/party/[id]`)**:
  - Track **You Gave** and **You Got** entries with running balances (`Bal. ₹ X`).
  - One-tap **Call**, **SMS**, and **WhatsApp** payment reminders.
  - Contact import directly from phonebook (`expo-contacts`).
- **Party Statement & PDF Report (`/party/[id]/report`)**:
  - Filter entries by **All**, **Gave**, or **Got** and search by note/date.
  - Formal **Statement PDF Preview** with Opening Balance, Total Debit/Credit, Net Balance (`Dr`/`Cr`), and Share support.

### 2. Billing, Invoices & Expenses
- **Bills Dashboard (`/(tabs)/bills`)**:
  - Live summary cards for **Monthly Sales**, **Monthly Purchases**, **Today's IN**, and **Today's OUT**.
  - Filterable tabs for **Sale**, **Purchase**, and **Expense** with status indicators (`Unpaid`, `Fully Paid`, `Cash`, `Partial`).
- **Create Bill (`/add-bill`)**:
  - Supports **Cash**, **Online**, and **Unpaid** payment modes.
  - Interactive **Add Items to Invoice** modal with product search, thumbnails, stock display, and quick item creation.
- **Invoice Viewer (`/invoice/[id]`)**:
  - Switch between **Basic (A4)** (with GST/discount table and **Total Amount in Words**), **Thermal (2 Inch)** receipt slip, and **Premium** templates.
  - Share invoices directly on WhatsApp.

### 3. Inventory & Reports
- **Items Management (`/(tabs)/items`, `/add-item`)**:
  - Track sale price, purchase price, current stock, units, low-stock alerts, and item photos stored in MongoDB Atlas.
  - Quick **+ IN** and **− OUT** stock adjustments and sorting (Alphabetical, High/Low Stock).
- **Business Reports (`/reports`)**:
  - **Stock Summary Report** (`/reports/stock-summary`)
  - **Low Stock Summary Report** (`/reports/low-stock`)
  - **Profit & Loss Report** (`/reports/profit-loss`)

### 4. Business Profile, SMS & Payment QR Settings
- **Book Profile (`/book-profile`)**: Manage shop/business name (initialized from registration), address, category, type, and profile photo (`expo-image-picker`).
- **SMS Settings (`/sms-settings`)**:
  - Choose sender mode (**My Number** or **Khatabook SMS**) and SIM card.
  - Customize the SMS reminder template with dynamic variables (`{amount}`, `{balance}`, `{date}`, `{businessName}`, `{partyName}`) and live preview.
- **Payment Settings (`/payment-settings`)**:
  - Upload your store's **UPI Payment QR Code** from the gallery.
  - Automatic QR code validation using `expo-camera` (`scanFromURLAsync`) — rejects non-QR images with a **"No QR Found"** alert.
  - Stored in MongoDB Atlas and automatically included as a payment link in SMS/WhatsApp reminders.

---

## Tech Stack

- **Framework**: React Native `0.88.1` with Expo `~58.0.26`
- **Routing**: Expo Router `~58.0.32` (file-based routing)
- **Icons & UI**: `@expo/vector-icons`, `react-native-safe-area-context`
- **Device & Media**: `expo-camera`, `expo-contacts`, `expo-image-picker`, `expo-linking`, `expo-secure-store`

---

## Backend Architecture & File Flow

> **Tip (Zoom In / Zoom Out):** When viewing this `README.md` on GitHub (or VS Code with a Mermaid preview extension), use the built-in **Zoom In (`+`)**, **Zoom Out (`-`)**, and **Pan** controls in the corner of the diagram below to explore the full file flow.

```mermaid
flowchart TB
    subgraph Client["📱 Frontend (KhataBook-App)"]
        APP["Expo Router Screens\n(parties, bills, items, more, reports)"]
        API["src/api.js & src/config.js\n(apiGet, apiPost, apiPut, apiDelete, apiUpload)"]
        APP --> API
    end

    subgraph Entry["🚀 Server Entry & Config (KhataBook-Backend/src)"]
        SRV["server.js\n(dotenv + app.listen)"]
        DB["config/db.js\n(mongoose.connect)"]
        APPJS["app.js\n(cors, express.json, route mounting, error handler)"]
        SRV --> DB
        SRV --> APPJS
    end

    API -->|"HTTP/HTTPS + JWT Bearer Token"| APPJS

    subgraph Middleware["🛡️ Middleware"]
        AUTHMW["middleware/auth.js\n(protect: JWT verify -> req.user)"]
        UPMW["middleware/upload.js\n(multer memoryStorage, 5MB image limit)"]
    end

    subgraph Routes["🛣️ Routes (src/routes)"]
        RA["authRoutes.js\n/api/auth/*"]
        RP["partyRoutes.js\n/api/parties/*"]
        RB["billRoutes.js\n/api/bills/*"]
        RI["itemRoutes.js\n/api/items/*"]
        RE["expenseRoutes.js\n/api/expenses/*"]
        RR["reportRoutes.js\n/api/reports/*"]
        RU["uploadRoutes.js\n/api/upload"]
        RIM["imageRoutes.js\n/api/images/:id"]
    end

    APPJS --> RA & RP & RB & RI & RE & RR & RU & RIM
    RA --> AUTHMW
    RP & RB & RI & RE & RR --> AUTHMW
    RU --> AUTHMW --> UPMW

    subgraph Controllers["⚙️ Controllers & Validators"]
        CA["authController.js\n+ authValidators.js"]
        CP["partyController.js"]
        CT["transactionController.js"]
        CB["billController.js\n+ billValidator.js"]
        CI["itemController.js"]
        CE["expenseController.js"]
        CR["reportController.js"]
        CU["uploadController.js\n(uploadImage & getImage)"]
    end

    RA --> CA
    RP --> CP
    RP --> CT
    RB --> CB
    RI --> CI
    RE --> CE
    RR --> CR
    RU --> CU
    RIM --> CU

    subgraph Models["🗄️ Mongoose Models & MongoDB Atlas"]
        MU[("User\n(profile, smsTemplate, paymentQrCode)")]
        MP[("Party\n(customer / supplier balance)")]
        MT[("Transaction\n(gave / got entries)")]
        MB[("Bill\n(sale / purchase, cash/online/unpaid)")]
        MI[("Item\n(stock, prices, photo URL)")]
        ME[("Expense\n(category, amount)")]
        MIM[("Image\n(binary buffer + contentType)")]
        ATLAS[("☁️ MongoDB Atlas")]
    end

    CA --> MU
    CP --> MP
    CT --> MT & MP
    CB --> MB & MP & MI
    CI --> MI
    CE --> ME
    CR --> MI & MB
    CU --> MIM

    MU & MP & MT & MB & MI & ME & MIM --> ATLAS
```

### Backend Folder Structure (`KhataBook-Backend/src`)

```text
KhataBook-Backend/src/
├── server.js                     # Loads .env, connects DB, starts HTTP server
├── app.js                        # Express app, CORS, JSON parser, route mounting
├── config/
│   └── db.js                     # MongoDB Atlas connection via Mongoose
├── middleware/
│   ├── auth.js                   # JWT Bearer token verification (protect)
│   └── upload.js                 # Multer memoryStorage image filter (max 5MB)
├── schemas/
│   ├── authValidators.js         # Zod schemas for register & login
│   └── billValidator.js          # Zod schema for bills (cash / online / unpaid)
├── routes/
│   ├── authRoutes.js             # /api/auth
│   ├── partyRoutes.js            # /api/parties & /:id/transactions
│   ├── billRoutes.js             # /api/bills
│   ├── itemRoutes.js             # /api/items
│   ├── expenseRoutes.js          # /api/expenses
│   ├── reportRoutes.js           # /api/reports
│   ├── uploadRoutes.js           # /api/upload
│   └── imageRoutes.js            # /api/images/:id
├── controllers/
│   ├── authController.js         # Register, login, get/update profile
│   ├── partyController.js        # Party CRUD & summary
│   ├── transactionController.js  # Ledger gave/got entries
│   ├── billController.js         # Bills CRUD, summary & SMS/QR reminder builder
│   ├── itemController.js         # Item CRUD & stock +IN/-OUT adjustments
│   ├── expenseController.js      # Expense CRUD
│   ├── reportController.js       # Stock summary & Profit/Loss aggregations
│   └── uploadController.js       # Stores & serves binary images from MongoDB Atlas
└── models/
    ├── User.js
    ├── Party.js
    ├── Transaction.js
    ├── Bill.js
    ├── Item.js
    ├── Expense.js
    └── Image.js
```

### API Endpoints Overview

| Base Route | Auth Required | Purpose |
| :--- | :---: | :--- |
| `/api/health` | No | Server health check |
| `/api/auth` | Partial | `POST /register`, `POST /login`, `GET/PUT /profile` |
| `/api/parties` | Yes | Party CRUD & `/:id/transactions` ledger entries |
| `/api/bills` | Yes | Sale/Purchase bills, `/summary`, `/next-number`, `/:id/reminder` |
| `/api/items` | Yes | Inventory CRUD & `/:id/stock` adjustments |
| `/api/expenses` | Yes | Business expense tracking & `/next-number` |
| `/api/reports` | Yes | `/stock-summary` and `/profit-loss` |
| `/api/upload` | Yes | Upload image buffer to MongoDB Atlas (`Image` collection) |
| `/api/images/:id` | No | Publicly serve stored images (item photos, profile photo, UPI QR) |

---

## Project Structure

```text
KhataBook-App/
├── app.json
├── package.json
└── src/
    ├── api.js                  # Authenticated fetch & multipart upload helpers
    ├── config.js               # Auto-detected local API URL & production Render fallback
    ├── storage.js              # SecureStore token & shopName persistence
    ├── pickedContact.js        # Temporary state for contact picker
    ├── whatsappHelper.js       # Direct WhatsApp, SMS (smsto:), and template builders
    ├── components/
    │   └── ReportShell.jsx     # Shared period selector & layout for reports
    └── app/
        ├── _layout.tsx         # Root Stack navigator
        ├── index.jsx           # Auth redirect (/parties or /login)
        ├── login.jsx           # Login screen
        ├── register.jsx        # Registration screen (captures store name)
        ├── (tabs)/
        │   ├── _layout.jsx     # Bottom tab bar (Parties, Bills, Items, More)
        │   ├── parties.jsx     # Customers & Suppliers list
        │   ├── bills.jsx       # Sales, Purchases & Expenses dashboard
        │   ├── items.jsx       # Inventory list
        │   └── more.jsx        # Business overview, 2x2 quick grid & settings
        ├── party/[id]/
        │   ├── index.jsx       # Party ledger & transactions
        │   └── report.jsx      # Party statement & PDF preview
        ├── invoice/[id].jsx    # Thermal, Basic A4 & Premium invoice viewer
        ├── payment-in/[id].jsx # Payment receipt screen
        ├── add-party.jsx       # Create customer/supplier
        ├── add-bill.jsx        # Create sale/purchase bill
        ├── add-expense.jsx     # Record business expense
        ├── add-item.jsx        # Add/edit inventory item
        ├── pick-contact.jsx    # Device contacts picker
        ├── book-profile.jsx    # Edit business profile & photo
        ├── sms-settings.jsx    # Configure & edit SMS reminder template
        ├── payment-settings.jsx# Upload & validate UPI Payment QR Code
        └── reports/
            ├── index.jsx       # Reports menu
            ├── stock-summary.jsx
            ├── low-stock.jsx
            └── profit-loss.jsx
```

---

## Getting Started

### Prerequisites
- **Node.js** (v18+ recommended)
- **Expo Go** app on Android/iOS (or Android Studio / Xcode emulator)
- Running instance of **KhataBook-Backend** (local on port `5000` or deployed on Render)

### Installation

```bash
cd KhataBook-App
npm install
```

### Running the App

```bash
# Start Expo development server
npm start

# Or launch directly on Android / iOS / Web
npm run android
npm run ios
npm run web
```

### Backend Configuration (`src/config.js`)
- **Development**: Automatically uses your machine's local IP (`http://<your-ip>:5000/api`) via `Constants.expoConfig?.hostUri`.
- **Production / Standalone APK**: Falls back to `https://khatabook-backend-h65l.onrender.com/api`.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Start the Expo Metro bundler |
| `npm run android` | Start and open on Android emulator/device |
| `npm run ios` | Start and open on iOS simulator |
| `npm run web` | Start in web browser |
| `npm run lint` | Run `expo lint` |
