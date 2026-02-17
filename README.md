# raidinsight

Prerequisites

Node.js v18+
A WarcraftLogs account with API access
A Turso database

Getting Started
1. Clone the repository
git clone https://github.com/williamsoulan/raid-insight.git
cd raid-insight

2. Install dependencies
npm install

3. Configure environment variables
Create a .env file at the root of the project:

CLIENT_ID=your_warcraftlogs_client_id
CLIENT_SECRET=your_warcraftlogs_client_secret
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your_turso_auth_token

WarcraftLogs credentials: Create a client at https://www.warcraftlogs.com/api/clients
Turso credentials: Available in your Turso dashboard after creating a database.

4. Start the server
npm start

The app will be available at http://localhost:3000.