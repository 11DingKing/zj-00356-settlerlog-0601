const storage = require("../config/storage");
const { Query, CountQuery, Aggregate, ObjectId } = storage;
const { SCENES, PHOTO_TYPES, TAGS } = require("./constants");

const COLLECTION = "photorecords";

class PhotoRecordModel {
  static _validate(data) {
    const errors = [];
    const rules = {
      familyId: { required: "请关联家庭" },
      photoYear: {
        required: "请输入拍摄年份",
        type: "number",
        min: 1980,
        max: new Date().getFullYear(),
      },
      scene: {
        required: "请选择拍摄场景",
        enum: SCENES,
        enumMsg: `场景必须是以下之一: ${SCENES.join(", ")}`,
      },
      photoType: {
        required: "请选择照片类型",
        enum: PHOTO_TYPES,
        enumMsg: `照片类型必须是以下之一: ${PHOTO_TYPES.join(", ")}`,
      },
      familySizeAtTime: {
        required: "请输入当时的家庭人口",
        type: "number",
        min: 1,
      },
    };

    for (const [field, rule] of Object.entries(rules)) {
      const value = data[field];
      if (
        rule.required &&
        (value === undefined || value === null || value === "")
      ) {
        errors.push(rule.required);
        continue;
      }
      if (value === undefined || value === null) continue;
      if (rule.type === "number") {
        const num = Number(value);
        if (isNaN(num)) {
          errors.push(`${field}必须是数字`);
          continue;
        }
        if (rule.min !== undefined && num < rule.min) {
          errors.push(`${field}不能小于${rule.min}`);
        }
        if (rule.max !== undefined && num > rule.max) {
          errors.push(`${field}不能大于${rule.max}`);
        }
      }
      if (rule.enum && !rule.enum.includes(value)) {
        errors.push(rule.enumMsg);
      }
    }

    if (data.tags && Array.isArray(data.tags)) {
      for (const tag of data.tags) {
        if (!TAGS.includes(tag)) {
          errors.push(`标签必须是以下之一: ${TAGS.join(", ")}`);
          break;
        }
      }
    }

    return errors;
  }

  static find(filter = {}) {
    return new Query(COLLECTION, filter);
  }

  static findById(id, options = {}) {
    if (options.populate) {
      return storage.findById(COLLECTION, id, options);
    }
    return storage.findById(COLLECTION, id);
  }

  static findOne(filter = {}) {
    return storage.findOne(COLLECTION, filter);
  }

  static async create(data) {
    const items = Array.isArray(data) ? data : [data];
    const allErrors = [];
    items.forEach((item, idx) => {
      const errors = PhotoRecordModel._validate(item);
      if (errors.length > 0) {
        allErrors.push(`第${idx + 1}条: ${errors.join(", ")}`);
      }
    });
    if (allErrors.length > 0) {
      const err = new Error("验证失败: " + allErrors.join("; "));
      err.name = "ValidationError";
      throw err;
    }
    return storage.create(COLLECTION, data);
  }

  static findByIdAndUpdate(id, update, options = {}) {
    return storage.findByIdAndUpdate(COLLECTION, id, update, options);
  }

  static findByIdAndDelete(id) {
    return storage.findByIdAndDelete(COLLECTION, id);
  }

  static deleteMany(filter = {}) {
    return storage.deleteMany(COLLECTION, filter);
  }

  static countDocuments(filter = {}) {
    return new CountQuery(COLLECTION, filter);
  }

  static distinct(field, filter = {}) {
    return storage.distinct(COLLECTION, field, filter);
  }

  static aggregate(pipeline = []) {
    return new Aggregate(COLLECTION, pipeline);
  }

  static populate(docs, options) {
    return storage.applyPopulate
      ? storage.applyPopulate(docs, options, COLLECTION)
      : Promise.resolve(docs);
  }
}

PhotoRecordModel.ObjectId = ObjectId;

module.exports = PhotoRecordModel;
