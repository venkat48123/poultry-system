const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    customerUsername: { type: String, required: true },
    productType: { type: String, required: true },
    quantity: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    status: { type: String, enum: ['Pending', 'Fulfilled', 'Cancelled'], default: 'Pending' }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
