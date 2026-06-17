const Family = require('../models/Family');
const PhotoRecord = require('../models/PhotoRecord');
const { TAGS } = require('../models/constants');

exports.getOverallStats = async (req, res, next) => {
  try {
    const totalFamilies = await Family.countDocuments();
    const totalPhotos = await PhotoRecord.countDocuments();

    const avgPhotosPerFamily = totalFamilies > 0 
      ? (totalPhotos / totalFamilies).toFixed(2) 
      : 0;

    const yearRange = await PhotoRecord.aggregate([
      {
        $group: {
          _id: null,
          minYear: { $min: '$photoYear' },
          maxYear: { $max: '$photoYear' }
        }
      }
    ]);

    const relocationYearRange = await Family.aggregate([
      {
        $group: {
          _id: null,
          minYear: { $min: '$relocationYear' },
          maxYear: { $max: '$relocationYear' }
        }
      }
    ]);

    const origins = await Family.distinct('origin');
    const residences = await Family.distinct('currentResidence');

    res.status(200).json({
      success: true,
      data: {
        totalFamilies,
        totalPhotos,
        avgPhotosPerFamily: parseFloat(avgPhotosPerFamily),
        photoYearRange: yearRange.length > 0 ? {
          from: yearRange[0].minYear,
          to: yearRange[0].maxYear,
          span: yearRange[0].maxYear - yearRange[0].minYear
        } : null,
        relocationYearRange: relocationYearRange.length > 0 ? {
          from: relocationYearRange[0].minYear,
          to: relocationYearRange[0].maxYear,
          span: relocationYearRange[0].maxYear - relocationYearRange[0].minYear
        } : null,
        uniqueOrigins: origins.length,
        uniqueResidences: residences.length
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.getStatsByRelocationYear = async (req, res, next) => {
  try {
    const result = await Family.aggregate([
      {
        $lookup: {
          from: 'photorecords',
          localField: '_id',
          foreignField: 'familyId',
          as: 'photos'
        }
      },
      {
        $group: {
          _id: '$relocationYear',
          familyCount: { $sum: 1 },
          totalPhotos: { $sum: { $size: '$photos' } },
          avgFamilySize: { $avg: '$currentFamilySize' },
          families: {
            $push: {
              _id: '$_id',
              familyName: '$familyName',
              headOfHousehold: '$headOfHousehold',
              origin: '$origin',
              photoCount: { $size: '$photos' }
            }
          }
        }
      },
      {
        $project: {
          year: '$_id',
          familyCount: 1,
          totalPhotos: 1,
          avgPhotosPerFamily: {
            $cond: [
              { $eq: ['$familyCount', 0] },
              0,
              { $round: [{ $divide: ['$totalPhotos', '$familyCount'] }, 2] }
            ]
          },
          avgFamilySize: { $round: ['$avgFamilySize', 1] },
          families: 1,
          _id: 0
        }
      },
      { $sort: { year: 1 } }
    ]);

    res.status(200).json({
      success: true,
      count: result.length,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

exports.getStatsByTag = async (req, res, next) => {
  try {
    const result = await PhotoRecord.aggregate([
      { $unwind: '$tags' },
      {
        $group: {
          _id: '$tags',
          totalPhotos: { $sum: 1 },
          families: { $addToSet: '$familyId' }
        }
      },
      {
        $project: {
          tag: '$_id',
          totalPhotos: 1,
          familyCount: { $size: '$families' },
          _id: 0
        }
      },
      { $sort: { totalPhotos: -1 } }
    ]);

    const allTags = TAGS.map(tag => {
      const stat = result.find(s => s.tag === tag);
      return {
        tag,
        totalPhotos: stat ? stat.totalPhotos : 0,
        familyCount: stat ? stat.familyCount : 0
      };
    });

    res.status(200).json({
      success: true,
      data: allTags
    });
  } catch (error) {
    next(error);
  }
};

exports.getPhotosPerCapita = async (req, res, next) => {
  try {
    const result = await Family.aggregate([
      {
        $lookup: {
          from: 'photorecords',
          localField: '_id',
          foreignField: 'familyId',
          as: 'photos'
        }
      },
      {
        $project: {
          familyName: 1,
          headOfHousehold: 1,
          origin: 1,
          relocationYear: 1,
          currentFamilySize: 1,
          photoCount: { $size: '$photos' },
          photosPerCapita: {
            $cond: [
              { $eq: ['$currentFamilySize', 0] },
              0,
              { $round: [{ $divide: [{ $size: '$photos' }, '$currentFamilySize'] }, 2] }
            ]
          }
        }
      },
      { $sort: { photosPerCapita: -1 } }
    ]);

    const totalPhotos = result.reduce((sum, f) => sum + f.photoCount, 0);
    const totalPopulation = result.reduce((sum, f) => sum + f.currentFamilySize, 0);
    const overallPerCapita = totalPopulation > 0 
      ? (totalPhotos / totalPopulation).toFixed(2) 
      : 0;

    res.status(200).json({
      success: true,
      overall: {
        totalPhotos,
        totalPopulation,
        photosPerCapita: parseFloat(overallPerCapita)
      },
      count: result.length,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

exports.getMostCompleteFamilies = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;

    const result = await Family.aggregate([
      {
        $lookup: {
          from: 'photorecords',
          localField: '_id',
          foreignField: 'familyId',
          as: 'photos'
        }
      },
      {
        $project: {
          familyName: 1,
          headOfHousehold: 1,
          origin: 1,
          relocationYear: 1,
          currentResidence: 1,
          currentFamilySize: 1,
          photoCount: { $size: '$photos' },
          yearRange: {
            $cond: [
              { $gt: [{ $size: '$photos' }, 0] },
              {
                $subtract: [
                  { $max: '$photos.photoYear' },
                  { $min: '$photos.photoYear' }
                ]
              },
              0
            ]
          },
          minYear: {
            $cond: [
              { $gt: [{ $size: '$photos' }, 0] },
              { $min: '$photos.photoYear' },
              null
            ]
          },
          maxYear: {
            $cond: [
              { $gt: [{ $size: '$photos' }, 0] },
              { $max: '$photos.photoYear' },
              null
            ]
          },
          uniqueTags: {
            $size: {
              $reduce: {
                input: '$photos',
                initialValue: [],
                in: { $setUnion: ['$$value', '$$this.tags'] }
              }
            }
          },
          scenes: {
            $size: {
              $reduce: {
                input: '$photos',
                initialValue: [],
                in: { $setUnion: ['$$value', ['$$this.scene']] }
              }
            }
          }
        }
      },
      {
        $addFields: {
          completenessScore: {
            $add: [
              { $multiply: ['$photoCount', 2] },
              { $multiply: ['$yearRange', 3] },
              { $multiply: ['$uniqueTags', 5] },
              { $multiply: ['$scenes', 4] }
            ]
          }
        }
      },
      { $sort: { completenessScore: -1, photoCount: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.status(200).json({
      success: true,
      count: result.length,
      data: result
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
          _id: '$scene',
          count: { $sum: 1 },
          families: { $addToSet: '$familyId' }
        }
      },
      {
        $project: {
          scene: '$_id',
          count: 1,
          familyCount: { $size: '$families' },
          _id: 0
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
