const PhotoRecord = require('../models/PhotoRecord');
const Family = require('../models/Family');

exports.getAllPhotoRecords = async (req, res, next) => {
  try {
    const { 
      familyId, 
      photoYear, 
      scene, 
      tag, 
      page = 1, 
      limit = 20,
      sortBy = 'photoYear',
      sortOrder = 'asc'
    } = req.query;

    const filter = {};
    if (familyId) filter.familyId = familyId;
    if (photoYear) filter.photoYear = photoYear;
    if (scene) filter.scene = scene;
    if (tag) filter.tags = tag;

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const photoRecords = await PhotoRecord.find(filter)
      .populate('familyId', 'familyName headOfHousehold origin relocationYear')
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
      data: photoRecords
    });
  } catch (error) {
    next(error);
  }
};

exports.getPhotoRecordById = async (req, res, next) => {
  try {
    const photoRecord = await PhotoRecord.findById(req.params.id)
      .populate('familyId', 'familyName headOfHousehold origin relocationYear currentResidence');

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: '未找到该照片记录'
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord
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
        message: '未找到该家庭'
      });
    }

    const photoRecord = await PhotoRecord.create(req.body);
    await photoRecord.populate('familyId', 'familyName headOfHousehold');

    res.status(201).json({
      success: true,
      data: photoRecord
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
        runValidators: true
      }
    ).populate('familyId', 'familyName headOfHousehold');

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: '未找到该照片记录'
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord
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
        message: '未找到该照片记录'
      });
    }

    res.status(200).json({
      success: true,
      message: '照片记录已删除'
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
      { new: true, runValidators: true }
    );

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: '未找到该照片记录'
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord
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
      { new: true }
    );

    if (!photoRecord) {
      return res.status(404).json({
        success: false,
        message: '未找到该照片记录'
      });
    }

    res.status(200).json({
      success: true,
      data: photoRecord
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
      .populate('familyId', 'familyName headOfHousehold origin relocationYear')
      .sort({ photoYear: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const families = [...new Set(photoRecords.map(p => p.familyId._id.toString()))];

    const total = await PhotoRecord.countDocuments({ tags: tag });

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
  } catch (error) {
    next(error);
  }
};
