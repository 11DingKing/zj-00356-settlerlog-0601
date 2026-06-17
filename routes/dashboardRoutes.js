const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getContrastView
} = require('../controllers/dashboardController');

router.route('/')
  .get(getDashboard);

router.route('/contrast')
  .get(getContrastView);

module.exports = router;
