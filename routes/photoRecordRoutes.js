const express = require("express");
const router = express.Router();
const {
  getAllPhotoRecords,
  getPhotoRecordById,
  createPhotoRecord,
  updatePhotoRecord,
  deletePhotoRecord,
  addTags,
  removeTag,
  getByTag,
  getFamiliesByIntersectingTags,
} = require("../controllers/photoRecordController");

router.route("/").get(getAllPhotoRecords).post(createPhotoRecord);

router.route("/tag/:tag").get(getByTag);

router
  .route("/families/by-intersecting-tags")
  .get(getFamiliesByIntersectingTags);

router
  .route("/:id")
  .get(getPhotoRecordById)
  .put(updatePhotoRecord)
  .delete(deletePhotoRecord);

router.route("/:id/tags").post(addTags);

router.route("/:id/tags/:tag").delete(removeTag);

module.exports = router;
