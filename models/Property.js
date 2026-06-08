const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    location: { type: String, required: true, trim: true },
    propertyType: {
      type: String,
      required: true,
      enum: ['house', 'apartment', 'land', 'commercial']
    },
    description: { type: String, required: true },
    image: { type: String },
    status: {
      type: String,
      enum: ['available', 'sold', 'reserved'],
      default: 'available'
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Property', propertySchema);