const Family = require("../models/Family");
const PhotoRecord = require("../models/PhotoRecord");
const { TAGS } = require("../models/constants");
const FamilyStatsAggregator = require("../utils/familyStatsAggregator");

exports.getOverallStats = async (req, res, next) => {
  try {
    const totalFamilies = await Family.countDocuments();
    const totalPhotos = await PhotoRecord.countDocuments();

    const avgPhotosPerFamily =
      totalFamilies > 0 ? (totalPhotos / totalFamilies).toFixed(2) : 0;

    const yearRange = await PhotoRecord.aggregate([
      {
        $group: {
          _id: null,
          minYear: { $min: "$photoYear" },
          maxYear: { $max: "$photoYear" },
        },
      },
    ]);

    const relocationYearRange = await Family.aggregate([
      {
        $group: {
          _id: null,
          minYear: { $min: "$relocationYear" },
          maxYear: { $max: "$relocationYear" },
        },
      },
    ]);

    const origins = await Family.distinct("origin");
    const residences = await Family.distinct("currentResidence");

    res.status(200).json({
      success: true,
      data: {
        totalFamilies,
        totalPhotos,
        avgPhotosPerFamily: parseFloat(avgPhotosPerFamily),
        photoYearRange:
          yearRange.length > 0
            ? {
                from: yearRange[0].minYear,
                to: yearRange[0].maxYear,
                span: yearRange[0].maxYear - yearRange[0].minYear,
              }
            : null,
        relocationYearRange:
          relocationYearRange.length > 0
            ? {
                from: relocationYearRange[0].minYear,
                to: relocationYearRange[0].maxYear,
                span:
                  relocationYearRange[0].maxYear -
                  relocationYearRange[0].minYear,
              }
            : null,
        uniqueOrigins: origins.length,
        uniqueResidences: residences.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getStatsByRelocationYear = async (req, res, next) => {
  try {
    const result = await FamilyStatsAggregator.aggregate({
      groupBy: "relocationYear",
      groupOptions: {
        includeFamilies: true,
        outputFieldName: "year",
      },
      sort: { year: 1 },
    });

    res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStatsByTag = async (req, res, next) => {
  try {
    const result = await PhotoRecord.aggregate([
      { $unwind: "$tags" },
      {
        $group: {
          _id: "$tags",
          totalPhotos: { $sum: 1 },
          families: { $addToSet: "$familyId" },
        },
      },
      {
        $project: {
          tag: "$_id",
          totalPhotos: 1,
          familyCount: { $size: "$families" },
          _id: 0,
        },
      },
      { $sort: { totalPhotos: -1 } },
    ]);

    const allTags = TAGS.map((tag) => {
      const stat = result.find((s) => s.tag === tag);
      return {
        tag,
        totalPhotos: stat ? stat.totalPhotos : 0,
        familyCount: stat ? stat.familyCount : 0,
      };
    });

    res.status(200).json({
      success: true,
      data: allTags,
    });
  } catch (error) {
    next(error);
  }
};

exports.getPhotosPerCapita = async (req, res, next) => {
  try {
    const result = await FamilyStatsAggregator.aggregate({
      includeBaseFamily: true,
      includePhotoCount: true,
      extraProjectFields: {
        photosPerCapita: {
          $cond: [
            { $eq: ["$currentFamilySize", 0] },
            0,
            {
              $round: [
                { $divide: [{ $size: "$photos" }, "$currentFamilySize"] },
                2,
              ],
            },
          ],
        },
      },
      sort: { photosPerCapita: -1 },
    });

    const totalPhotos = result.reduce((sum, f) => sum + f.photoCount, 0);
    const totalPopulation = result.reduce(
      (sum, f) => sum + f.currentFamilySize,
      0,
    );
    const overallPerCapita =
      totalPopulation > 0 ? (totalPhotos / totalPopulation).toFixed(2) : 0;

    res.status(200).json({
      success: true,
      overall: {
        totalPhotos,
        totalPopulation,
        photosPerCapita: parseFloat(overallPerCapita),
      },
      count: result.length,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMostCompleteFamilies = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;

    const result = await FamilyStatsAggregator.aggregate({
      includeBaseFamily: true,
      includePhotoCount: true,
      includeYearRange: true,
      includeTagScene: true,
      includeCompletenessScore: true,
      sort: { completenessScore: -1, photoCount: -1 },
      limit: parseInt(limit),
    });

    res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

exports.getSceneDistribution = async (req, res, next) => {
  try {
    const result = await PhotoRecord.aggregate([
      {
        $group: {
          _id: "$scene",
          count: { $sum: 1 },
          families: { $addToSet: "$familyId" },
        },
      },
      {
        $project: {
          scene: "$_id",
          count: 1,
          familyCount: { $size: "$families" },
          _id: 0,
        },
      },
      { $sort: { count: -1 } },
    ]);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTagYearlyGrowth = async (req, res, next) => {
  try {
    const { tags } = req.query;
    const filterTags = tags
      ? String(tags)
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : null;

    const allYearPhotos = await PhotoRecord.aggregate([
      { $unwind: "$tags" },
      ...(filterTags ? [{ $match: { tags: { $in: filterTags } } }] : []),
      {
        $group: {
          _id: {
            year: "$photoYear",
            tag: "$tags",
          },
          count: { $sum: 1 },
          families: { $addToSet: "$familyId" },
        },
      },
      {
        $project: {
          year: "$_id.year",
          tag: "$_id.tag",
          count: 1,
          familyCount: { $size: "$families" },
          _id: 0,
        },
      },
      { $sort: { year: 1, tag: 1 } },
    ]);

    const years = [...new Set(allYearPhotos.map((d) => d.year))].sort(
      (a, b) => a - b,
    );
    const usedTags = filterTags || TAGS;

    const yearlyStats = years.map((year) => {
      const yearData = { year, totals: { photos: 0, families: 0 } };
      let totalPhotos = 0;
      const yearFamilies = new Set();

      usedTags.forEach((tag) => {
        const entry = allYearPhotos.find(
          (d) => d.year === year && d.tag === tag,
        );
        yearData[tag] = {
          photos: entry ? entry.count : 0,
          families: entry ? entry.familyCount : 0,
        };
        totalPhotos += entry ? entry.count : 0;
        if (entry) {
          const tagFamilies = allYearPhotos
            .filter((d) => d.year === year && d.tag === tag)
            .flatMap((d) => (Array.isArray(d.families) ? d.families : []));
          tagFamilies.forEach((f) =>
            yearFamilies.add(typeof f === "string" ? f : String(f)),
          );
        }
      });

      yearData.totals.photos = allYearPhotos
        .filter((d) => d.year === year)
        .reduce((s, d) => s + d.count, 0);

      return yearData;
    });

    const cumulativeByTag = {};
    usedTags.forEach((tag) => {
      cumulativeByTag[tag] = [];
      let running = 0;
      years.forEach((year) => {
        const yd = yearlyStats.find((y) => y.year === year);
        running += yd && yd[tag] ? yd[tag].photos : 0;
        cumulativeByTag[tag].push({ year, cumulativePhotos: running });
      });
    });

    const tagFamilyCountMap = {};
    for (const tag of usedTags) {
      const recs = await PhotoRecord.find({ tags: tag });
      const famSet = new Set();
      for (const r of recs) famSet.add(String(r.familyId));
      tagFamilyCountMap[tag] = famSet.size;
    }

    const tagTotals = usedTags
      .map((tag) => {
        const tagData = allYearPhotos.filter((d) => d.tag === tag);
        const totalPhotos = tagData.reduce((s, d) => s + d.count, 0);
        const firstYear =
          tagData.length > 0 ? Math.min(...tagData.map((d) => d.year)) : null;
        const lastYear =
          tagData.length > 0 ? Math.max(...tagData.map((d) => d.year)) : null;
        const totalFamilies = tagFamilyCountMap[tag] || 0;

        return {
          tag,
          totalPhotos,
          totalFamilies,
          firstRecordedYear: firstYear,
          lastRecordedYear: lastYear,
          yearsActive: firstYear && lastYear ? lastYear - firstYear + 1 : 0,
        };
      })
      .sort((a, b) => b.totalPhotos - a.totalPhotos);

    res.status(200).json({
      success: true,
      meta: {
        yearsCovered: years,
        tags: usedTags,
        totalYears: years.length,
      },
      tagTotals,
      yearlyGrowth: yearlyStats,
      cumulativeGrowth: cumulativeByTag,
    });
  } catch (error) {
    next(error);
  }
};

exports.getLongestSpanFamilies = async (req, res, next) => {
  try {
    const { limit = 10, minSpan = 0 } = req.query;

    const baseResult = await FamilyStatsAggregator.aggregate({
      includeBaseFamily: true,
      includePhotoCount: true,
      includeYearRange: true,
      includeTagScene: true,
      includePhotoYearSpan: true,
      postMatch: {
        photoCount: { $gt: 0 },
        photoYearSpan: { $gte: Number(minSpan) },
      },
      sort: { photoYearSpan: -1, photoCount: -1 },
      limit: parseInt(limit),
    });

    const allPhotos = await PhotoRecord.aggregate([
      {
        $group: {
          _id: "$familyId",
          records: {
            $push: {
              photoYear: "$photoYear",
              familySizeAtTime: "$familySizeAtTime",
              scene: "$scene",
              tags: "$tags",
            },
          },
        },
      },
    ]);

    const photoMap = new Map();
    allPhotos.forEach((ap) => {
      const sorted = ap.records.sort((a, b) => a.photoYear - b.photoYear);
      photoMap.set(String(ap._id), sorted);
    });

    const enriched = baseResult.map((f) => {
      const idStr = String(f._id);
      const records = photoMap.get(idStr) || [];
      const firstRec = records[0] || null;
      const lastRec = records.length > 0 ? records[records.length - 1] : null;

      let residenceUpgrade = null;
      if (firstRec && lastRec) {
        const oldScenes = ["土坯房前"];
        const newScenes = ["新居门口", "庭院生活", "节日聚会"];
        if (
          oldScenes.includes(firstRec.scene) &&
          newScenes.includes(lastRec.scene)
        ) {
          residenceUpgrade = {
            from: firstRec.scene,
            to: lastRec.scene,
            description: `从土坯房搬入新居`,
          };
        } else if (firstRec.scene !== lastRec.scene) {
          residenceUpgrade = {
            from: firstRec.scene,
            to: lastRec.scene,
            description: `场景从「${firstRec.scene}」变为「${lastRec.scene}」`,
          };
        }
      }

      return {
        _id: f._id,
        familyName: f.familyName,
        headOfHousehold: f.headOfHousehold,
        origin: f.origin,
        currentResidence: f.currentResidence,
        relocationYear: f.relocationYear,
        currentFamilySize: f.currentFamilySize,
        photoCount: f.photoCount,
        photoYearSpan: f.photoYearSpan,
        spanDescription:
          f.photoYearSpan > 0
            ? `从 ${f.firstPhotoYear} 年到 ${f.lastPhotoYear} 年，共 ${f.photoYearSpan} 年`
            : "仅单次建档",
        firstRecord: firstRec
          ? {
              photoYear: firstRec.photoYear,
              scene: firstRec.scene,
              familySize: firstRec.familySizeAtTime,
              tags: firstRec.tags || [],
              yearsSinceRelocation: firstRec.photoYear - f.relocationYear,
            }
          : null,
        lastRecord: lastRec
          ? {
              photoYear: lastRec.photoYear,
              scene: lastRec.scene,
              familySize: lastRec.familySizeAtTime,
              tags: lastRec.tags || [],
              yearsSinceRelocation: lastRec.photoYear - f.relocationYear,
            }
          : null,
        familySizeChange:
          firstRec && lastRec
            ? {
                from: firstRec.familySizeAtTime,
                to: lastRec.familySizeAtTime,
                change: lastRec.familySizeAtTime - firstRec.familySizeAtTime,
              }
            : null,
        residenceChange: residenceUpgrade,
        allTags: f.allTags,
        allScenes: f.allScenes,
        timeline: records,
        relocationCoverage: {
          firstAfterRelocation: f.yearsFromRelocationToFirst,
          lastAfterRelocation: f.yearsFromRelocationToLast,
          description: f.firstPhotoYear
            ? `首次拍摄距搬迁 ${f.yearsFromRelocationToFirst} 年，最近一次距搬迁 ${f.yearsFromRelocationToLast} 年`
            : null,
        },
      };
    });

    const overallStats = {
      top10AverageSpan:
        enriched.length > 0
          ? (
              enriched.reduce((s, f) => s + f.photoYearSpan, 0) /
              enriched.length
            ).toFixed(1)
          : 0,
      totalSpanRankings: enriched.length,
      longestSingleSpan: enriched.length > 0 ? enriched[0].photoYearSpan : 0,
      familiesWithUpgrade: enriched.filter((f) => f.residenceChange !== null)
        .length,
    };

    res.status(200).json({
      success: true,
      overallStats,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};
