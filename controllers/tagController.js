const PhotoRecord = require('../models/PhotoRecord');
const { TAGS } = require('../models/constants');

exports.getAllTags = async (req, res, next) => {
  try {
    const tagStats = await PhotoRecord.aggregate([
      { $unwind: '$tags' },
      {
        $group: {
          _id: '$tags',
          count: { $sum: 1 },
          families: { $addToSet: '$familyId' }
        }
      },
      {
        $project: {
          tag: '$_id',
          count: 1,
          familyCount: { $size: '$families' },
          _id: 0
        }
      },
      { $sort: { count: -1 } }
    ]);

    const allTags = TAGS.map(tag => {
      const stat = tagStats.find(s => s.tag === tag);
      return {
        tag,
        count: stat ? stat.count : 0,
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

exports.getPhotosByTag = async (req, res, next) => {
  try {
    const { tag } = req.params;
    const { page = 1, limit = 20, groupByFamily = false } = req.query;

    if (groupByFamily === 'true') {
      const result = await PhotoRecord.aggregate([
        { $match: { tags: tag } },
        { $sort: { photoYear: 1 } },
        {
          $group: {
            _id: '$familyId',
            records: {
              $push: {
                _id: '$_id',
                photoYear: '$photoYear',
                scene: '$scene',
                photoType: '$photoType',
                description: '$description',
                imageUrl: '$imageUrl',
                familySizeAtTime: '$familySizeAtTime'
              }
            },
            count: { $sum: 1 },
            earliestYear: { $first: '$photoYear' },
            latestYear: { $last: '$photoYear' }
          }
        },
        {
          $lookup: {
            from: 'families',
            localField: '_id',
            foreignField: '_id',
            as: 'family'
          }
        },
        { $unwind: '$family' },
        {
          $project: {
            _id: 0,
            family: {
              _id: '$family._id',
              familyName: '$family.familyName',
              headOfHousehold: '$family.headOfHousehold',
              origin: '$family.origin',
              relocationYear: '$family.relocationYear'
            },
            records: 1,
            count: 1,
            earliestYear: 1,
            latestYear: 1,
            yearSpan: { $subtract: ['$latestYear', '$earliestYear'] }
          }
        },
        { $sort: { count: -1 } }
      ]);

      res.status(200).json({
        success: true,
        tag,
        familyGroups: result.length,
        totalRecords: result.reduce((sum, r) => sum + r.count, 0),
        data: result
      });
    } else {
      const photoRecords = await PhotoRecord.find({ tags: tag })
        .populate('familyId', 'familyName headOfHousehold origin relocationYear')
        .sort({ photoYear: 1 })
        .limit(limit * 1)
        .skip((page - 1) * limit);

      const total = await PhotoRecord.countDocuments({ tags: tag });
      const families = [...new Set(photoRecords.map(p => p.familyId._id.toString()))];

      res.status(200).json({
        success: true,
        tag,
        count: photoRecords.length,
        total,
        familiesInvolved: families.length,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
        data: photoRecords
      });
    }
  } catch (error) {
    next(error);
  }
};

exports.getTagTimeline = async (req, res, next) => {
  try {
    const { tag } = req.params;

    const timeline = await PhotoRecord.aggregate([
      { $match: { tags: tag } },
      { $sort: { photoYear: 1 } },
      {
        $group: {
          _id: '$photoYear',
          count: { $sum: 1 },
          families: { $addToSet: '$familyId' },
          records: {
            $push: {
              _id: '$_id',
              familyId: '$familyId',
              scene: '$scene',
              description: '$description',
              imageUrl: '$imageUrl'
            }
          }
        }
      },
      {
        $lookup: {
          from: 'families',
          localField: 'records.familyId',
          foreignField: '_id',
          as: 'familyDetails'
        }
      },
      {
        $project: {
          year: '$_id',
          count: 1,
          familyCount: { $size: '$families' },
          records: {
            $map: {
              input: '$records',
              as: 'record',
              in: {
                _id: '$$record._id',
                scene: '$$record.scene',
                description: '$$record.description',
                imageUrl: '$$record.imageUrl',
                family: {
                  $arrayElemAt: [
                    {
                      $filter: {
                        input: '$familyDetails',
                        as: 'fd',
                        cond: { $eq: ['$$fd._id', '$$record.familyId'] }
                      }
                    },
                    0
                  ]
                }
              }
            }
          },
          _id: 0
        }
      },
      {
        $project: {
          year: 1,
          count: 1,
          familyCount: 1,
          'records.family._id': 1,
          'records.family.familyName': 1,
          'records.family.headOfHousehold': 1,
          'records._id': 1,
          'records.scene': 1,
          'records.description': 1,
          'records.imageUrl': 1
        }
      },
      { $sort: { year: 1 } }
    ]);

    res.status(200).json({
      success: true,
      tag,
      yearCount: timeline.length,
      totalRecords: timeline.reduce((sum, y) => sum + y.count, 0),
      data: timeline
    });
  } catch (error) {
    next(error);
  }
};
