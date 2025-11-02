const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|gif/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype && extname) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed!'));
    }
});

// Initialize SQLite Database
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log('Connected to SQLite database');
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.serialize(() => {
        // Couples table
        db.run(`CREATE TABLE IF NOT EXISTS couples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            couple_name TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Users table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            couple_id INTEGER NOT NULL,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            profile_picture TEXT,
            partner_number INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE
        )`);

        // Memories table
        db.run(`CREATE TABLE IF NOT EXISTS memories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            couple_id INTEGER NOT NULL,
            memory_date DATE NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (couple_id) REFERENCES couples(id) ON DELETE CASCADE
        )`);

        // Memory entries table
        db.run(`CREATE TABLE IF NOT EXISTS memory_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            memory_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            images TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`);

        console.log('Database tables initialized');
    });
}

// API Routes

// Signup
app.post('/api/signup', (req, res) => {
    console.log('POST /api/signup - Request body:', req.body);
    
    const { coupleName, username1, email1, password1, username2, email2, password2 } = req.body;

    if (!coupleName || !username1 || !email1 || !password1 || !username2 || !email2 || !password2) {
        console.log('Missing required fields for signup');
        return res.status(400).json({ error: 'All fields are required' });
    }

    db.run('INSERT INTO couples (couple_name) VALUES (?)', [coupleName], function(err) {
        if (err) {
            console.error('Error creating couple:', err);
            return res.status(500).json({ error: 'Error creating couple' });
        }

        const coupleId = this.lastID;
        console.log('Couple created with ID:', coupleId);

        const insertUser1 = new Promise((resolve, reject) => {
            db.run(
                'INSERT INTO users (couple_id, username, email, password, partner_number) VALUES (?, ?, ?, ?, ?)',
                [coupleId, username1, email1, password1, 1],
                (err) => err ? reject(err) : resolve()
            );
        });

        const insertUser2 = new Promise((resolve, reject) => {
            db.run(
                'INSERT INTO users (couple_id, username, email, password, partner_number) VALUES (?, ?, ?, ?, ?)',
                [coupleId, username2, email2, password2, 2],
                (err) => err ? reject(err) : resolve()
            );
        });

        Promise.all([insertUser1, insertUser2])
            .then(() => {
                console.log('Both users created successfully');
                res.json({ message: 'Account created successfully!', coupleId });
            })
            .catch((err) => {
                console.error('Error creating users:', err);
                if (err.message.includes('UNIQUE constraint failed')) {
                    res.status(400).json({ error: 'Username or email already exists' });
                } else {
                    res.status(500).json({ error: 'Error creating users' });
                }
            });
    });
});

// Login
app.post('/api/login', (req, res) => {
    console.log('POST /api/login - Request body:', { identifier: req.body.identifier, password: !!req.body.password });
    
    const { identifier, password } = req.body;

    if (!identifier || !password) {
        console.log('Missing identifier or password');
        return res.status(400).json({ error: 'Email/Username and password are required' });
    }

    db.get(
        'SELECT * FROM users WHERE (email = ? OR username = ?) AND password = ?',
        [identifier, identifier, password],
        (err, user) => {
            if (err) {
                console.error('Database error during login:', err);
                return res.status(500).json({ error: 'Database error' });
            }
            if (!user) {
                console.log('User not found or invalid credentials');
                return res.status(401).json({ error: 'Invalid credentials' });
            }

            console.log('User found:', { id: user.id, username: user.username });

            db.get('SELECT * FROM couples WHERE id = ?', [user.couple_id], (err, couple) => {
                if (err) {
                    console.error('Error fetching couple:', err);
                    return res.status(500).json({ error: 'Database error' });
                }

                db.get(
                    'SELECT username FROM users WHERE couple_id = ? AND id != ?',
                    [user.couple_id, user.id],
                    (err, partner) => {
                        if (err) {
                            console.error('Error fetching partner:', err);
                            return res.status(500).json({ error: 'Database error' });
                        }
                        console.log('Login successful for user:', user.username);
                        res.json({
                            message: 'Login successful',
                            user: {
                                id: user.id,
                                username: user.username,
                                email: user.email,
                                coupleId: user.couple_id,
                                coupleName: couple ? couple.couple_name : '',
                                partnerUsername: partner ? partner.username : '',
                                profilePicture: user.profile_picture
                            }
                        });
                    }
                );
            });
        }
    );
});

// Get user profile
app.get('/api/profile/:userId', (req, res) => {
    const userId = req.params.userId;

    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        db.get('SELECT couple_name FROM couples WHERE id = ?', [user.couple_id], (err, couple) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            res.json({
                id: user.id,
                username: user.username,
                email: user.email,
                coupleName: couple ? couple.couple_name : '',
                profilePicture: user.profile_picture
            });
        });
    });
});

// Update profile
app.put('/api/profile/:userId', (req, res) => {
    const userId = req.params.userId;
    const { username, password, coupleName } = req.body;

    db.get('SELECT couple_id FROM users WHERE id = ?', [userId], (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const updates = [];
        const params = [];

        if (username) {
            updates.push('username = ?');
            params.push(username);
        }
        if (password) {
            updates.push('password = ?');
            params.push(password);
        }

        if (updates.length > 0) {
            params.push(userId);
            db.run(
                `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
                params,
                (err) => {
                    if (err) {
                        if (err.message.includes('UNIQUE constraint failed')) {
                            return res.status(400).json({ error: 'Username already exists' });
                        }
                        return res.status(500).json({ error: 'Error updating profile' });
                    }
                    
                    // If only updating user fields and no couple name update
                    if (!coupleName) {
                        res.json({ message: 'Profile updated successfully' });
                    }
                }
            );
        }

        if (coupleName) {
            db.run(
                'UPDATE couples SET couple_name = ? WHERE id = ?',
                [coupleName, user.couple_id],
                (err) => {
                    if (err) {
                        return res.status(500).json({ error: 'Error updating couple name' });
                    }
                    res.json({ message: 'Profile updated successfully' });
                }
            );
        }
    });
});

// Upload profile picture
app.post('/api/profile/:userId/picture', upload.single('profilePicture'), (req, res) => {
    const userId = req.params.userId;

    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const filePath = `/uploads/${req.file.filename}`;

    db.run('UPDATE users SET profile_picture = ? WHERE id = ?', [filePath, userId], (err) => {
        if (err) {
            return res.status(500).json({ error: 'Error updating profile picture' });
        }
        res.json({ message: 'Profile picture updated', filePath });
    });
});

// Get all memories for a couple
app.get('/api/memories/:coupleId', (req, res) => {
    const coupleId = req.params.coupleId;
    console.log(`GET /api/memories/${coupleId} - Fetching memories for couple`);

    db.all(
        `SELECT m.id, m.memory_date, m.created_at,
                GROUP_CONCAT(
                    json_object(
                        'id', me.id,
                        'content', me.content,
                        'images', me.images,
                        'username', u.username,
                        'userId', u.id,
                        'created_at', me.created_at,
                        'updated_at', me.updated_at
                    )
                ) as entries
         FROM memories m
         LEFT JOIN memory_entries me ON m.id = me.memory_id
         LEFT JOIN users u ON me.user_id = u.id
         WHERE m.couple_id = ?
         GROUP BY m.id
         ORDER BY m.memory_date DESC`,
        [coupleId],
        (err, rows) => {
            if (err) {
                console.error('Database error fetching memories:', err);
                return res.status(500).json({ error: 'Error fetching memories' });
            }

            console.log(`Found ${rows.length} memories for couple ${coupleId}`);

            const memories = rows.map(row => {
                let entries = [];
                if (row.entries) {
                    try {
                        entries = JSON.parse(`[${row.entries}]`);
                    } catch (parseError) {
                        console.error('Error parsing entries JSON:', parseError);
                        entries = [];
                    }
                }
                return {
                    id: row.id,
                    memory_date: row.memory_date,
                    created_at: row.created_at,
                    entries: entries
                };
            });

            console.log(`Successfully processed ${memories.length} memories`);
            res.json(memories);
        }
    );
});

// Create memory entry
app.post('/api/memories', upload.array('images', 5), (req, res) => {
    console.log('POST /api/memories - Request body:', req.body);
    console.log('Files uploaded:', req.files ? req.files.length : 0);
    
    const { coupleId, userId, memoryDate, content } = req.body;

    if (!coupleId || !userId || !memoryDate || !content) {
        console.log('Missing required fields:', { coupleId, userId, memoryDate, content: !!content });
        return res.status(400).json({ error: 'All fields are required' });
    }

    const imagePaths = req.files ? req.files.map(file => `/uploads/${file.filename}`).join(',') : '';
    console.log('Image paths:', imagePaths);

    // Check if memory exists for this date
    db.get(
        'SELECT id FROM memories WHERE couple_id = ? AND memory_date = ?',
        [coupleId, memoryDate],
        (err, memory) => {
            if (err) {
                console.error('Database error checking existing memory:', err);
                return res.status(500).json({ error: 'Database error checking existing memory' });
            }

            console.log('Existing memory found:', !!memory);

            if (memory) {
                // Memory exists, add entry to existing memory
                console.log('Adding entry to existing memory:', memory.id);
                db.run(
                    'INSERT INTO memory_entries (memory_id, user_id, content, images) VALUES (?, ?, ?, ?)',
                    [memory.id, userId, content, imagePaths],
                    function(err) {
                        if (err) {
                            console.error('Error creating entry:', err);
                            return res.status(500).json({ error: 'Error creating entry: ' + err.message });
                        }
                        console.log('Entry added successfully, ID:', this.lastID);
                        res.json({ message: 'Memory entry added successfully', entryId: this.lastID });
                    }
                );
            } else {
                // Create new memory
                console.log('Creating new memory for date:', memoryDate);
                db.run(
                    'INSERT INTO memories (couple_id, memory_date) VALUES (?, ?)',
                    [coupleId, memoryDate],
                    function(err) {
                        if (err) {
                            console.error('Error creating memory:', err);
                            return res.status(500).json({ error: 'Error creating memory: ' + err.message });
                        }

                        const memoryId = this.lastID;
                        console.log('New memory created, ID:', memoryId);

                        db.run(
                            'INSERT INTO memory_entries (memory_id, user_id, content, images) VALUES (?, ?, ?, ?)',
                            [memoryId, userId, content, imagePaths],
                            function(err) {
                                if (err) {
                                    console.error('Error creating entry:', err);
                                    return res.status(500).json({ error: 'Error creating entry: ' + err.message });
                                }
                                console.log('Entry created successfully, ID:', this.lastID);
                                res.json({ message: 'Memory created successfully', entryId: this.lastID });
                            }
                        );
                    }
                );
            }
        }
    );
});

// Update memory entry
app.put('/api/memories/:entryId', upload.array('images', 5), (req, res) => {
    console.log(`PUT /api/memories/${req.params.entryId} - Request body:`, req.body);
    console.log('Files uploaded:', req.files ? req.files.length : 0);
    
    const entryId = req.params.entryId;
    const { content, removeImages } = req.body;

    if (!content) {
        console.log('Missing content field');
        return res.status(400).json({ error: 'Content is required' });
    }

    db.get('SELECT * FROM memory_entries WHERE id = ?', [entryId], (err, entry) => {
        if (err) {
            console.error('Database error fetching entry:', err);
            return res.status(500).json({ error: 'Database error fetching entry' });
        }
        
        if (!entry) {
            console.log('Entry not found:', entryId);
            return res.status(404).json({ error: 'Entry not found' });
        }

        console.log('Found entry to update:', entryId);

        let existingImages = entry.images ? entry.images.split(',') : [];
        console.log('Existing images:', existingImages);

        if (removeImages) {
            const imagesToRemove = removeImages.split(',');
            existingImages = existingImages.filter(img => !imagesToRemove.includes(img));
            console.log('Images after removal:', existingImages);
        }

        if (req.files && req.files.length > 0) {
            const newImages = req.files.map(file => `/uploads/${file.filename}`);
            existingImages = [...existingImages, ...newImages];
            console.log('Added new images:', newImages);
        }

        const imagePaths = existingImages.join(',');
        console.log('Final image paths:', imagePaths);

        db.run(
            'UPDATE memory_entries SET content = ?, images = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [content, imagePaths, entryId],
            function(err) {
                if (err) {
                    console.error('Error updating entry:', err);
                    return res.status(500).json({ error: 'Error updating entry: ' + err.message });
                }
                console.log('Entry updated successfully, ID:', entryId);
                res.json({ message: 'Entry updated successfully', entryId: entryId });
            }
        );
    });
});

// Delete memory entry
app.delete('/api/memories/:entryId', (req, res) => {
    console.log(`DELETE /api/memories/${req.params.entryId} - Deleting entry`);
    
    const entryId = req.params.entryId;

    db.get('SELECT memory_id FROM memory_entries WHERE id = ?', [entryId], (err, entry) => {
        if (err) {
            console.error('Database error fetching entry for deletion:', err);
            return res.status(500).json({ error: 'Database error fetching entry' });
        }
        
        if (!entry) {
            console.log('Entry not found for deletion:', entryId);
            return res.status(404).json({ error: 'Entry not found' });
        }

        const memoryId = entry.memory_id;
        console.log('Found entry to delete:', entryId, 'from memory:', memoryId);

        db.run('DELETE FROM memory_entries WHERE id = ?', [entryId], (err) => {
            if (err) {
                console.error('Error deleting entry:', err);
                return res.status(500).json({ error: 'Error deleting entry: ' + err.message });
            }

            console.log('Entry deleted successfully:', entryId);

            // Check if memory has any remaining entries
            db.get('SELECT COUNT(*) as count FROM memory_entries WHERE memory_id = ?', [memoryId], (err, result) => {
                if (err) {
                    console.error('Error checking remaining entries:', err);
                    return res.status(500).json({ error: 'Error checking memory entries' });
                }
                
                console.log('Remaining entries for memory:', memoryId, ':', result.count);
                
                if (result.count === 0) {
                    // Delete the memory if no entries remain
                    db.run('DELETE FROM memories WHERE id = ?', [memoryId], (err) => {
                        if (err) {
                            console.error('Error deleting empty memory:', err);
                            return res.status(500).json({ error: 'Error deleting memory: ' + err.message });
                        }
                        console.log('Empty memory deleted:', memoryId);
                        res.json({ message: 'Entry deleted successfully' });
                    });
                } else {
                    console.log('Memory still has entries, keeping memory record');
                    res.json({ message: 'Entry deleted successfully' });
                }
            });
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Trying a different port...`);
        // Try a different port
        const server = app.listen(0, () => {
            const actualPort = server.address().port;
            console.log(`Server running on http://localhost:${actualPort}`);
        });
    } else {
        console.error('Server error:', err);
    }
});