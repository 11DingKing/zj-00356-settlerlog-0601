const storage = require("../config/storage");
const { Query, CountQuery, Aggregate, ObjectId, toObjectId } = storage;

const COLLECTION = "families";

class FamilyModel {
  static Schema = {
    familyName: { type: String, required: "请输入家庭姓氏" },
    headOfHousehold: { type: String, required: "请输入户主姓名" },
    origin: { type: String, required: "请输入原籍地址" },
    currentResidence: { type: String, required: "请输入现居地址" },
    relocationYear: {
      type: Number,
      required: "请输入搬迁年份",
      min: 1980,
      max: new Date().getFullYear(),
    },
    currentFamilySize: { type: Number, default: 1, min: 1 },
    contactInfo: { phone: String, address: String },
    notes: String,
  };

  static _validate(data) {
    const errors = [];
    const rules = {
      familyName: { required: "请输入家庭姓氏", type: "string" },
      headOfHousehold: { required: "请输入户主姓名", type: "string" },
      origin: { required: "请输入原籍地址", type: "string" },
      currentResidence: { required: "请输入现居地址", type: "string" },
      relocationYear: {
        required: "请输入搬迁年份",
        type: "number",
        min: 1980,
        max: new Date().getFullYear(),
      },
      currentFamilySize: { type: "number", min: 1 },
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
    }
    return errors;
  }

  static find(filter = {}) {
    const q = new Query(COLLECTION, filter);
    const origSort = q.sort.bind(q);
    const origLimit = q.limit.bind(q);
    const origSkip = q.skip.bind(q);
    const origPopulate = q.populate.bind(q);
    const origSelect = q.select.bind(q);
    return q;
  }

  static findById(id) {
    return storage.findById(COLLECTION, id);
  }

  static findOne(filter = {}) {
    return storage.findOne(COLLECTION, filter);
  }

  static async create(data) {
    const items = Array.isArray(data) ? data : [data];
    const allErrors = [];
    items.forEach((item, idx) => {
      const errors = FamilyModel._validate(item);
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

FamilyModel.ObjectId = ObjectId;

module.exports = FamilyModel;
