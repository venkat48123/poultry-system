const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/poultry_farm')
  .then(async () => {
      console.log('MongoDB connected');
      // Automatically create an admin account if none exists
      try {
          const userCount = await User.countDocuments();
          if (userCount === 0) {
              const defaultAdmin = new User({ username: 'admin', password: 'password123', role: 'admin' });
              await defaultAdmin.save();
              console.log('Default admin created. Username: admin, Password: password123');
          }
      } catch (err) {
          console.error('Failed to create default admin:', err);
      }
  })
  .catch(err => console.log('MongoDB Connection Error:', err));

// Models
const Flock = require('./models/Flock');
const Finance = require('./models/Finance');
const User = require('./models/User');
const Order = require('./models/Order');

// --- Auth Routes ---
app.post('/api/signup', async (req, res) => {
    try {
        const { username, password } = req.body;
        const existing = await User.findOne({ username });
        if (existing) return res.status(400).json({ error: 'Username already taken' });
        
        // Customers are created with the default role: 'customer'
        const user = new User({ username, password, role: 'customer' });
        await user.save();
        res.json({ message: 'Customer account created successfully' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Endpoint to create an initial user
app.post('/api/setup', async (req, res) => {
    try {
        const { username, password } = req.body;
        const existing = await User.findOne({ username });
        if (existing) return res.status(400).json({ error: 'User already exists' });
        
        const user = new User({ username, password });
        await user.save();
        res.json({ message: 'User created successfully' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Endpoint to verify login
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Find user by username
        const user = await User.findOne({ username });
        if (!user) return res.status(401).json({ error: 'Invalid username or password' });
        
        // Check password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid username or password' });
        
        let userRole = user.role;
        // Fix for the old admin account created before the role field was introduced
        if (user.username === 'admin' && user.role !== 'admin') {
            userRole = 'admin';
            user.role = 'admin';
            await user.save();
        }
        
        res.json({ success: true, role: userRole, username: user.username, message: 'Logged in successfully' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- Orders CRUD ---
app.post('/api/orders', async (req, res) => {
    try {
        const order = new Order(req.body);
        await order.save();
        res.json(order);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/orders', async (req, res) => {
    try {
        // Find all for admin, or filter by customerUsername if passed in query
        const query = req.query.username ? { customerUsername: req.query.username } : {};
        const orders = await Order.find(query).sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/orders/:id', async (req, res) => {
    try {
        const order = await Order.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(order);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- Flocks CRUD ---
app.get('/api/flocks', async (req, res) => {
    try {
        const flocks = await Flock.find();
        res.json(flocks);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/flocks', async (req, res) => {
    try {
        const flock = new Flock(req.body);
        flock.currentCount = flock.initialCount;
        await flock.save();
        res.json(flock);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/flocks/:id', async (req, res) => {
    try {
        const flock = await Flock.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(flock);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/flocks/:id', async (req, res) => {
    try {
        await Flock.findByIdAndDelete(req.params.id);
        res.json({ message: 'Flock deleted' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- Finances CRUD ---
app.get('/api/finances', async (req, res) => {
    try {
        const finances = await Finance.find().sort({ date: -1 });
        res.json(finances);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/finances', async (req, res) => {
    try {
        const finance = new Finance(req.body);
        await finance.save();
        res.json(finance);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/finances/:id', async (req, res) => {
    try {
        const finance = await Finance.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(finance);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/finances/:id', async (req, res) => {
    try {
        await Finance.findByIdAndDelete(req.params.id);
        res.json({ message: 'Finance record deleted' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- Dashboard Analytics ---
app.get('/api/analytics', async (req, res) => {
    try {
        const finances = await Finance.find();
        let totalIncome = 0;
        let totalExpense = 0;
        
        finances.forEach(f => {
            if (f.type === 'Income') totalIncome += f.amount;
            if (f.type === 'Expense') totalExpense += f.amount;
        });

        const flocks = await Flock.find();
        const totalBirds = flocks.reduce((acc, flock) => acc + (flock.status === 'Active' ? flock.currentCount : 0), 0);

        res.json({ 
            totalIncome, 
            totalExpense, 
            profit: totalIncome - totalExpense, 
            totalBirds,
            totalFlocks: flocks.length
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
