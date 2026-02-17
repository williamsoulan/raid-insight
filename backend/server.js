import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";
import path from "path";
import db, { userQueries, reportQueries } from "./database/db.js";

// Fix : Turso retourne des BigInt non sérialisables en JSON
BigInt.prototype.toJSON = function() {
    return Number(this);
};

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = process.cwd();

app.use(express.json());
app.use(express.static(path.join(ROOT, "public")));

// ============================================
// ROUTES HTML
// ============================================

app.get("/", (req, res) => {
    res.sendFile(path.join(ROOT, "views", "index.html"));
});

app.get("/import", (req, res) => {
    res.sendFile(path.join(ROOT, "views/import.html"));
});

app.get("/reports/:code", (req, res) => {
    const code = req.params.code;

    // Validation : codes WCL = 16 caractères alphanumériques
    if (!/^[A-Za-z0-9]{16}$/.test(code)) {
        return res.status(404).send("Invalid report code");
    }

    res.sendFile(path.join(ROOT, "views/data.html"));
});


// ============================================
// OAUTH AUTHENTICATION
// ============================================

// Cache du token OAuth (évite les requêtes répétées, token valide ~1h)
let cachedToken = null;
let tokenExpiry = 0;

async function getAccessToken() {
    if (cachedToken && Date.now() < tokenExpiry) {
        return cachedToken;
    }

    const response = await fetch("https://www.warcraftlogs.com/oauth/token", {
        method: "POST",
        headers: {
            "Authorization":
                "Basic " +
                Buffer.from(`${process.env.CLIENT_ID}:${process.env.CLIENT_SECRET}`).toString("base64"),
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
    });

    const json = await response.json();

    if (!response.ok || json.error) {
        throw new Error("OAuth token request failed");
    }

    cachedToken = json.access_token;
    tokenExpiry = Date.now() + json.expires_in * 1000;

    return cachedToken;
}


// ============================================
// DATA PROCESSING
// ============================================

// Classes jouables WoW (filtre les PNJ : boss, adds, totems)
const WOW_CLASSES = new Set([
    "Warrior", "Paladin", "Hunter", "Rogue", "Priest",
    "DeathKnight", "Shaman", "Mage", "Warlock", "Monk",
    "Druid"
]);

function processWCLData(reportCode, apiData) {
    const report = apiData?.reportData?.report;
    const entries = report?.table?.data?.entries;

    if (!entries || !Array.isArray(entries)) {
        throw new Error("Invalid data structure from WCL API");
    }

    const players = entries
        .filter(entry => WOW_CLASSES.has(entry.type))
        .map(entry => ({
        name: entry.name,
        class: entry.type,
        totalDamage: entry.total
        }));

    return {
        reportCode,
        title: report?.title || 'No Title',
        startTime: report?.startTime || 0,
        endTime: report?.endTime || 0,
        zoneName: report?.zone?.name || 'Unknown',
        players
    };
}


// ============================================
// API ROUTE
// ============================================

const API_BASE_URL = "https://classic.warcraftlogs.com/api/v2/client";

const DAMAGE_QUERY = `
    query($code: String!) {
        reportData {
            report(code: $code) {
            title
            startTime
            endTime
            zone {
                name
            }
            table(dataType: DamageDone, fightIDs: [0])
            }
        }
    }
`;

app.get("/api/data/:code", async (req, res) => {
    const { code } = req.params;

    if (!/^[A-Za-z0-9]{16}$/.test(code)) {
        return res.status(400).json({ 
            error: "Invalid report code format" 
        });
    }

    try {
        const access_token = await getAccessToken();

        const response = await fetch(API_BASE_URL, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${access_token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                query: DAMAGE_QUERY,
                variables: { code }
            }),
        });

        const data = await response.json();

        if (data.errors) {
            return res.status(400).json({ error: data.errors });
        }

        const processed = processWCLData(code, data.data);

        // Sauvegarde automatique
        const userId = 1;

        try {
            const existing = await reportQueries.findByUserAndCode(userId, code);
            
            if (!existing) {
                await reportQueries.create(
                    userId,
                    code,
                    processed.title,
                    processed.startTime,
                    processed.endTime,
                    processed.zoneName
                );
                
                console.log(`Auto-saved report ${code} for user ${userId}`);
            }
        } catch (saveError) {
            console.error('Auto-save failed:', saveError);
        }

        return res.json(processed);

    } catch (error) {
        return res.status(500).json({ 
            error: "Server error", 
            details: error.message 
        });
    }
});

// ============================================
// CRUD ROUTES
// ============================================

app.post("/api/reports", async (req, res) => {
    let { reportCode, title, startTime, endTime, zoneName } = req.body;
    
    const userId = 1; // Hardcodé pour la démo

    if (!reportCode || typeof reportCode !== 'string') {
        return res.status(400).json({ 
            error: "Missing or invalid reportCode" 
        });
    }

    reportCode = reportCode.trim();

    if (!/^[A-Za-z0-9]{16}$/.test(reportCode)) {
        return res.status(400).json({ 
            error: "reportCode must be exactly 16 alphanumeric characters" 
        });
    }

    if (title) {
        if (typeof title !== 'string') {
            return res.status(400).json({ error: "title must be a string" });
        }
        title = title.trim();
        if (title.length > 200) {
            return res.status(400).json({ error: "title must be less than 200 characters" });
        }
    }

    if (zoneName) {
        if (typeof zoneName !== 'string') {
            return res.status(400).json({ error: "zoneName must be a string" });
        }
        zoneName = zoneName.trim();
        if (zoneName.length > 100) {
            return res.status(400).json({ error: "zoneName must be less than 100 characters" });
        }
    }

    if (startTime !== null && startTime !== undefined) {
        if (!Number.isInteger(startTime) || startTime < 0) {
            return res.status(400).json({ error: "startTime must be a positive integer" });
        }
    }

    if (endTime !== null && endTime !== undefined) {
        if (!Number.isInteger(endTime) || endTime < 0) {
            return res.status(400).json({ error: "endTime must be a positive integer" });
        }
    }

    try {
        // Vérification doublon
        const existing = await reportQueries.findByUserAndCode(userId, reportCode);
        
        if (existing) {
            return res.status(409).json({ 
                error: "Report already saved",
                report: existing
            });
        }

        // Insertion avec valeurs par défaut
        const result = await reportQueries.create(
            userId,
            reportCode,
            title || 'No Title',
            startTime || 0,
            endTime || 0,
            zoneName || 'Unknown'
        );

        const reportId = Number(result.lastInsertRowid);

        res.status(201).json({
            success: true,
            message: "Report saved successfully",
            reportId: reportId
        });

    } catch (error) {
        console.error("Error saving report:", error);
        res.status(500).json({ 
            error: "Failed to save report",
            details: error.message 
        });
    }
});


app.get("/api/reports", async (req, res) => {
    const userId = 1;

    try {
        const reports = await reportQueries.findByUser(userId);

        res.json({
            success: true,
            count: reports.length,
            reports: reports
        });

    } catch (error) {
        console.error("Error fetching reports:", error);
        res.status(500).json({ 
            error: "Failed to fetch reports",
            details: error.message 
        });
    }
});


app.delete("/api/reports/:reportId", async (req, res) => {
    const { reportId } = req.params;
    const userId = 1;

    if (!reportId || !/^\d+$/.test(reportId)) {
        return res.status(400).json({ 
            error: "Invalid reportId format" 
        });
    }

    try {
        // Vérification ownership (sécurité)
        const report = await reportQueries.checkOwnership(reportId, userId);

        if (!report) {
            return res.status(404).json({ 
                error: "Report not found or access denied" 
            });
        }

        await reportQueries.delete(reportId, userId);

        res.json({
            success: true,
            message: "Report deleted successfully"
        });

    } catch (error) {
        console.error("Error deleting report:", error);
        res.status(500).json({ 
            error: "Failed to delete report",
            details: error.message 
        });
    }
});

// ============================================
// SERVER START
// ============================================

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});