const PhotoRecord = require("../models/PhotoRecord");
const Family = require("../models/Family");

exports.getAllPhotoRecords = async (req, res, next) => {
  try {
    const {
      familyId,
      photoYear,
      scene,
      tag,
      tags,
      page = 1,
      limit = 20,
      sortBy = "photoYear",
      sortOrder = "asc",
    } = req.query;

    const filter = {};
    if (familyId) filter.familyId = familyId;
    if (photoYear) filter.photoYear = photoYear;
    if (scene) filter.scene = scene;
    if (tag) filter.tags = tag;

    if (tags) {
      const tagList = String(tags)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (tagList.length > 0) {
        filter.$and = tagList.map((t) => ({ tags: t }));
      }
    }

    const sort = {};
    sort[sortBy] = sortOrder === "asc" ? 1 : -1;

    const photoRecords = await PhotoRecord.find(filter)
      .populate("familyId", "familyName headOfHousehold origin relocationYear")
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await PhotoRecord.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: photoRecords.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: photoRecords,
    });
  } catch (error) {
    next(error);
  }
};

exports.getFamiliesByIntersectingTags = async (req, res, next) => {
  try {
    const { tags, page = 1, limit = 20 } = req.query;

    if (!tags) {
      return res.status(400).json({
        success: false,
        message: "请通过 tags 参数指定至少一个主题标签（多个用逗号分隔）",
      });
    }

    const tagList = String(tags)
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    if (tagList.length === 0) {
      return res.status(400).json({
        success: false,
        message: "请指定至少一个有效的主题标签",
      });
    }

    const familiesAgg = await PhotoRecord.aggregate([
      { $match: { tags: { $in: tagList } } },
      {
        $group: {
          _id: "$familyId",
          allPhotos: {
            $push: {
              _id: "$_id",
              photoYear: "$photoYear",
              scene: "$scene",
              tags: "$tags",
              familySizeAtTime: "$familySizeAtTime",
            },
          },
          allTagsArray: { $push: "$tags" },
          photoYears: { $addToSet: "$photoYear" },
        },
      },
      {
        $addFields: {
          flattenedAllTags: {
            $reduce: {
              input: "$allTagsArray",
              initialValue: [],
              in: { $setUnion: ["$$value", "$$this"] },
            },
          },
        },
      },
      {
        $addFields: {
          hasAllRequiredTags: {
            $setIsSubset: [tagList, "$flattenedAllTags"],
          },
        },
      },
      { $match: { hasAllRequiredTags: true } },
      {
        $addFields: {
          matchingPhotos: {
            $filter: {
              input: "$allPhotos",
              as: "photo",
              cond: {
                $gt: [
                  { $size: { $setIntersection: [tagList, "$$photo.tags"] } },
                  0,
                ],
              },
            },
          },
        },
      },
      {
        $addFields: {
          matchingPhotoCount: { $size: "$matchingPhotos" },
          matchingPhotoIds: {
            $map: { input: "$matchingPhotos", as: "p", in: "$$p._id" },
          },
          tagBreakdown: {
            $map: {
              input: tagList,
              as: "tagName",
              in: {
                tag: "$$tagName",
                count: {
                  $size: {
                    $filter: {
                      input: "$allPhotos",
                      as: "photo",
                      cond: {
                        $in: ["$$tagName", { $ifNull: ["$$photo.tags", []] }],
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      { $sort: { matchingPhotoCount: -1 } },
      {
        $lookup: {
          from: "families",
          localField: "_id",
          foreignField: "_id",
          as: "family",
        },
      },
      { $unwind: "$family" },
      {
        $project: {
          familyId: "$_id",
          familyName: "$family.familyName",
          headOfHousehold: "$family.headOfHousehold",
          origin: "$family.origin",
          currentResidence: "$family.currentResidence",
          relocationYear: "$family.relocationYear",
          currentFamilySize: "$family.currentFamilySize",
          matchingPhotoCount: 1,
          matchingPhotoIds: 1,
          matchingTags: tagList,
          tagBreakdown: 1,
          allTagsOfFamily: "$flattenedAllTags",
          photoYears: 1,
          yearSpan: {
            $cond: [
              { $gt: [{ $size: "$photoYears" }, 1] },
              { $subtract: [{ $max: "$photoYears" }, { $min: "$photoYears" }] },
              0,
            ],
          },
          _id: 0,
        },
      },
    ]);

    const total = familiesAgg.length;
    const startIndex = (page - 1) * limit;
    const paginatedData = familiesAgg.slice(
      startIndex,
      startIndex + Number(limit),
    );

    const allTaggedPhotos = await PhotoRecord.countDocuments({
      tags: { $in: tagList },
    });

    res.status(200).json({
      success: true,
      query: {
        tags: tagList,
        description: `同时具有以下 ${tagList.length} 个主题影像的家庭（各标签可出现在不同照片中）：${tagList.join("、")}`,
      },
      totalFamilies: total,
      totalTaggedPhotos: allTaggedPhotos,
      count: paginatedData.length,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      data: paginatedData,
    });
  } catch (error) {
    next(error);
  }
};

exports.getPhotoRecordById = async (req, res, next) => {
  try {
    const photoRecord = await PhotoRecord.findById(req.params.id).populate(
      "familyId",
      "familyName headOfHousehold origin relocationYear currentResidence",
    );

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: "未找到该照片记录",
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord,
    });
  } catch (error) {
    next(error);
  }
};

exports.createPhotoRecord = async (req, res, next) => {
  try {
    const family = await Family.findById(req.body.familyId);
    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    const photoRecord = await PhotoRecord.create(req.body);
    await photoRecord.populate("familyId", "familyName headOfHousehold");

    res.status(201).json({
      success: true,
      data: photoRecord,
    });
  } catch (error) {
    next(error);
  }
};

exports.updatePhotoRecord = async (req, res, next) => {
  try {
    const photoRecord = await PhotoRecord.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      },
    ).populate("familyId", "familyName headOfHousehold");

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: "未找到该照片记录",
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord,
    });
  } catch (error) {
    next(error);
  }
};

exports.deletePhotoRecord = async (req, res, next) => {
  try {
    const photoRecord = await PhotoRecord.findByIdAndDelete(req.params.id);

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: "未找到该照片记录",
      });
    }

    res.status(200).json({
      success: true,
      message: "照片记录已删除",
    });
  } catch (error) {
    next(error);
  }
};

exports.addTags = async (req, res, next) => {
  try {
    const { tags } = req.body;

    const photoRecord = await PhotoRecord.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { tags: { $each: tags } } },
      { new: true, runValidators: true },
    );

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: "未找到该照片记录",
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord,
    });
  } catch (error) {
    next(error);
  }
};

exports.removeTag = async (req, res, next) => {
  try {
    const { tag } = req.params;

    const photoRecord = await PhotoRecord.findByIdAndUpdate(
      req.params.id,
      { $pull: { tags: tag } },
      { new: true },
    );

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: "未找到该照片记录",
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord,
    });
  } catch (error) {
    next(error);
  }
};

exports.getByTag = async (req, res, next) => {
  try {
    const { tag } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const photoRecords = await PhotoRecord.find({ tags: tag })
      .populate("familyId", "familyName headOfHousehold origin relocationYear")
      .sort({ photoYear: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const families = [
      ...new Set(photoRecords.map((p) => p.familyId._id.toString())),
    ];

    const total = await PhotoRecord.countDocuments({ tags: tag });

    res.status(200).json({
      success: true,
      tag,
      count: photoRecords.length,
      total,
      familiesInvolved: families.length,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: photoRecords,
    });
  } catch (error) {
    next(error);
  }
};
