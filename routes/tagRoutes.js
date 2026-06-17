const express = require('express');
const router = express.Router();
const {
  getAllTags,
  getPhotosByTag,
  getTagTimeline
} = require('../controllers/tagController');

router.route('/')
  .get(getAllTags);

router.route('/:tag')
  .get(getPhotosByTag);

router.route('/:tag/timeline')
  .get(getTagTimeline);

module.exports = router;
