const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');

const app = express();
const PORT = process.env.PORT || 3000;

// Master Credentials from Environment Variables
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';

// Data Storage Paths
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Ensure data directory and users.json exist
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([]));
}

// Data Storage (In-memory for donations)
let allDonations = [];
let lastSentIndex = 0;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'super-secret-key-roblox-donations',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// --- User Management Helpers ---
const loadUsers = () => {
    try {
        const data = fs.readFileSync(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error("Error reading users file:", err);
        return [];
    }
};

const saveUsers = (users) => {
    try {
        fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
    } catch (err) {
        console.error("Error writing users file:", err);
    }
};

// --- Authentication Middleware ---
const requireLogin = (req, res, next) => {
    if (req.session && req.session.loggedIn) {
        next();
    } else {
        res.redirect('/login');
    }
};

// ==========================================
// 1. WEBHOOK ENDPOINT
// ==========================================
app.post('/webhook', (req, res) => {
    console.log('='.repeat(60));
    console.log('[WEBHOOK] Donation received!');
    
    const donatorName = req.body.name || req.body.donator_name || 'Donatur';
    const amount = req.body.amount || 0;
    const message = req.body.message || '';

    console.log('[WEBHOOK] Name:', donatorName);
    console.log('[WEBHOOK] Amount:', amount);
    console.log('[WEBHOOK] Message:', message);

    allDonations.push({
        id: Date.now().toString(),
        name: donatorName,
        amount: parseInt(amount, 10),
        message: message,
        timestamp: new Date().toISOString(),
        sent: false
    });

    console.log('[WEBHOOK] Total donations in queue:', allDonations.length);
    console.log('='.repeat(60));
    res.json({ success: true });
});

// ==========================================
// 2. ROBLOX POLLING ENDPOINT
// ==========================================
app.get('/check-donations', (req, res) => {
    if (lastSentIndex < allDonations.length) {
        const donation = allDonations[lastSentIndex];
        donation.sent = true;
        lastSentIndex++;
        
        console.log('[CHECK] ✅ Sending donation #' + lastSentIndex + ' from ' + donation.name);
        res.json({
            hasNewDonation: true,
            donatorName: donation.name,
            amount: donation.amount,
            message: donation.message
        });
    } else {
        res.json({ hasNewDonation: false });
    }
});

// ==========================================
// 3. ADMIN DASHBOARD & AUTH ROUTING
// ==========================================

app.get('/login', (req, res) => {
    if (req.session.loggedIn) {
        return res.redirect('/admin');
    }
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    
    // 1. Check Master Admin (ENV variables)
    if (username === ADMIN_USER && password === ADMIN_PASS) {
        req.session.loggedIn = true;
        req.session.username = username;
        req.session.isMaster = true;
        return res.redirect('/admin');
    }

    // 2. Check JSON File Users
    const users = loadUsers();
    const user = users.find(u => u.username === username);
    
    if (user && await bcrypt.compare(password, user.passwordHash)) {
        req.session.loggedIn = true;
        req.session.username = username;
        req.session.isMaster = false;
        return res.redirect('/admin');
    }

    // Auth failed
    res.redirect('/login?error=1');
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get('/admin', requireLogin, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Settings Page
app.get('/settings', requireLogin, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'settings.html'));
});

// API config for frontend to know user identity
app.get('/api/admin/me', requireLogin, (req, res) => {
    res.json({
        username: req.session.username,
        isMaster: req.session.isMaster
    });
});

app.get('/api/admin/data', requireLogin, (req, res) => {
    res.json({
        totalDonations: allDonations.length,
        totalAmount: allDonations.reduce((sum, d) => sum + d.amount, 0),
        unsentCount: allDonations.length - lastSentIndex,
        donations: [...allDonations].reverse()
    });
});

// ==========================================
// 4. SETTINGS API
// ==========================================

// Add New Admin (Only Master Admin allowed to keep it simple, or anyone can? Let's say all admins)
app.post('/api/admin/add-user', requireLogin, async (req, res) => {
    const { username, password, confirmPassword } = req.body;

    if (!username || !password || password !== confirmPassword) {
        return res.status(400).json({ success: false, message: "Data tidak valid atau password tidak cocok." });
    }

    if (username === ADMIN_USER) {
        return res.status(400).json({ success: false, message: "Username ini milik Master Admin dan dilindungi." });
    }

    const users = loadUsers();
    if (users.find(u => u.username === username)) {
        return res.status(400).json({ success: false, message: "Username sudah digunakan." });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 10);
        users.push({
            username: username,
            passwordHash: passwordHash,
            createdAt: new Date().toISOString()
        });
        saveUsers(users);
        res.json({ success: true, message: "Admin berhasil ditambahkan!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Terjadi kesalahan server." });
    }
});

// Change Password
app.post('/api/admin/change-password', requireLogin, async (req, res) => {
    const { oldPassword, newPassword, confirmPassword } = req.body;
    const currentUser = req.session.username;

    if (req.session.isMaster) {
        return res.status(403).json({ success: false, message: "Password Master Admin hanya bisa diubah melalui Environment Variables Railway." });
    }

    if (!oldPassword || !newPassword || newPassword !== confirmPassword) {
        return res.status(400).json({ success: false, message: "Data tidak valid atau konfirmasi password baru tidak cocok." });
    }

    const users = loadUsers();
    const userIndex = users.findIndex(u => u.username === currentUser);

    if (userIndex === -1) {
        return res.status(404).json({ success: false, message: "User tidak ditemukan." });
    }

    const user = users[userIndex];
    const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);

    if (!isMatch) {
        return res.status(400).json({ success: false, message: "Password lama salah." });
    }

    try {
        user.passwordHash = await bcrypt.hash(newPassword, 10);
        saveUsers(users);
        res.json({ success: true, message: "Password berhasil diubah!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Terjadi kesalahan server." });
    }
});


// Redirect root to admin
app.get('/', (req, res) => {
    res.redirect('/admin');
});

// ==========================================
// START SERVER
// ==========================================
app.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log(`[SERVER] ✅ Running on port ${PORT}`);
    console.log(`[SERVER] Admin config -> User: ${ADMIN_USER} | Pass: (hidden)`);
    console.log('='.repeat(60));
});
