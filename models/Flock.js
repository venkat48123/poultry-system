const mongoose = require('mongoose');

const flockSchema = new mongoose.Schema({
    batchName: { type: String, required: true },
    breed: { type: String, required: true },
    initialCount: { type: Number, required: true },
    currentCount: { type: Number, required: true },
    startDate: { type: Date, required: true },
    status: { type: String, enum: ['Active', 'Sold'], default: 'Active' }
}, { timestamps: true });

module.exports = mongoose.model('Flock', flockSchema);
