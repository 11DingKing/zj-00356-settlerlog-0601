const Family = require("../models/Family");
const PhotoRecord = require("../models/PhotoRecord");

exports.getAllFamilies = async (req, res, next) => {
  try {
    const { relocationYear, origin, page = 1, limit = 10 } = req.query;

    const filter = {};
    if (relocationYear) filter.relocationYear = relocationYear;
    if (origin) filter.origin = { $regex: origin, $options: "i" };

    const families = await Family.find(filter)
      .sort({ relocationYear: 1, familyName: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Family.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: families.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: families,
    });
  } catch (error) {
    next(error);
  }
};

exports.getFamilyById = async (req, res, next) => {
  try {
    const family = await Family.findById(req.params.id);
    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    const photoRecords = await PhotoRecord.find({
      familyId: req.params.id,
    }).sort({ photoYear: 1, photoDate: 1 });

    res.status(200).json({
      success: true,
      data: {
        family,
        photoRecords,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getFamilyTimeline = async (req, res, next) => {
  try {
    const family = await Family.findById(req.params.id);
    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    const photoRecords = await PhotoRecord.find({
      familyId: req.params.id,
    }).sort({ photoYear: 1, photoDate: 1 });

    const timeline = {
      family: {
        id: family._id,
        familyName: family.familyName,
        headOfHousehold: family.headOfHousehold,
        origin: family.origin,
        currentResidence: family.currentResidence,
        relocationYear: family.relocationYear,
      },
      relocationYear: family.relocationYear,
      records: photoRecords.map((record) => ({
        id: record._id,
        photoYear: record.photoYear,
        yearsSinceRelocation: record.photoYear - family.relocationYear,
        scene: record.scene,
        photoType: record.photoType,
        familySizeAtTime: record.familySizeAtTime,
        description: record.description,
        tags: record.tags,
        imageUrl: record.imageUrl,
      })),
      totalRecords: photoRecords.length,
      yearSpan:
        photoRecords.length > 0
          ? photoRecords[photoRecords.length - 1].photoYear -
            photoRecords[0].photoYear
          : 0,
    };

    res.status(200).json({
      success: true,
      data: timeline,
    });
  } catch (error) {
    next(error);
  }
};

exports.createFamily = async (req, res, next) => {
  try {
    const family = await Family.create(req.body);
    res.status(201).json({
      success: true,
      data: family,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateFamily = async (req, res, next) => {
  try {
    const family = await Family.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    res.status(200).json({
      success: true,
      data: family,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteFamily = async (req, res, next) => {
  try {
    const family = await Family.findById(req.params.id);
    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    await PhotoRecord.deleteMany({ familyId: req.params.id });
    await Family.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: "家庭档案及关联照片记录已删除",
    });
  } catch (error) {
    next(error);
  }
};

exports.compareFamilyRecords = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { recordAId, recordBId } = req.query;

    const family = await Family.findById(id);
    if (!family) {
      return res.status(404).json({
        success: false,
        message: "未找到该家庭",
      });
    }

    const allRecords = await PhotoRecord.find({ familyId: id }).sort({
      photoYear: 1,
    });

    if (allRecords.length < 2) {
      return res.status(400).json({
        success: false,
        message: "该家庭至少需要两条拍摄记录才能进行今昔对比",
      });
    }

    let recordA, recordB;

    if (recordAId && recordBId) {
      recordA = allRecords.find(
        (r) => r._id === recordAId || r._id.toString() === recordAId,
      );
      recordB = allRecords.find(
        (r) => r._id === recordBId || r._id.toString() === recordBId,
      );

      if (!recordA || !recordB) {
        return res.status(404).json({
          success: false,
          message: "未找到指定的照片记录",
        });
      }
    } else {
      recordA = allRecords[0];
      recordB = allRecords[allRecords.length - 1];
    }

    if (recordA.photoYear > recordB.photoYear) {
      [recordA, recordB] = [recordB, recordA];
    }

    const yearsApart = recordB.photoYear - recordA.photoYear;
    const familySizeChange =
      recordB.familySizeAtTime - recordA.familySizeAtTime;
    const sceneA = recordA.scene;
    const sceneB = recordB.scene;

    const isSceneUpgrade = (() => {
      const oldScenes = ["土坯房前"];
      const newScenes = ["新居门口", "庭院生活", "节日聚会"];
      const fromOld = oldScenes.includes(sceneA);
      const toNew = newScenes.includes(sceneB);
      return fromOld && toNew;
    })();

    const sceneChangeDesc = (() => {
      if (sceneA === sceneB) return `场景未变（${sceneA}）`;
      if (isSceneUpgrade)
        return `从「${sceneA}」迁入「${sceneB}」，居住条件显著改善`;
      return `从「${sceneA}」变为「${sceneB}」`;
    })();

    const tagsA = recordA.tags || [];
    const tagsB = recordB.tags || [];
    const newTags = tagsB.filter((t) => !tagsA.includes(t));
    const removedTags = tagsA.filter((t) => !tagsB.includes(t));
    const commonTags = tagsA.filter((t) => tagsB.includes(t));

    const recordASummary = {
      id: recordA._id,
      photoYear: recordA.photoYear,
      scene: sceneA,
      photoType: recordA.photoType,
      familySizeAtTime: recordA.familySizeAtTime,
      description: recordA.description,
      tags: tagsA,
      imageUrl: recordA.imageUrl,
      yearsSinceRelocation: recordA.photoYear - family.relocationYear,
    };

    const recordBSummary = {
      id: recordB._id,
      photoYear: recordB.photoYear,
      scene: sceneB,
      photoType: recordB.photoType,
      familySizeAtTime: recordB.familySizeAtTime,
      description: recordB.description,
      tags: tagsB,
      imageUrl: recordB.imageUrl,
      yearsSinceRelocation: recordB.photoYear - family.relocationYear,
    };

    res.status(200).json({
      success: true,
      data: {
        family: {
          id: family._id,
          familyName: family.familyName,
          headOfHousehold: family.headOfHousehold,
          origin: family.origin,
          currentResidence: family.currentResidence,
          relocationYear: family.relocationYear,
        },
        recordA: recordASummary,
        recordB: recordBSummary,
        availableRecords: allRecords.map((r) => ({
          id: r._id,
          photoYear: r.photoYear,
          scene: r.scene,
          familySizeAtTime: r.familySizeAtTime,
        })),
        comparison: {
          yearsApart,
          familySizeChange,
          familySizeChangeDesc:
            familySizeChange === 0
              ? "家庭人口未变化"
              : familySizeChange > 0
                ? `家庭人口增加 ${familySizeChange} 人`
                : `家庭人口减少 ${Math.abs(familySizeChange)} 人`,
          sceneChange: {
            from: sceneA,
            to: sceneB,
            isUpgraded: isSceneUpgrade,
            description: sceneChangeDesc,
          },
          tagsChange: {
            commonTags,
            newTags,
            removedTags,
          },
          relocationProgress: {
            earlierYearsSince: recordA.photoYear - family.relocationYear,
            laterYearsSince: recordB.photoYear - family.relocationYear,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
