const express = require('express');
const router = express.Router();

const Property = require('../models/Property');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');
// TEST PROTECTED ROUTE
router.get("/test", authMiddleware, (req, res) => {
  res.json({
    message: "Protected route accessed",
    user: req.user
  });
});

module.exports = router;

// CREATE PROPERTY
// CREATE PROPERTY
// CREATE PROPERTY
// CREATE PROPERTY
router.post('/', authMiddleware, (req, res) => {
  upload.fields([{ name: 'image', maxCount: 1 }])(req, res, async function (err) {
    if (err) {
      console.error('UPLOAD ERROR:', err);
      return res.status(500).json({
        message: 'Image upload failed',
        error: err.message || err
      });
    }

    try {
      console.log('BODY:', req.body);
      console.log('FILES:', req.files);

      const property = new Property({
        title: req.body.title,
        price: req.body.price,
        location: req.body.location,
        propertyType: req.body.propertyType,
        description: req.body.description,
        status: req.body.status,
        image: req.files && req.files.image ? req.files.image[0].path : '',
        owner: req.user.id
      });

      await property.save();

      res.status(201).json({
        message: 'Property created',
        property
      });
    } catch (err) {
      console.error('CREATE PROPERTY ERROR:', err.message);

      res.status(500).json({
        message: 'Failed to create property',
        error: err.message
      });
    }
  });
});
// GET ALL PROPERTIES WITH SEARCH, FILTER, PAGINATION
router.get('/', async (req, res) => {
  try {
    const {
      search,
      propertyType,
      status,
      minPrice,
      maxPrice,
      page = 1,
      limit = 10
    } = req.query;

    const filter = {};

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (propertyType) filter.propertyType = propertyType;
    if (status) filter.status = status;

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const properties = await Property.find(filter)
      .populate('owner', 'fullName email')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await Property.countDocuments(filter);

    res.json({
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      properties
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE PROPERTY
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    if (property.owner.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updated = await Property.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    res.json({ message: 'Property updated', updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE PROPERTY
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({ message: 'Property not found' });
    }

    if (property.owner.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await property.deleteOne();

    res.json({ message: 'Property deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;