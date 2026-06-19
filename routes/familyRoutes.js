const express = require("express");
const router = express.Router();
const {
  getAllFamilies,
  getFamilyById,
  getFamilyTimeline,
  createFamily,
  updateFamily,
  deleteFamily,
  compareFamilyRecords,
} = require("../controllers/familyController");

router.route("/").get(getAllFamilies).post(createFamily);

router.route("/:id").get(getFamilyById).put(updateFamily).delete(deleteFamily);

router.route("/:id/timeline").get(getFamilyTimeline);

router.route("/:id/compare").get(compareFamilyRecords);

module.exports = router;
