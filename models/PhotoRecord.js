const mongoose = require('mongoose');
const { SCENES, PHOTO_TYPES, TAGS } = require('./constants');

const photoRecordSchema = new mongoose.Schema({
  familyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Family',
    required: [true, '请关联家庭']
  },
  photoYear: {
    type: Number,
    required: [true, '请输入拍摄年份'],
    min: 1980,
    max: new Date().getFullYear()
  },
  photoDate: {
    type: Date,
    description: '精确拍摄日期，如果已知'
  },
  scene: {
    type: String,
    required: [true, '请选择拍摄场景'],
    enum: {
      values: SCENES,
      message: '场景必须是以下之一: ' + SCENES.join(', ')
    }
  },
  photoType: {
    type: String,
    required: [true, '请选择照片类型'],
    enum: {
      values: PHOTO_TYPES,
      message: '照片类型必须是以下之一: ' + PHOTO_TYPES.join(', ')
    }
  },
  familySizeAtTime: {
    type: Number,
    required: [true, '请输入当时的家庭人口'],
    min: 1
  },
  familyMembers: [{
    name: String,
    relationship: String,
    age: Number
  }],
  description: {
    type: String,
    trim: true,
    description: '照片描述，记录当时的故事'
  },
  imageUrl: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    enum: {
      values: TAGS,
      message: '标签必须是以下之一: ' + TAGS.join(', ')
    }
  }],
  photographer: {
    type: String,
    trim: true
  },
  location: {
    type: String,
    trim: true,
    description: '拍摄具体地点'
  }
}, {
  timestamps: true
});

photoRecordSchema.index({ familyId: 1, photoYear: 1 });
photoRecordSchema.index({ photoYear: 1 });
photoRecordSchema.index({ tags: 1 });
photoRecordSchema.index({ scene: 1 });

module.exports = mongoose.model('PhotoRecord', photoRecordSchema);
