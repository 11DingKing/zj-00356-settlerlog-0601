const mongoose = require('mongoose');

const familySchema = new mongoose.Schema({
  familyName: {
    type: String,
    required: [true, '请输入家庭姓氏'],
    trim: true
  },
  headOfHousehold: {
    type: String,
    required: [true, '请输入户主姓名'],
    trim: true
  },
  origin: {
    type: String,
    required: [true, '请输入原籍地址'],
    trim: true,
    description: '原籍，如西吉县白崖乡'
  },
  currentResidence: {
    type: String,
    required: [true, '请输入现居地址'],
    trim: true,
    description: '现居住地，如闽宁镇福宁村'
  },
  relocationYear: {
    type: Number,
    required: [true, '请输入搬迁年份'],
    min: 1980,
    max: new Date().getFullYear()
  },
  currentFamilySize: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  contactInfo: {
    phone: String,
    address: String
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

familySchema.virtual('photoRecords', {
  ref: 'PhotoRecord',
  localField: '_id',
  foreignField: 'familyId'
});

familySchema.index({ relocationYear: 1 });
familySchema.index({ origin: 1 });
familySchema.index({ familyName: 1, headOfHousehold: 1 });

module.exports = mongoose.model('Family', familySchema);
