const Family = require('../models/Family');
const PhotoRecord = require('../models/PhotoRecord');
const { TAGS } = require('../models/constants');

exports.getDashboard = async (req, res, next) => {
  try {
    const { familyCount = 5 } = req.query;

    const overviewPromise = Family.aggregate([
      {
        $lookup: {
          from: 'photorecords',
          localField: '_id',
          foreignField: 'familyId',
          as: 'photos'
        }
      },
      {
        $match: {
          photos: { $exists: true, $not: { $size: 0 } }
        }
      },
      {
        $project: {
          familyName: 1,
          headOfHousehold: 1,
          origin: 1,
          currentResidence: 1,
          relocationYear: 1,
          currentFamilySize: 1,
          photoCount: { $size: '$photos' },
          yearRange: {
            $cond: [
              { $gt: [{ $size: '$photos' }, 0] },
              { $subtract: [{ $max: '$photos.photoYear' }, { $min: '$photos.photoYear' }] },
              0
            ]
          }
        }
      },
      { $sort: { yearRange: -1, photoCount: -1 } },
      { $limit: parseInt(familyCount) }
    ]);

    const statsPromise = Promise.all([
      Family.countDocuments(),
      PhotoRecord.countDocuments(),
      PhotoRecord.aggregate([
        { $unwind: '$tags' },
        {
          $group: {
            _id: '$tags',
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } }
      ]),
      Family.aggregate([
        {
          $group: {
            _id: '$relocationYear',
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const featuredFamilies = await overviewPromise;
    const [totalFamilies, totalPhotos, tagStats, yearStats] = await statsPromise;

    const familyTimelines = await Promise.all(
      featuredFamilies.map(async family => {
        const photoRecords = await PhotoRecord.find({ familyId: family._id })
          .sort({ photoYear: 1 });

        const records = photoRecords.map(record => ({
          _id: record._id,
          photoYear: record.photoYear,
          yearsSinceRelocation: record.photoYear - family.relocationYear,
          scene: record.scene,
          photoType: record.photoType,
          familySizeAtTime: record.familySizeAtTime,
          description: record.description,
          tags: record.tags,
          imageUrl: record.imageUrl
        }));

        const contrastRecords = records.filter(r => r.tags.includes('安居')) || [];
        const beforeAndAfter = {
          earliest: records.length > 0 ? records[0] : null,
          latest: records.length > 0 ? records[records.length - 1] : null,
          hasContrast: contrastRecords.length >= 2
        };

        return {
          family: {
            _id: family._id,
            familyName: family.familyName,
            headOfHousehold: family.headOfHousehold,
            origin: family.origin,
            currentResidence: family.currentResidence,
            relocationYear: family.relocationYear,
            currentFamilySize: family.currentFamilySize,
            photoCount: family.photoCount,
            yearSpan: family.yearRange
          },
          timeline: {
            relocationYear: family.relocationYear,
            records,
            totalRecords: records.length,
            yearSpan: family.yearRange,
            beforeAndAfter
          }
        };
      })
    );

    const tagSummary = TAGS.map(tag => {
      const stat = tagStats.find(s => s._id === tag);
      return {
        tag,
        count: stat ? stat.count : 0
      };
    });

    const yearSummary = yearStats.map(y => ({
      year: y._id,
      familyCount: y.count
    }));

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalFamilies,
          totalPhotos,
          avgPhotosPerFamily: totalFamilies > 0 ? parseFloat((totalPhotos / totalFamilies).toFixed(2)) : 0,
          featuredFamilyCount: familyTimelines.length
        },
        tagDistribution: {
          byTag: tagSummary,
          byRelocationYear: yearSummary
        },
        featuredTimelines: familyTimelines
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.getContrastView = async (req, res, next) => {
  try {
    const { limit = 3 } = req.query;

    const families = await Family.aggregate([
      {
        $lookup: {
          from: 'photorecords',
          localField: '_id',
          foreignField: 'familyId',
          as: 'photos'
        }
      },
      {
        $match: {
          'photos.tags': '安居'
        }
      },
      {
        $project: {
          familyName: 1,
          headOfHousehold: 1,
          origin: 1,
          currentResidence: 1,
          relocationYear: 1,
          photos: {
            $filter: {
              input: '$photos',
              as: 'photo',
              cond: { $in: ['安居', '$$photo.tags'] }
            }
          },
          photoCount: {
            $size: {
              $filter: {
                input: '$photos',
                as: 'photo',
                cond: { $in: ['安居', '$$photo.tags'] }
              }
            }
          }
        }
      },
      {
        $match: {
          photoCount: { $gte: 2 }
        }
      },
      { $sort: { photoCount: -1 } },
      { $limit: parseInt(limit) }
    ]);

    const result = families.map(family => {
      const sortedPhotos = family.photos.sort((a, b) => a.photoYear - b.photoYear);

      return {
        family: {
          _id: family._id,
          familyName: family.familyName,
          headOfHousehold: family.headOfHousehold,
          origin: family.origin,
          currentResidence: family.currentResidence,
          relocationYear: family.relocationYear
        },
        before: {
          photo: sortedPhotos[0],
          description: '搬迁初期 - 土坯房前，风沙扑面'
        },
        after: {
          photo: sortedPhotos[sortedPhotos.length - 1],
          description: '如今 - 新居门口，绿树成荫'
        },
        yearSpan: sortedPhotos[sortedPhotos.length - 1].photoYear - sortedPhotos[0].photoYear,
        contrastDescription: `从 ${sortedPhotos[0].photoYear} 年到 ${sortedPhotos[sortedPhotos.length - 1].photoYear} 年，${sortedPhotos.length} 年间的变化`
      };
    });

    res.status(200).json({
      success: true,
      count: result.length,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
