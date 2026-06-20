const Family = require("../models/Family");

const STAGES = {
  lookupPhotos: {
    $lookup: {
      from: "photorecords",
      localField: "_id",
      foreignField: "familyId",
      as: "photos",
    },
  },
};

const FIELDS = {
  baseFamilyInfo: {
    familyName: 1,
    headOfHousehold: 1,
    origin: 1,
    relocationYear: 1,
    currentResidence: 1,
    currentFamilySize: 1,
  },
  photoCount: {
    photoCount: { $size: "$photos" },
  },
  yearRange: {
    yearRange: {
      $cond: [
        { $gt: [{ $size: "$photos" }, 0] },
        {
          $subtract: [
            { $max: "$photos.photoYear" },
            { $min: "$photos.photoYear" },
          ],
        },
        0,
      ],
    },
    minYear: {
      $cond: [
        { $gt: [{ $size: "$photos" }, 0] },
        { $min: "$photos.photoYear" },
        null,
      ],
    },
    maxYear: {
      $cond: [
        { $gt: [{ $size: "$photos" }, 0] },
        { $max: "$photos.photoYear" },
        null,
      ],
    },
    firstPhotoYear: {
      $cond: [
        { $gt: [{ $size: "$photos" }, 0] },
        { $min: "$photos.photoYear" },
        null,
      ],
    },
    lastPhotoYear: {
      $cond: [
        { $gt: [{ $size: "$photos" }, 0] },
        { $max: "$photos.photoYear" },
        null,
      ],
    },
  },
  tagSceneDistinct: {
    uniqueTags: {
      $size: {
        $reduce: {
          input: "$photos",
          initialValue: [],
          in: { $setUnion: ["$$value", "$$this.tags"] },
        },
      },
    },
    scenes: {
      $size: {
        $reduce: {
          input: "$photos",
          initialValue: [],
          in: { $setUnion: ["$$value", ["$$this.scene"]] },
        },
      },
    },
    allTags: {
      $reduce: {
        input: "$photos",
        initialValue: [],
        in: { $setUnion: ["$$value", "$$this.tags"] },
      },
    },
    allScenes: {
      $reduce: {
        input: "$photos",
        initialValue: [],
        in: { $setUnion: ["$$value", ["$$this.scene"]] },
      },
    },
  },
};

const STAGE_BUILDERS = {
  projectWithFields: (options = {}) => {
    const {
      includeBaseFamily = true,
      includePhotoCount = true,
      includeYearRange = false,
      includeTagScene = false,
      extraFields = {},
    } = options;

    const project = {};

    if (includeBaseFamily) {
      Object.assign(project, FIELDS.baseFamilyInfo);
    }
    if (includePhotoCount) {
      Object.assign(project, FIELDS.photoCount);
    }
    if (includeYearRange) {
      Object.assign(project, FIELDS.yearRange);
    }
    if (includeTagScene) {
      Object.assign(project, FIELDS.tagSceneDistinct);
    }

    Object.assign(project, extraFields);

    return { $project: project };
  },

  addCompletenessScore: () => ({
    $addFields: {
      completenessScore: {
        $add: [
          { $multiply: ["$photoCount", 2] },
          { $multiply: ["$yearRange", 3] },
          { $multiply: ["$uniqueTags", 5] },
          { $multiply: ["$scenes", 4] },
        ],
      },
    },
  }),

  addPhotoYearSpan: () => ({
    $addFields: {
      photoYearSpan: {
        $cond: [
          { $and: ["$firstPhotoYear", "$lastPhotoYear"] },
          { $subtract: ["$lastPhotoYear", "$firstPhotoYear"] },
          0,
        ],
      },
      yearsFromRelocationToFirst: {
        $cond: [
          "$firstPhotoYear",
          { $subtract: ["$firstPhotoYear", "$relocationYear"] },
          null,
        ],
      },
      yearsFromRelocationToLast: {
        $cond: [
          "$lastPhotoYear",
          { $subtract: ["$lastPhotoYear", "$relocationYear"] },
          null,
        ],
      },
    },
  }),

  groupByField: (groupField, options = {}) => {
    const { includeFamilies = false, familyFields = null } = options;

    const group = {
      _id: `$${groupField}`,
      familyCount: { $sum: 1 },
      totalPhotos: { $sum: { $size: "$photos" } },
      avgFamilySize: { $avg: "$currentFamilySize" },
    };

    if (includeFamilies) {
      const pushObj = familyFields || {
        _id: "$_id",
        familyName: "$familyName",
        headOfHousehold: "$headOfHousehold",
        origin: "$origin",
        photoCount: { $size: "$photos" },
      };
      group.families = { $push: pushObj };
    }

    return { $group: group };
  },

  projectAfterGroupBy: (renameIdTo, extraProject = {}) => {
    const project = {
      [renameIdTo]: "$_id",
      familyCount: 1,
      totalPhotos: 1,
      avgPhotosPerFamily: {
        $cond: [
          { $eq: ["$familyCount", 0] },
          0,
          { $round: [{ $divide: ["$totalPhotos", "$familyCount"] }, 2] },
        ],
      },
      avgFamilySize: { $round: ["$avgFamilySize", 1] },
      _id: 0,
      ...extraProject,
    };
    return { $project: project };
  },
};

class FamilyStatsAggregator {
  static buildPipeline(options = {}) {
    const {
      includePhotoCount = true,
      includeYearRange = false,
      includeTagScene = false,
      includeCompletenessScore = false,
      includePhotoYearSpan = false,
      includeBaseFamily = true,
      extraProjectFields = {},
      groupBy = null,
      groupOptions = {},
      sort = null,
      limit = null,
      preMatch = null,
      postMatch = null,
    } = options;

    const pipeline = [STAGES.lookupPhotos];

    if (preMatch) {
      pipeline.push({ $match: preMatch });
    }

    if (groupBy) {
      pipeline.push(STAGE_BUILDERS.groupByField(groupBy, groupOptions));
      const outputFieldName = groupOptions.outputFieldName || groupBy;
      pipeline.push(
        STAGE_BUILDERS.projectAfterGroupBy(
          outputFieldName,
          groupOptions.includeFamilies ? { families: 1 } : {},
        ),
      );
    } else {
      pipeline.push(
        STAGE_BUILDERS.projectWithFields({
          includeBaseFamily,
          includePhotoCount,
          includeYearRange,
          includeTagScene,
          extraFields: extraProjectFields,
        }),
      );
    }

    if (includeCompletenessScore) {
      pipeline.push(STAGE_BUILDERS.addCompletenessScore());
    }

    if (includePhotoYearSpan) {
      pipeline.push(STAGE_BUILDERS.addPhotoYearSpan());
    }

    if (postMatch) {
      pipeline.push({ $match: postMatch });
    }

    if (sort) {
      pipeline.push({ $sort: sort });
    }

    if (limit) {
      pipeline.push({ $limit: limit });
    }

    return pipeline;
  }

  static aggregate(options = {}) {
    const pipeline = FamilyStatsAggregator.buildPipeline(options);
    return Family.aggregate(pipeline);
  }

  static getStageDefinitions() {
    return { STAGES, FIELDS, STAGE_BUILDERS };
  }
}

module.exports = FamilyStatsAggregator;
