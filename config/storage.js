const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.join(__dirname, "..", "data");
const DB_FILE = path.join(DATA_DIR, "database.json");

class ObjectId {
  constructor(id) {
    if (id) {
      this._str = String(id);
    } else {
      this._str = crypto.randomBytes(12).toString("hex");
    }
  }

  toString() {
    return this._str;
  }

  toHexString() {
    return this._str;
  }

  toJSON() {
    return this._str;
  }

  equals(other) {
    if (!other) return false;
    return this._str === String(other);
  }

  valueOf() {
    return this._str;
  }

  [Symbol.toPrimitive](hint) {
    return this._str;
  }
}

ObjectId.fromString = function (str) {
  return new ObjectId(str);
};

let dbInstance = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDatabase() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return {
      families: [],
      photorecords: [],
      _meta: { createdAt: new Date().toISOString() },
    };
  }
  try {
    const data = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(data);
    return parsed;
  } catch (e) {
    console.error("读取数据库文件失败，使用空数据库:", e.message);
    return {
      families: [],
      photorecords: [],
      _meta: { createdAt: new Date().toISOString() },
    };
  }
}

function saveDatabase(db) {
  ensureDataDir();
  db._meta = db._meta || {};
  db._meta.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
}

function getDB() {
  if (!dbInstance) {
    dbInstance = loadDatabase();
  }
  return dbInstance;
}

function strId(id) {
  if (id === null || id === undefined) return id;
  if (id instanceof ObjectId) return id.toString();
  if (typeof id === "object" && id._str) return id._str;
  if (typeof id === "object" && id._id) return strId(id._id);
  return String(id);
}

function normDocId(doc) {
  if (!doc) return doc;
  if (Array.isArray(doc)) return doc.map(normDocId);
  if (typeof doc !== "object") return doc;
  const result = { ...doc };
  if (result._id !== undefined) result._id = strId(result._id);
  if (result.familyId !== undefined) result.familyId = strId(result.familyId);
  return result;
}

function getNestedValue(obj, pathStr) {
  const parts = pathStr.split(".");
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const results = [];
      for (const item of current) {
        const v = item === null || item === undefined ? undefined : item[part];
        if (v !== undefined) {
          if (Array.isArray(v)) results.push(...v);
          else results.push(v);
        }
      }
      current = results.length ? results : undefined;
    } else {
      current = current[part];
    }
  }
  return current;
}

function nestedArrayContains(obj, pathStr, targetValue) {
  const parts = pathStr.split(".");
  function walk(item, level) {
    if (level >= parts.length) {
      if (Array.isArray(item)) {
        return item.some((x) => valsEqual(x, targetValue));
      }
      return valsEqual(item, targetValue);
    }
    if (item === null || item === undefined) return false;
    const part = parts[level];
    if (Array.isArray(item)) {
      return item.some((subItem) => walk(subItem, level));
    }
    if (typeof item === "object") {
      return walk(item[part], level + 1);
    }
    return false;
  }
  return walk(obj, 0);
}

function setNestedValue(obj, pathStr, value) {
  const parts = pathStr.split(".");
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (current[parts[i]] === undefined) {
      current[parts[i]] = {};
    }
    current = current[parts[i]];
  }
  current[parts[parts.length - 1]] = value;
}

function deleteNestedValue(obj, pathStr) {
  const parts = pathStr.split(".");
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (current[parts[i]] === undefined) return;
    current = current[parts[i]];
  }
  delete current[parts[parts.length - 1]];
}

function valsEqual(a, b) {
  const sa = strId(a);
  const sb = strId(b);
  if (sa === sb) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch (e) {
    return false;
  }
}

function evaluateOperator(docValue, op, opValue) {
  const dvNum = Number(docValue);
  const ovNum = Number(opValue);

  switch (op) {
    case "$eq":
      return valsEqual(docValue, opValue);
    case "$ne":
      return !valsEqual(docValue, opValue);
    case "$gt":
      return dvNum > ovNum;
    case "$gte":
      return dvNum >= ovNum;
    case "$lt":
      return dvNum < ovNum;
    case "$lte":
      return dvNum <= ovNum;
    case "$in": {
      const arr = Array.isArray(opValue) ? opValue : [opValue];
      if (Array.isArray(docValue)) {
        return docValue.some((dv) => arr.some((ov) => valsEqual(dv, ov)));
      }
      return arr.some((ov) => valsEqual(docValue, ov));
    }
    case "$nin": {
      const arr = Array.isArray(opValue) ? opValue : [opValue];
      if (Array.isArray(docValue)) {
        return !docValue.some((dv) => arr.some((ov) => valsEqual(dv, ov)));
      }
      return !arr.some((ov) => valsEqual(docValue, ov));
    }
    case "$exists":
      return opValue ? docValue !== undefined : docValue === undefined;
    case "$size":
      return Array.isArray(docValue) && docValue.length === Number(opValue);
    case "$not": {
      const innerKey = Object.keys(opValue)[0];
      if (!innerKey) return true;
      return !matchCondition({ [innerKey]: docValue }, opValue);
    }
    default:
      return valsEqual(docValue, opValue);
  }
}

function matchCondition(doc, condition) {
  if (!condition || Object.keys(condition).length === 0) return true;

  for (const [key, value] of Object.entries(condition)) {
    if (key === "$and") {
      if (
        !Array.isArray(value) ||
        !value.every((cond) => matchCondition(doc, cond))
      )
        return false;
      continue;
    }
    if (key === "$or") {
      if (
        !Array.isArray(value) ||
        !value.some((cond) => matchCondition(doc, cond))
      )
        return false;
      continue;
    }
    if (key === "$nor") {
      if (
        Array.isArray(value) &&
        value.some((cond) => matchCondition(doc, cond))
      )
        return false;
      continue;
    }

    const docValue = getNestedValue(doc, key);

    if (value instanceof RegExp) {
      if (docValue === undefined || docValue === null) return false;
      try {
        if (!value.test(String(docValue))) return false;
        continue;
      } catch (e) {
        return false;
      }
    }

    if (value instanceof ObjectId) {
      if (!valsEqual(docValue, value)) return false;
      continue;
    }

    if (
      typeof value === "object" &&
      value !== null &&
      !(value instanceof Date)
    ) {
      const hasOperators = Object.keys(value).some((k) => k.startsWith("$"));
      if (hasOperators) {
        if (value.$regex !== undefined) {
          const pattern = value.$regex;
          const flags = value.$options || "";
          if (docValue === undefined || docValue === null) return false;
          try {
            const regex = new RegExp(pattern, flags);
            if (!regex.test(String(docValue))) return false;
          } catch (e) {
            return false;
          }
          continue;
        }
        let opOk = true;
        for (const [op, opValue] of Object.entries(value)) {
          if (op === "$options") continue;
          if (!evaluateOperator(docValue, op, opValue)) {
            opOk = false;
            break;
          }
        }
        if (!opOk) return false;
        continue;
      }
    }

    if (Array.isArray(value)) {
      if (!Array.isArray(docValue) || docValue.length !== value.length)
        return false;
      for (let i = 0; i < value.length; i++) {
        if (!valsEqual(docValue[i], value[i])) return false;
      }
      continue;
    }

    if (Array.isArray(docValue)) {
      if (!docValue.some((item) => valsEqual(item, value))) return false;
      continue;
    }

    if (docValue === undefined || docValue === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }

    if (value instanceof Date) {
      const docDate = docValue instanceof Date ? docValue : new Date(docValue);
      if (docDate.getTime() !== value.getTime()) return false;
      continue;
    }

    if (!valsEqual(docValue, value)) return false;
  }

  return true;
}

function applySelect(doc, select) {
  if (!select) return doc;
  if (typeof select === "string") {
    const fields = select.split(/\s+/);
    select = {};
    fields.forEach((f) => {
      if (f.startsWith("-")) {
        select[f.slice(1)] = 0;
      } else {
        select[f] = 1;
      }
    });
  }
  if (!Object.keys(select).length) return doc;

  const isInclude = Object.values(select).some((v) => v === 1);
  const result = {};

  if (isInclude) {
    for (const [key, val] of Object.entries(doc)) {
      if (select[key] === 1 || (key === "_id" && select._id !== 0)) {
        result[key] = val;
      }
    }
    if (select._id !== 0 && doc._id !== undefined) result._id = doc._id;
  } else {
    Object.assign(result, doc);
    for (const [key, val] of Object.entries(select)) {
      if (val === 0 || val === false) {
        delete result[key];
      }
    }
  }
  return result;
}

async function applyPopulate(docs, populateOptions) {
  const populates = Array.isArray(populateOptions)
    ? populateOptions
    : [populateOptions];
  if (!populates.length) return docs;

  return Promise.all(
    docs.map(async (doc) => {
      let result = { ...doc };
      for (const pop of populates) {
        let popPath, popSelect, popModel;
        if (typeof pop === "string") {
          popPath = pop;
        } else {
          popPath = pop.path;
          popSelect = pop.select;
          popModel = pop.model;
        }
        if (!popPath) continue;

        const refId = strId(result[popPath]);
        if (!refId) continue;

        const collName =
          popModel || (popPath === "familyId" ? "families" : null);
        if (!collName) continue;

        const { docs: refDocs } = await find(collName, { _id: refId });
        if (refDocs.length > 0) {
          let ref = refDocs[0];
          if (popSelect) ref = applySelect(ref, popSelect);
          result[popPath] = ref;
        }
      }
      return result;
    }),
  );
}

async function find(collectionName, filter = {}, options = {}) {
  const db = getDB();
  const collection = db[collectionName] || [];

  let results = collection
    .map(normDocId)
    .filter((doc) => matchCondition(doc, filter));

  if (options.sort) {
    const sortKeys = Object.keys(options.sort);
    results.sort((a, b) => {
      for (const key of sortKeys) {
        const aVal = getNestedValue(a, key);
        const bVal = getNestedValue(b, key);
        const dir = options.sort[key] >= 0 ? 1 : -1;
        const aNum = Number(aVal),
          bNum = Number(bVal);
        if (!isNaN(aNum) && !isNaN(bNum)) {
          if (aNum !== bNum) return (aNum - bNum) * dir;
        } else {
          const aStr = String(aVal || ""),
            bStr = String(bVal || "");
          if (aStr < bStr) return -1 * dir;
          if (aStr > bStr) return 1 * dir;
        }
      }
      return 0;
    });
  }

  const total = results.length;

  if (options.skip !== undefined && options.skip !== null) {
    results = results.slice(Number(options.skip));
  }
  if (
    options.limit !== undefined &&
    options.limit !== null &&
    Number(options.limit) > 0
  ) {
    results = results.slice(0, Number(options.limit));
  }

  let finalResults = results;

  if (options.populate) {
    finalResults = await applyPopulate(finalResults, options.populate);
  }
  if (options.select) {
    finalResults = finalResults.map((r) => applySelect(r, options.select));
  }

  return { docs: finalResults, total };
}

async function findById(collectionName, id, options = {}) {
  const sid = strId(id);
  if (!sid) return null;
  const { docs } = await find(collectionName, { _id: sid }, options);
  return docs.length > 0 ? docs[0] : null;
}

async function findOne(collectionName, filter = {}, options = {}) {
  const { docs } = await find(collectionName, filter, { ...options, limit: 1 });
  return docs.length > 0 ? docs[0] : null;
}

async function create(collectionName, data) {
  const db = getDB();
  if (!db[collectionName]) db[collectionName] = [];

  const items = Array.isArray(data) ? data : [data];
  const created = [];
  const now = new Date().toISOString();

  for (const item of items) {
    const doc = normDocId({ ...item });
    doc._id = strId(item._id) || crypto.randomBytes(12).toString("hex");
    doc.createdAt = item.createdAt || now;
    doc.updatedAt = item.updatedAt || now;
    db[collectionName].push(doc);

    const docClone = { ...doc };
    docClone.populate = async function (path, select) {
      const [populated] = await applyPopulate(
        [this],
        path ? [{ path, select }] : null,
      );
      Object.assign(this, populated);
      return this;
    };
    created.push(docClone);
  }

  saveDatabase(db);
  return Array.isArray(data) ? created : created[0];
}

function applyUpdate(doc, update) {
  const result = { ...doc };

  for (const [op, value] of Object.entries(update)) {
    if (!op.startsWith("$")) {
      result[op] = value;
      continue;
    }
    switch (op) {
      case "$set":
        for (const [k, v] of Object.entries(value))
          setNestedValue(result, k, v);
        break;
      case "$unset":
        for (const k of Object.keys(value)) deleteNestedValue(result, k);
        break;
      case "$inc":
        for (const [k, v] of Object.entries(value)) {
          const cur = Number(getNestedValue(result, k)) || 0;
          setNestedValue(result, k, cur + Number(v));
        }
        break;
      case "$push":
        for (const [k, v] of Object.entries(value)) {
          const arr = getNestedValue(result, k) || [];
          if (!Array.isArray(arr)) break;
          if (v && v.$each) arr.push(...v.$each);
          else arr.push(v);
          setNestedValue(result, k, arr);
        }
        break;
      case "$addToSet":
        for (const [k, v] of Object.entries(value)) {
          let arr = getNestedValue(result, k) || [];
          if (!Array.isArray(arr)) arr = [];
          const items = v && v.$each ? v.$each : [v];
          for (const item of items) {
            if (!arr.some((e) => valsEqual(e, item))) arr.push(item);
          }
          setNestedValue(result, k, arr);
        }
        break;
      case "$pull":
        for (const [k, v] of Object.entries(value)) {
          let arr = getNestedValue(result, k) || [];
          if (!Array.isArray(arr)) break;
          if (
            typeof v === "object" &&
            v !== null &&
            Object.keys(v).some((k) => k.startsWith("$"))
          ) {
            arr = arr.filter((item) => !matchCondition(item, v));
          } else {
            arr = arr.filter((item) => !valsEqual(item, v));
          }
          setNestedValue(result, k, arr);
        }
        break;
    }
  }
  return result;
}

const validators = {
  families: {
    familyName: { required: "请输入家庭姓氏" },
    headOfHousehold: { required: "请输入户主姓名" },
    origin: { required: "请输入原籍地址" },
    currentResidence: { required: "请输入现居地址" },
    relocationYear: {
      required: "请输入搬迁年份",
      type: "number",
      min: 1980,
      max: new Date().getFullYear(),
    },
    currentFamilySize: { type: "number", min: 1 },
  },
  photorecords: {
    familyId: { required: "请关联家庭" },
    photoYear: {
      required: "请输入拍摄年份",
      type: "number",
      min: 1980,
      max: new Date().getFullYear(),
    },
    scene: { required: "请选择拍摄场景" },
    photoType: { required: "请选择照片类型" },
    familySizeAtTime: {
      required: "请输入当时的家庭人口",
      type: "number",
      min: 1,
    },
  },
};

function validateDocument(collectionName, doc) {
  const errors = [];
  const rules = validators[collectionName];
  if (!rules) return errors;
  for (const [field, rule] of Object.entries(rules)) {
    const value = doc[field];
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
      if (rule.min !== undefined && num < rule.min)
        errors.push(`${field}不能小于${rule.min}`);
      if (rule.max !== undefined && num > rule.max)
        errors.push(`${field}不能大于${rule.max}`);
    }
  }
  return errors;
}

function findByIdAndUpdate(collectionName, id, update, options = {}) {
  const populateList = [];
  let selectFields = null;
  const mergedOptions = { ...options };

  const thenable = {
    populate(path, select) {
      populateList.push({ path, select });
      return thenable;
    },
    select(fields) {
      selectFields = fields;
      return thenable;
    },
    lean() {
      return thenable;
    },
    then(onFulfilled, onRejected) {
      return (async () => {
        const db = getDB();
        const collection = db[collectionName] || [];
        const sid = strId(id);
        const index = collection.findIndex((d) => strId(d._id) === sid);
        if (index === -1) return null;

        let doc = { ...collection[index] };
        doc = applyUpdate(doc, update);
        doc.updatedAt = new Date().toISOString();

        if (mergedOptions.runValidators) {
          const errors = validateDocument(collectionName, doc);
          if (errors.length > 0) {
            const err = new Error("验证失败: " + errors.join(", "));
            err.name = "ValidationError";
            throw err;
          }
        }

        collection[index] = doc;
        saveDatabase(db);

        let result = mergedOptions.new
          ? normDocId(doc)
          : normDocId(collection[index]);
        const allPopulate = [
          ...(mergedOptions.populate || []),
          ...populateList,
        ];
        if (allPopulate.length)
          [result] = await applyPopulate([result], allPopulate);
        if (selectFields || mergedOptions.select) {
          result = applySelect(result, selectFields || mergedOptions.select);
        }
        if (result) {
          result.populate = async function (path, select) {
            const [p] = await applyPopulate(
              [this],
              path ? [{ path, select }] : null,
            );
            Object.assign(this, p);
            return this;
          };
        }
        return result;
      })().then(onFulfilled, onRejected);
    },
  };
  return thenable;
}

async function findByIdAndDelete(collectionName, id) {
  const db = getDB();
  const collection = db[collectionName] || [];
  const sid = strId(id);
  const index = collection.findIndex((d) => strId(d._id) === sid);
  if (index === -1) return null;
  const [deleted] = collection.splice(index, 1);
  saveDatabase(db);
  return normDocId(deleted);
}

async function deleteMany(collectionName, filter = {}) {
  const db = getDB();
  const collection = db[collectionName] || [];
  const before = collection.length;
  db[collectionName] = collection.filter(
    (doc) => !matchCondition(normDocId(doc), filter),
  );
  const deleted = before - db[collectionName].length;
  saveDatabase(db);
  return { deletedCount: deleted };
}

async function countDocuments(collectionName, filter = {}) {
  const { total } = await find(collectionName, filter);
  return total;
}

async function distinct(collectionName, field, filter = {}) {
  const { docs } = await find(collectionName, filter);
  const set = new Set();
  for (const doc of docs) {
    const v = getNestedValue(doc, field);
    if (v !== undefined && v !== null) set.add(JSON.stringify(v));
  }
  return Array.from(set).map((s) => JSON.parse(s));
}

function numValue(v) {
  if (v === null || v === undefined || isNaN(Number(v))) return 0;
  return Number(v);
}

function evaluateExpression(doc, expr) {
  if (expr === null || expr === undefined) return expr;
  if (typeof expr === "string" && expr.startsWith("$")) {
    if (expr.startsWith("$$")) {
      return getNestedValue(doc, expr.slice(2));
    }
    if (expr === "$_id") return doc._id;
    return getNestedValue(doc, expr.slice(1));
  }
  if (Array.isArray(expr)) return expr.map((e) => evaluateExpression(doc, e));
  if (typeof expr !== "object") return expr;

  const keys = Object.keys(expr);
  const hasOp = keys.some((k) => k.startsWith("$"));
  if (!hasOp) {
    const result = {};
    for (const k of keys) {
      result[k] = evaluateExpression(doc, expr[k]);
    }
    return result;
  }

  for (const [op, args] of Object.entries(expr)) {
    switch (op) {
      case "$sum": {
        if (Array.isArray(args))
          return args.reduce(
            (a, arg) => a + numValue(evaluateExpression(doc, arg)),
            0,
          );
        if (typeof args === "string" && args.startsWith("$")) {
          const v = evaluateExpression(doc, args);
          return Array.isArray(v)
            ? v.reduce((s, x) => s + numValue(x), 0)
            : numValue(v);
        }
        return numValue(args);
      }
      case "$avg": {
        const values = Array.isArray(args)
          ? args.map((a) => numValue(evaluateExpression(doc, a)))
          : [numValue(evaluateExpression(doc, args))];
        const f = values.filter((v) => !isNaN(v));
        return f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
      }
      case "$min": {
        if (Array.isArray(args)) {
          const vs = args
            .map((a) => evaluateExpression(doc, a))
            .filter((v) => v !== undefined && v !== null && v !== "");
          if (!vs.length) return null;
          return vs.reduce((m, v) => (v < m ? v : m), vs[0]);
        }
        const v = evaluateExpression(doc, args);
        return Array.isArray(v) && v.length
          ? v.reduce((m, x) => (x < m ? x : m), v[0])
          : v;
      }
      case "$max": {
        if (Array.isArray(args)) {
          const vs = args
            .map((a) => evaluateExpression(doc, a))
            .filter((v) => v !== undefined && v !== null && v !== "");
          if (!vs.length) return null;
          return vs.reduce((m, v) => (v > m ? v : m), vs[0]);
        }
        const v = evaluateExpression(doc, args);
        return Array.isArray(v) && v.length
          ? v.reduce((m, x) => (x > m ? x : m), v[0])
          : v;
      }
      case "$first": {
        const v = evaluateExpression(doc, args);
        return Array.isArray(v) && v.length ? v[0] : v;
      }
      case "$last": {
        const v = evaluateExpression(doc, args);
        return Array.isArray(v) && v.length ? v[v.length - 1] : v;
      }
      case "$push":
        return [evaluateExpression(doc, args)];
      case "$addToSet":
        return [evaluateExpression(doc, args)];
      case "$size": {
        const v = evaluateExpression(doc, args);
        return Array.isArray(v) ? v.length : 0;
      }
      case "$subtract": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return a - b;
      }
      case "$add":
        return args.reduce(
          (a, x) => a + numValue(evaluateExpression(doc, x)),
          0,
        );
      case "$multiply":
        return args.reduce(
          (a, x) => a * numValue(evaluateExpression(doc, x)),
          1,
        );
      case "$divide": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return b !== 0 ? a / b : 0;
      }
      case "$round": {
        const arr = Array.isArray(args);
        const num = numValue(evaluateExpression(doc, arr ? args[0] : args));
        const decimals = arr ? args[1] || 0 : 0;
        const f = Math.pow(10, decimals);
        return Math.round(num * f) / f;
      }
      case "$cond": {
        const [ifE, thenE, elseE] = args;
        return evaluateCondition(doc, ifE)
          ? evaluateExpression(doc, thenE)
          : evaluateExpression(doc, elseE);
      }
      case "$eq": {
        const [a, b] = args.map((x) => evaluateExpression(doc, x));
        return valsEqual(a, b);
      }
      case "$ne": {
        const [a, b] = args.map((x) => evaluateExpression(doc, x));
        return !valsEqual(a, b);
      }
      case "$gt": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return a > b;
      }
      case "$gte": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return a >= b;
      }
      case "$lt": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return a < b;
      }
      case "$lte": {
        const [a, b] = args.map((x) => numValue(evaluateExpression(doc, x)));
        return a <= b;
      }
      case "$in": {
        const [val, arr] = args.map((x) => evaluateExpression(doc, x));
        if (!Array.isArray(arr)) return false;
        return arr.some((item) => valsEqual(item, val));
      }
      case "$filter": {
        const input = evaluateExpression(doc, args.input) || [];
        const asVar = args.as || "this";
        const cond = args.cond;
        if (!Array.isArray(input)) return [];
        return input.filter((item) =>
          evaluateCondition({ ...doc, [asVar]: item }, cond),
        );
      }
      case "$map": {
        const input = evaluateExpression(doc, args.input) || [];
        const asVar = args.as || "this";
        const inExpr = args.in;
        if (!Array.isArray(input)) return [];
        return input.map((item) =>
          evaluateExpression({ ...doc, [asVar]: item }, inExpr),
        );
      }
      case "$reduce": {
        const input = evaluateExpression(doc, args.input) || [];
        let init = evaluateExpression(doc, args.initialValue);
        const inExpr = args.in;
        if (!Array.isArray(input)) return init;
        for (const item of input) {
          init = evaluateExpression(
            { ...doc, value: init, [args.as || "this"]: item },
            inExpr,
          );
        }
        return init;
      }
      case "$setUnion": {
        const arrays = args.map((a) => evaluateExpression(doc, a) || []);
        const r = [];
        for (const arr of arrays) {
          if (!Array.isArray(arr)) continue;
          for (const item of arr)
            if (!r.some((x) => valsEqual(x, item))) r.push(item);
        }
        return r;
      }
      case "$arrayElemAt": {
        const [arr, idx] = args.map((x) => evaluateExpression(doc, x));
        if (!Array.isArray(arr)) return null;
        const i = Number(idx) < 0 ? arr.length + Number(idx) : Number(idx);
        return arr[i];
      }
      case "$ifNull": {
        const [e, rep] = args.map((x) => evaluateExpression(doc, x));
        return e === null || e === undefined ? rep : e;
      }
      case "$setIsSubset": {
        const [subset, superset] = args.map((x) => {
          const v = evaluateExpression(doc, x);
          return Array.isArray(v) ? v : [];
        });
        if (!Array.isArray(subset) || !Array.isArray(superset)) return false;
        return subset.every((item) => superset.some((s) => valsEqual(s, item)));
      }
      case "$setIntersection": {
        const arrays = args.map((a) => evaluateExpression(doc, a) || []);
        if (!arrays.length) return [];
        const first = arrays[0] || [];
        const result = [];
        for (const item of first) {
          const inAll = arrays.every(
            (arr) => Array.isArray(arr) && arr.some((x) => valsEqual(x, item)),
          );
          if (!result.some((r) => valsEqual(r, item)) && inAll) {
            result.push(item);
          }
        }
        return result;
      }
    }
  }
  return expr;
}

function evaluateCondition(doc, cond) {
  if (!cond || typeof cond !== "object") return !!cond;
  for (const [key, value] of Object.entries(cond)) {
    if (key.startsWith("$")) {
      if (!evaluateExpression(doc, { [key]: value })) return false;
    } else {
      const dv = getNestedValue(doc, key);
      const ev =
        typeof value === "object" ? evaluateExpression(doc, value) : value;
      if (!valsEqual(dv, ev)) return false;
    }
  }
  return true;
}

function applyProject(doc, project) {
  const result = {};
  const hasInclude = Object.values(project).some((v) => v === 1 || v === true);
  const hasComputed = Object.entries(project).some(
    ([k, v]) => typeof v === "object" && k !== "_id",
  );

  if (hasInclude || hasComputed) {
    for (const [key, val] of Object.entries(project)) {
      if (val === 0 || val === false) continue;
      if (typeof val === "object" && val !== null) {
        result[key] = evaluateExpression(doc, val);
      } else if (val === 1 || val === true) {
        result[key] = doc[key];
      } else if (typeof val === "string" && val.startsWith("$")) {
        result[key] = evaluateExpression(doc, val);
      } else {
        result[key] = val;
      }
    }
    if (project._id === undefined) result._id = doc._id;
    else if (project._id === 0 || project._id === false) delete result._id;
  } else {
    Object.assign(result, doc);
    for (const [key, val] of Object.entries(project)) {
      if (val === 0 || val === false) delete result[key];
    }
  }
  return result;
}

function computeGroupAccumulator(docs, expr) {
  if (typeof expr !== "object" || !Object.keys(expr).length) return expr;
  const [op, args] = Object.entries(expr)[0];
  switch (op) {
    case "$sum":
      return docs.reduce((acc, doc) => {
        const v = evaluateExpression(doc, args);
        return Array.isArray(v)
          ? acc + v.reduce((s, x) => s + numValue(x), 0)
          : acc + numValue(v);
      }, 0);
    case "$avg": {
      let s = 0,
        c = 0;
      for (const doc of docs) {
        const v = numValue(evaluateExpression(doc, args));
        if (!isNaN(v)) {
          s += v;
          c++;
        }
      }
      return c ? s / c : 0;
    }
    case "$min": {
      let m = null;
      for (const doc of docs) {
        const v = evaluateExpression(doc, args);
        if (v !== undefined && v !== null && v !== "") {
          if (m === null || v < m) m = v;
        }
      }
      return m;
    }
    case "$max": {
      let m = null;
      for (const doc of docs) {
        const v = evaluateExpression(doc, args);
        if (v !== undefined && v !== null && v !== "") {
          if (m === null || v > m) m = v;
        }
      }
      return m;
    }
    case "$first":
      return docs.length ? evaluateExpression(docs[0], args) : null;
    case "$last":
      return docs.length
        ? evaluateExpression(docs[docs.length - 1], args)
        : null;
    case "$push": {
      const r = [];
      for (const doc of docs) r.push(evaluateExpression(doc, args));
      return r;
    }
    case "$addToSet": {
      const r = [];
      for (const doc of docs) {
        const v = evaluateExpression(doc, args);
        if (!r.some((x) => valsEqual(x, v))) r.push(v);
      }
      return r;
    }
    default:
      return args;
  }
}

function applyGroup(data, groupParams) {
  const map = new Map();
  const idExpr = groupParams._id;

  for (const doc of data) {
    let gKey;
    if (idExpr === null) gKey = "__all__";
    else if (typeof idExpr === "string" && idExpr.startsWith("$")) {
      gKey = JSON.stringify(getNestedValue(doc, idExpr.slice(1)));
    } else if (typeof idExpr === "object") {
      const io = {};
      for (const [k, v] of Object.entries(idExpr))
        io[k] = evaluateExpression(doc, v);
      gKey = JSON.stringify(io);
    } else gKey = JSON.stringify(idExpr);

    if (!map.has(gKey)) {
      const group = {};
      if (idExpr === null) group._id = null;
      else if (typeof idExpr === "string" && idExpr.startsWith("$"))
        group._id = getNestedValue(doc, idExpr.slice(1));
      else if (typeof idExpr === "object") {
        group._id = {};
        for (const [k, v] of Object.entries(idExpr))
          group._id[k] = evaluateExpression(doc, v);
      } else group._id = idExpr;
      map.set(gKey, { group, docs: [] });
    }
    map.get(gKey).docs.push(doc);
  }

  const result = [];
  for (const { group, docs } of map.values()) {
    for (const [field, expr] of Object.entries(groupParams)) {
      if (field === "_id") continue;
      group[field] = computeGroupAccumulator(docs, expr);
    }
    result.push(group);
  }
  return result;
}

function applyUnwind(data, params) {
  const result = [];
  let p, includeIdx, preserve;
  if (typeof params === "string") p = params.slice(1);
  else {
    p = params.path.slice(1);
    includeIdx = params.includeArrayIndex;
    preserve = params.preserveNullAndEmptyArrays;
  }

  for (const doc of data) {
    const arr = getNestedValue(doc, p);
    if (!Array.isArray(arr) || arr.length === 0) {
      if (preserve) result.push({ ...doc });
      continue;
    }
    arr.forEach((item, i) => {
      const nd = { ...doc };
      setNestedValue(nd, p, item);
      if (includeIdx) nd[includeIdx] = i;
      result.push(nd);
    });
  }
  return result;
}

async function applyLookup(data, params) {
  const { from, localField, foreignField, as } = params;
  return Promise.all(
    data.map(async (doc) => {
      const lv = getNestedValue(doc, localField);
      const filter = {};
      if (Array.isArray(lv)) {
        filter[foreignField] = { $in: lv.map(strId) };
      } else {
        filter[foreignField] = strId(lv);
      }
      const { docs: related } = await find(from, filter);
      const nd = { ...doc };
      setNestedValue(nd, as, related);
      return nd;
    }),
  );
}

async function aggregate(collectionName, pipeline = []) {
  let data = (await find(collectionName, {})).docs.map((d) => ({ ...d }));

  for (const stage of pipeline) {
    for (const [op, params] of Object.entries(stage)) {
      switch (op) {
        case "$match":
          data = data.filter((doc) => matchCondition(doc, params));
          break;
        case "$project":
          data = data.map((doc) => applyProject(doc, params));
          break;
        case "$group":
          data = applyGroup(data, params);
          break;
        case "$sort": {
          const keys = Object.keys(params);
          data.sort((a, b) => {
            for (const k of keys) {
              const av = getNestedValue(a, k),
                bv = getNestedValue(b, k);
              const dir = params[k] >= 0 ? 1 : -1;
              const an = Number(av),
                bn = Number(bv);
              if (!isNaN(an) && !isNaN(bn)) {
                if (an !== bn) return (an - bn) * dir;
              } else {
                const as = String(av || ""),
                  bs = String(bv || "");
                if (as < bs) return -1 * dir;
                if (as > bs) return 1 * dir;
              }
            }
            return 0;
          });
          break;
        }
        case "$limit":
          data = data.slice(0, Number(params));
          break;
        case "$skip":
          data = data.slice(Number(params));
          break;
        case "$unwind":
          data = applyUnwind(data, params);
          break;
        case "$lookup":
          data = await applyLookup(data, params);
          break;
        case "$addFields":
          data = data.map((doc) => ({ ...doc, ...applyProject(doc, params) }));
          break;
      }
    }
  }
  return data;
}

class Query {
  constructor(collectionName, filter = {}, initOpts = {}) {
    this.collectionName = collectionName;
    this._filter = { ...filter };
    this._options = { ...initOpts };
  }
  sort(s) {
    this._options.sort = s;
    return this;
  }
  limit(n) {
    this._options.limit = n;
    return this;
  }
  skip(n) {
    this._options.skip = n;
    return this;
  }
  populate(path, select) {
    if (!this._options.populate) this._options.populate = [];
    this._options.populate.push(
      typeof path === "string" ? { path, select } : path,
    );
    return this;
  }
  select(s) {
    this._options.select = s;
    return this;
  }
  lean() {
    return this;
  }
  async then(resolve, reject) {
    try {
      const r = await this.exec();
      if (resolve) resolve(r);
    } catch (e) {
      if (reject) reject(e);
      else throw e;
    }
  }
  async exec() {
    const { docs } = await find(
      this.collectionName,
      this._filter,
      this._options,
    );
    return docs;
  }
}

class CountQuery {
  constructor(collectionName, filter = {}) {
    this.collectionName = collectionName;
    this._filter = { ...filter };
  }
  async then(resolve, reject) {
    try {
      const r = await countDocuments(this.collectionName, this._filter);
      if (resolve) resolve(r);
    } catch (e) {
      if (reject) reject(e);
      else throw e;
    }
  }
  async exec() {
    return countDocuments(this.collectionName, this._filter);
  }
}

class AggregateBuilder {
  constructor(collectionName, pipeline = []) {
    this.collectionName = collectionName;
    this._pipeline = [...pipeline];
  }
  match(f) {
    this._pipeline.push({ $match: f });
    return this;
  }
  group(g) {
    this._pipeline.push({ $group: g });
    return this;
  }
  project(p) {
    this._pipeline.push({ $project: p });
    return this;
  }
  sort(s) {
    this._pipeline.push({ $sort: s });
    return this;
  }
  limit(n) {
    this._pipeline.push({ $limit: n });
    return this;
  }
  skip(n) {
    this._pipeline.push({ $skip: n });
    return this;
  }
  unwind(p) {
    this._pipeline.push({ $unwind: p });
    return this;
  }
  lookup(l) {
    this._pipeline.push({ $lookup: l });
    return this;
  }
  addFields(f) {
    this._pipeline.push({ $addFields: f });
    return this;
  }
  async then(resolve, reject) {
    try {
      const r = await aggregate(this.collectionName, this._pipeline);
      if (resolve) resolve(r);
    } catch (e) {
      if (reject) reject(e);
      else throw e;
    }
  }
  async exec() {
    return aggregate(this.collectionName, this._pipeline);
  }
}

module.exports = {
  ObjectId,
  find,
  findById,
  findOne,
  create,
  findByIdAndUpdate,
  findByIdAndDelete,
  deleteMany,
  countDocuments,
  distinct,
  aggregate,
  Query,
  CountQuery,
  Aggregate: AggregateBuilder,
  getDB,
  saveDatabase,
  DATA_DIR,
  DB_FILE,
  strId,
};
