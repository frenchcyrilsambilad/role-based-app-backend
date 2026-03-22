// server.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'your-very-secure-secret'; // In production, use environment variables!

// Enable CORS for all origins (development only)
app.use(cors({ origin: '*' }));

// Middleware to parse JSON
app.use(express.json());

// ==================== 🗄️ IN-MEMORY DATABASE ====================
let users = [
    {
        id: 1,
        firstName: 'Admin',
        lastName: 'User',
        email: 'admin@example.com',
        password: '',
        role: 'Admin',
        verified: true
    },
    {
        id: 2,
        firstName: 'Regular',
        lastName: 'User',
        email: 'user@example.com',
        password: '',
        role: 'User',
        verified: true
    }
];

// Pre-hash passwords on startup
users[0].password = bcrypt.hashSync('Password123!', 10);
users[1].password = bcrypt.hashSync('user123', 10);


// ==================== 🔑 AUTH ROUTES ====================

// POST /api/register
app.post('/api/register', async (req, res) => {
    const { firstName, lastName, email, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if email already exists
    const existing = users.find(u => u.email === email);
    if (existing) {
        return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = {
        id: users.length + 1,
        firstName,
        lastName,
        email,
        password: hashedPassword,
        role: 'User', // Note: In real apps, role should NOT be set by client!
        verified: true // Auto-verify for simplicity
    };

    users.push(newUser);
    res.status(201).json({ message: 'User registered successfully', email, role: newUser.role });
});

// POST /api/login
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    const user = users.find(u => u.email === email);
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.verified) {
        return res.status(403).json({ error: 'Account not verified' });
    }

    // Generate JWT token
    const token = jwt.sign(
        {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role
        },
        SECRET_KEY,
        { expiresIn: '1h' }
    );

    res.json({
        token,
        user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role
        }
    });
});

// 👤 PROTECTED ROUTE: Get user profile
app.get('/api/profile', authenticateToken, (req, res) => {
    const user = users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({
        user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
            verified: user.verified
        }
    });
});

// 🛡️ ROLE-BASED PROTECTED ROUTE: Admin only
app.get('/api/admin/dashboard', authenticateToken, authorizeRole('Admin'), (req, res) => {
    res.json({ message: 'Welcome to admin dashboard!', data: 'Secret admin info' });
});

// 🌐 PUBLIC ROUTE: Guest content
app.get('/api/content/guest', (req, res) => {
    res.json({ message: 'Public content for all visitors' });
});

// 🏠 ROOT ROUTE
app.get('/', (req, res) => {
    res.json({ message: '✅ Backend is running!', status: 'ok' });
});


// ==================== ⚙️ MIDDLEWARE ====================

// Token authentication
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token' });
        req.user = user;
        next();
    });
}

// Role authorization
function authorizeRole(role) {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).json({ error: 'Access denied: insufficient permissions' });
        }
        next();
    };
}


// ==================== 🚀 START SERVER ====================
app.listen(PORT, () => {
    console.log(`✅ Backend running on http://localhost:${PORT}`);
    console.log(`👤 Try logging in with:`);
    console.log(`   - Admin: email=admin@example.com, password=Password123!`);
    console.log(`   - User:  email=user@example.com,  password=user123`);
});