# Raid Insight

## Prerequisites

- Node.js v18+
- A [WarcraftLogs](https://www.warcraftlogs.com/) account with API access
- A [Turso](https://turso.tech/) database

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/williamsoulan/raid-insight.git
cd raid-insight
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file at the root of the project:

```env
CLIENT_ID=your_warcraftlogs_client_id
CLIENT_SECRET=your_warcraftlogs_client_secret
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your_turso_auth_token
```

- **WarcraftLogs credentials:** Create a client at [https://www.warcraftlogs.com/api/clients](https://www.warcraftlogs.com/api/clients)
- **Turso credentials:** Available in your Turso dashboard after creating a database.

### 4. Start the server

```bash
npm start
```

The app will be available at `http://localhost:3000`.

> Database tables are created automatically on first launch.