const express = require("express");
const router = express.Router();
const {
  getOverallStats,
  getStatsByRelocationYear,
  getStatsByTag,
  getPhotosPerCapita,
  getMostCompleteFamilies,
  getSceneDistribution,
  getTagYearlyGrowth,
  getLongestSpanFamilies,
} = require("../controllers/statisticsController");

router.route("/overview").get(getOverallStats);

router.route("/by-relocation-year").get(getStatsByRelocationYear);

router.route("/by-tag").get(getStatsByTag);

router.route("/photos-per-capita").get(getPhotosPerCapita);

router.route("/most-complete-families").get(getMostCompleteFamilies);

router.route("/scene-distribution").get(getSceneDistribution);

router.route("/tag-yearly-growth").get(getTagYearlyGrowth);

router.route("/longest-span-families").get(getLongestSpanFamilies);

module.exports = router;
