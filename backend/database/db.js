import { createClient } from '@libsql/client';
import dotenv from 'dotenv';

dotenv.config();

// ============================================
// CONNEXION À TURSO
// ============================================

const db = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
});

console.log('Connected to Turso database');

// ============================================
// INITIALISATION DES TABLES
// ============================================

async function initializeDatabase() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS users (
                id_user INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS reports (
                id_report INTEGER PRIMARY KEY AUTOINCREMENT,
                id_user INTEGER NOT NULL,
                report_code TEXT NOT NULL,
                title TEXT,
                start_time INTEGER,
                end_time INTEGER,
                zone_name TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
            )
        `);
    } catch (error) {
        console.error('Error initializing database:', error);
        throw error;
    }
}

// Initialiser au démarrage
await initializeDatabase();

// ============================================
// FONCTIONS UTILITAIRES USERS
// ============================================

export const userQueries = {

    async create(username, email, password) {
        const result = await db.execute({
            sql: 'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
            args: [username, email, password]
        });
        return result;
    },

    async findByUsername(username) {
        const result = await db.execute({
            sql: 'SELECT id_user, username, email, created_at FROM users WHERE username = ?',
            args: [username]
        });
        return result.rows[0] || null;
    },

    async findByEmail(email) {
        const result = await db.execute({
            sql: 'SELECT id_user, username, email, created_at FROM users WHERE email = ?',
            args: [email]
        });
        return result.rows[0] || null;
    },

    async findById(userId) {
        const result = await db.execute({
            sql: 'SELECT id_user, username, email, created_at FROM users WHERE id_user = ?',
            args: [userId]
        });
        return result.rows[0] || null;
    },

    async delete(userId) {
        const result = await db.execute({
            sql: 'DELETE FROM users WHERE id_user = ?',
            args: [userId]
        });
        return result;
    }
};

// ============================================
// FONCTIONS UTILITAIRES REPORTS
// ============================================

export const reportQueries = {

    async create(userId, reportCode, title, startTime, endTime, zoneName) {
        const result = await db.execute({
            sql: 'INSERT INTO reports (id_user, report_code, title, start_time, end_time, zone_name) VALUES (?, ?, ?, ?, ?, ?)',
            args: [userId, reportCode, title, startTime, endTime, zoneName]
        });
        return result;
    },

    async findByUser(userId) {
        const result = await db.execute({
            sql: 'SELECT * FROM reports WHERE id_user = ? ORDER BY created_at DESC',
            args: [userId]
        });
        return result.rows;
    },

    async checkOwnership(reportId, userId) {
        const result = await db.execute({
            sql: 'SELECT id_report FROM reports WHERE id_report = ? AND id_user = ?',
            args: [reportId, userId]
        });
        return result.rows[0] || null;
    },

    async delete(reportId, userId) {
        const result = await db.execute({
            sql: 'DELETE FROM reports WHERE id_report = ? AND id_user = ?',
            args: [reportId, userId]
        });
        return result;
    },

    async findByUserAndCode(userId, reportCode) {
        const result = await db.execute({
            sql: 'SELECT id_report FROM reports WHERE id_user = ? AND report_code = ?',
            args: [userId, reportCode]
        });
        return result.rows[0] || null;
    }
};

export default db;