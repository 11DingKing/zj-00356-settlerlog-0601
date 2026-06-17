const Family = require('../models/Family');
const PhotoRecord = require('../models/PhotoRecord');

exports.getAllFamilies = async (req, res, next) => {
  try {
    const { relocationYear, origin, page = 1, limit = 10 } = req.query;
    
    const filter = {};
    if (relocationYear) filter.relocationYear = relocationYear;
    if (origin) filter.origin = { $regex: origin, $options: 'i' };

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
      data: families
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
        message: '未找到该家庭'
      });
    }

    const photoRecords = await PhotoRecord.find({ familyId: req.params.id })
      .sort({ photoYear: 1, photoDate: 1 });

    res.status(200).json({
      success: true,
      data: {
        family,
        photoRecords
      }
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
        message: '未找到该家庭'
      });
    }

    const photoRecords = await PhotoRecord.find({ familyId: req.params.id })
      .sort({ photoYear: 1, photoDate: 1 });

    const timeline = {
      family: {
        id: family._id,
        familyName: family.familyName,
        headOfHousehold: family.headOfHousehold,
        origin: family.origin,
        currentResidence: family.currentResidence,
        relocationYear: family.relocationYear
      },
      relocationYear: family.relocationYear,
      records: photoRecords.map(record => ({
        id: record._id,
        photoYear: record.photoYear,
        yearsSinceRelocation: record.photoYear - family.relocationYear,
        scene: record.scene,
        photoType: record.photoType,
        familySizeAtTime: record.familySizeAtTime,
        description: record.description,
        tags: record.tags,
        imageUrl: record.imageUrl
      })),
      totalRecords: photoRecords.length,
      yearSpan: photoRecords.length > 0 
        ? photoRecords[photoRecords.length - 1].photoYear - photoRecords[0].photoYear 
        : 0
    };

    res.status(200).json({
      success: true,
      data: timeline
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
      data: family
    });
  } catch (error) {
    next(error);
  }
};

exports.updateFamily = async (req, res, next) => {
  try {
    const family = await Family.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    );

    if (!family) {
      return res.status(404).json({
        success: false,
        message: '未找到该家庭'
      });
    }

    res.status(200).json({
      success: true,
      data: family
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
        message: '未找到该家庭'
      });
    }

    await PhotoRecord.deleteMany({ familyId: req.params.id });
    await Family.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: '家庭档案及关联照片记录已删除'
    });
  } catch (error) {
    next(error);
  }
};
