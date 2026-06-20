# 移民家庭影像档案 — 以家庭为核心的归档与聚合逻辑说明

> 本文档按仓库现有代码逐段讲清楚：家庭、多次拍摄记录、主题标签三块数据怎么建模和关联；同一家庭多次拍摄按时间串成成长脉络在哪段代码、用什么排序和计算；按标签把不同家庭的同类影像聚到一起怎么实现。新人对照本文档配合代码阅读即可。

---

## 一、三层数据建模

项目用文件型 JSON 数据库持久化，存储层实现在 [storage.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js)，对应两个集合：`families` 和 `photorecords`。

### 1.1 Family（家庭）模型

定义位置：[models/Family.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/Family.js#L7-L21)

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `familyName` | String | ✅ | 家庭姓氏（如"马""李"） |
| `headOfHousehold` | String | ✅ | 户主姓名 |
| `origin` | String | ✅ | 原籍地址（如"西吉县白崖乡"） |
| `currentResidence` | String | ✅ | 现居地址（如"闽宁镇福宁村"） |
| `relocationYear` | Number | ✅ | 搬迁年份，范围 1980 ~ 当前年，**成长脉络的时间锚点** |
| `currentFamilySize` | Number | ❌ | 当前家庭人口，默认 1，最小 1 |
| `contactInfo` | { phone, address } | ❌ | 联系方式 |
| `notes` | String | ❌ | 备注 |

`_id` 由存储层自动生成（12 字节随机 hex），每条记录自带 `createdAt`、`updatedAt`。

### 1.2 PhotoRecord（拍摄记录）模型

定义位置：[models/PhotoRecord.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/PhotoRecord.js#L8-L73)

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `familyId` | String / ObjectId | ✅ | **外键**，关联 `families._id` |
| `photoYear` | Number | ✅ | 拍摄年份，范围 1980 ~ 当前年，**时间排序依据** |
| `photoDate` | String (ISO) | ❌ | 精确拍摄日期（可选） |
| `scene` | String (枚举) | ✅ | 拍摄场景，取值见 `SCENES` |
| `photoType` | String (枚举) | ✅ | 照片类型，取值见 `PHOTO_TYPES` |
| `familySizeAtTime` | Number | ✅ | 拍摄当时的家庭人口，最小 1 |
| `description` | String | ❌ | 照片文字描述 |
| `imageUrl` | String | ❌ | 图片路径 |
| `tags` | String[] | ❌ | **主题标签数组**，元素必须属于 `TAGS` 枚举 |
| `photographer` | String | ❌ | 拍摄者 |
| `location` | String | ❌ | 拍摄地点 |

### 1.3 枚举常量（场景 / 照片类型 / 标签）

定义位置：[models/constants.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/constants.js)

```
SCENES     = [土坯房前, 新居门口, 孩子上学, 婚礼, 农田劳作, 庭院生活, 节日聚会, 其他]
PHOTO_TYPES= [黑白胶片, 彩色胶片, 数码照片, 手机拍摄, 翻拍老照片, 其他]
TAGS       = [安居, 教育, 喜事, 产业]
```

标签是硬编码的主题分类，不是单独的数据表，而是 **PhotoRecord 的内嵌数组字段**。`PhotoRecord` 在 `_validate` 中校验每个 `tags` 元素都在 `TAGS` 枚举内（见 [PhotoRecord.js#L63-L70](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/PhotoRecord.js#L63-L70)）。

---

## 二、数据关联关系

### 2.1 实体关系图

```mermaid
erDiagram
    FAMILY {
        string _id PK "主键"
        string familyName "家庭姓氏"
        string headOfHousehold "户主"
        string origin "原籍"
        string currentResidence "现居地"
        number relocationYear "搬迁年份（时间锚点）"
        number currentFamilySize "当前家庭人口"
        object contactInfo "联系方式"
        string notes "备注"
    }

    PHOTO_RECORD {
        string _id PK "主键"
        string familyId FK "关联家庭"
        number photoYear "拍摄年份（排序依据）"
        string photoDate "精确拍摄日期"
        string scene "拍摄场景（枚举）"
        string photoType "照片类型（枚举）"
        number familySizeAtTime "当时家庭人口"
        string description "文字描述"
        string imageUrl "图片路径"
        string[] tags "主题标签数组（枚举子集）"
    }

    FAMILY ||--o{ PHOTO_RECORD : "1:N  通过 familyId 关联"
```

### 2.2 关联方式详解

**外键关联（一对多）**：一个家庭可有多条拍摄记录，通过 `PhotoRecord.familyId` → `Family._id` 实现。存储层 `applyPopulate` 在查询时把 `familyId` 字段替换成对应的家庭对象（见 [storage.js#L377-L414](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js#L377-L414)）。

**级联删除**：删除家庭时，会同步删除该家庭的全部拍摄记录，代码在 [familyController.js#L145-L165](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js#L145-L165) 的 `deleteFamily`：

```js
await PhotoRecord.deleteMany({ familyId: req.params.id });
await Family.findByIdAndDelete(req.params.id);
```

**引用完整性校验**：创建拍摄记录时必须先确认家庭存在，见 [photoRecordController.js#L251-L271](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L251-L271) 的 `createPhotoRecord`。

---

## 三、同一家庭的多次拍摄按时间串成成长脉络

这是项目的核心功能，主要分布在三处，以 `getFamilyTimeline` 为主入口。

### 3.1 主实现：`getFamilyTimeline`

位置：[controllers/familyController.js#L58-L108](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js#L58-L108)

路由：`GET /api/families/:id/timeline`，见 [routes/familyRoutes.js#L17](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/routes/familyRoutes.js#L17)

#### 执行步骤

**Step 1：取家庭档案（作为时间锚点）**
```js
const family = await Family.findById(req.params.id);
```
以 `family.relocationYear` 作为"第 0 年"基准。

**Step 2：取该家庭所有拍摄记录并按时间排序**
```js
const photoRecords = await PhotoRecord.find({ familyId: req.params.id })
    .sort({ photoYear: 1, photoDate: 1 });
```
排序规则：先按 `photoYear` 升序，同年再按 `photoDate` 升序。这保证成长脉络的时间先后正确。

**Step 3：计算每条记录距搬迁的年数（核心计算）**
```js
yearsSinceRelocation: record.photoYear - family.relocationYear
```
> 例：家庭 1997 年搬迁，某张照片 2005 年拍摄 → `yearsSinceRelocation = 8`，即"搬迁后第 8 年"。

**Step 4：计算整个脉络的时间跨度**
```js
yearSpan: photoRecords.length > 0
    ? photoRecords[photoRecords.length - 1].photoYear - photoRecords[0].photoYear
    : 0
```
即最早一张到最近一张相隔多少年。

#### 返回结构

```
timeline = {
  family: { /* 家庭基本信息 */ },
  relocationYear: 1997,           // 时间锚点
  records: [
    { photoYear, yearsSinceRelocation, scene, tags, ... },
    { photoYear, yearsSinceRelocation, scene, tags, ... },
    ...                           // 按 photoYear 升序
  ],
  totalRecords: N,
  yearSpan: M                     // 最早到最近的年数差
}
```

### 3.2 脉络生成流向图

```mermaid
flowchart TD
    A[请求 GET /api/families/:id/timeline] --> B[Family.findById 取家庭档案]
    B --> C{家庭存在?}
    C -->|否| D[返回 404]
    C -->|是| E[提取 relocationYear 作为时间锚点 T0]
    E --> F[PhotoRecord.find familyId=id]
    F --> G[.sort photoYear:1, photoDate:1 按时间升序]
    G --> H[遍历每条记录 计算 yearsSinceRelocation = photoYear - T0]
    H --> I[计算 yearSpan = last.photoYear - first.photoYear]
    I --> J[组装 timeline 对象]
    J --> K[返回 200 JSON]

    style E fill:#e1f5fe
    style G fill:#fff9c4
    style H fill:#f3e5f5
```

### 3.3 同类实现：Dashboard 中的 `featuredTimelines`

位置：[controllers/dashboardController.js#L72-L117](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/dashboardController.js#L72-L117)

仪表盘首页对每个"推荐家庭"也做同样的脉络计算，额外多了 `beforeAndAfter` 结构（最早/最新记录 + 是否有 2 条以上"安居"标签的对比照）。

### 3.4 同类实现：最长时间跨度排行 `getLongestSpanFamilies`

位置：[controllers/statisticsController.js#L477-L701](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/statisticsController.js#L477-L701)

用聚合管道一次性在数据库层完成排序和计算，额外计算了：
- `photoYearSpan = lastPhotoYear - firstPhotoYear`
- `yearsFromRelocationToFirst = firstPhotoYear - relocationYear`
- `yearsFromRelocationToLast = lastPhotoYear - relocationYear`
- 最早/最新场景对比（判断是否从"土坯房前"升级为"新居门口"等）
- 家庭人口变化 `familySizeChange`

### 3.5 今昔对比：`compareFamilyRecords`

位置：[controllers/familyController.js#L167-L316](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js#L167-L316)

路由：`GET /api/families/:id/compare?recordAId=xxx&recordBId=xxx`

默认取最早和最新两条记录，也可指定任意两条。计算：
- `yearsApart = recordB.photoYear - recordA.photoYear`
- `familySizeChange = recordB.familySizeAtTime - recordA.familySizeAtTime`
- 场景升级判断：从 `oldScenes = [土坯房前]` 变为 `newScenes = [新居门口, 庭院生活, 节日聚会]` 即判定为 `isSceneUpgrade: true`
- 标签变化：`newTags`（新增）、`removedTags`（移除）、`commonTags`（保留）
- 搬迁进度：两条记录各自的 `yearsSinceRelocation`

---

## 四、按主题标签把不同家庭的同类影像聚到一起

标签是 `PhotoRecord` 内嵌数组，聚合全部通过 MongoDB 风格的聚合管道实现（存储层模拟实现，见 [storage.js#L1177-L1233](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js#L1177-L1233) 的 `aggregate` 函数）。

### 4.1 按单标签聚合（支持按家庭分组）

#### `getPhotosByTag`
位置：[controllers/tagController.js#L44-L132](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L44-L132)
路由：`GET /api/tags/:tag?groupByFamily=true`

**普通模式（`groupByFamily=false`）**：直接查 `{ tags: tag }`，populate 家庭信息，按 `photoYear: 1` 排序返回扁平列表。

**按家庭分组模式（`groupByFamily=true`）**，聚合管道：

```
$match { tags: tag }           → 筛选出带该标签的所有照片
$sort  { photoYear: 1 }        → 先按年份排好（保证下面 $first/$last 正确）
$group {
  _id: '$familyId',            → 按家庭分组
  records: { $push: {...} },   → 收集该家庭所有带此标签的照片
  count: { $sum: 1 },          → 该家庭此标签的照片总数
  earliestYear: { $first: '$photoYear' },
  latestYear:  { $last:  '$photoYear' }
}
$lookup families               → 把 familyId 展开成家庭对象
$project                       → 整理输出字段，计算 yearSpan = latest - earliest
$sort  { count: -1 }           → 按该标签照片数从多到少排
```

结果示例：每个家庭一组，组内是该家庭所有带此标签的照片（按年份升序），家庭组之间按该标签照片总数降序。

#### `getByTag`（photoRecord 路由下的同名能力）
位置：[controllers/photoRecordController.js#L372-L402](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L372-L402)
路由：`GET /api/photorecords/tag/:tag`

与上面普通模式等价：查标签 → populate 家庭 → 按年份升序 → 返回，并统计 `familiesInvolved`（去重后的家庭数）。

### 4.2 按多标签**交集**查家庭

#### `getFamiliesByIntersectingTags`
位置：[controllers/photoRecordController.js#L58-L226](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L58-L226)
路由：`GET /api/photorecords/families/by-intersecting-tags?tags=安居,教育`

> **关键点**："同时有安居和教育标签" 指同一个家庭的所有照片里出现过这两个标签（可以出现在不同照片中），不是单张照片同时打两个标签。

聚合管道拆解（以 `tags=["安居","教育"]` 为例）：

| 阶段 | 代码位置 | 作用 |
|------|---------|------|
| `$match { tags: { $in: tagList } }` | L82 | 先把所有含任一标签的照片捞出 |
| `$group _id: "$familyId"` | L83-L98 | 按家庭聚在一起，收集全部照片 `allPhotos` 和全部标签的二维数组 `allTagsArray` |
| `$addFields flattenedAllTags` | L100-L108 | 用 `$reduce + $setUnion` 把 `[[安居],[教育,喜事]]` 降成去重的一维数组 `[安居,教育,喜事]` |
| `$addFields hasAllRequiredTags` | L111-L116 | 用 `$setIsSubset` 判断查询标签是否是家庭标签的子集 |
| `$match { hasAllRequiredTags: true }` | L117 | 只保留同时拥有全部查询标签的家庭 |
| `$addFields matchingPhotos` | L119-L133 | 从该家庭全部照片中过滤出至少命中一个查询标签的照片 |
| `$addFields tagBreakdown` | L139-L160 | 对每个查询标签统计该家庭各有几张 |
| `$sort { matchingPhotoCount: -1 }` | L162 | 命中照片数多的家庭排前面 |
| `$lookup families` | L164-L170 | 关联出家庭详情 |
| `$project` | L173-L196 | 整理输出字段 |

### 4.3 标签维度的时间线（跨家庭看某主题随时间的演变）

#### `getTagTimeline`
位置：[controllers/tagController.js#L134-L224](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L134-L224)
路由：`GET /api/tags/:tag/timeline`

按年份把某标签的照片横向组织，每年一条记录，包含当年该标签的照片数、涉及家庭数、具体照片（并 populate 每个照片的家庭）。用于展示"安居"这个主题从 1997 到 2025 每年有多少家庭留下影像。

### 4.4 标签统计概览

#### `getAllTags`
位置：[controllers/tagController.js#L4-L42](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L4-L42)

对每张照片执行 `$unwind "$tags"` 把数组拆成多行，再按标签 `$group`，统计每个标签的照片总数和涉及家庭数（用 `$addToSet` 去重后 `$size`）。最后和 `TAGS` 枚举合并，保证没出现过的标签也返回 count=0。

---

## 五、存储层与聚合引擎工作原理

### 5.1 Query / Aggregate 链式调用

两个模型（Family、PhotoRecord）的 `find()` 都返回 `Query` 类实例，支持 `.sort() / .limit() / .skip() / .populate() / .select()` 链式调用，最终在 `then` 里执行（Promise 风格）。实现见 [storage.js#L1235-L1284](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js#L1235-L1284)。

`aggregate()` 返回 `AggregateBuilder`，支持 `.match() / .group() / .sort() / .limit() / .lookup() / .unwind() / .project() / .addFields()` 链式调用，最终按顺序执行每一个管道阶段。实现见 [storage.js#L1305-L1358](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js#L1305-L1358)。

### 5.2 Populate（关联查询）

`applyPopulate`（[storage.js#L377-L414](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js#L377-L414)）约定：字段名 `familyId` 自动关联到 `families` 集合。比如：

```js
PhotoRecord.find({...}).populate("familyId", "familyName headOfHousehold")
```

会把每条 `PhotoRecord` 的 `familyId` 从字符串替换成对应的家庭对象（只取指定字段）。

---

## 六、接口总览（快速对照）

| 能力 | 方法 & 路由 | 控制器位置 |
|------|------------|-----------|
| 家庭 CRUD | `GET/POST /api/families` | [familyController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js) |
| **成长脉络** | `GET /api/families/:id/timeline` | [familyController.js#L58-L108](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js#L58-L108) |
| 今昔对比 | `GET /api/families/:id/compare` | [familyController.js#L167-L316](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js#L167-L316) |
| 拍摄记录 CRUD + populate | `GET/POST /api/photorecords` | [photoRecordController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js) |
| **单标签查照片** | `GET /api/photorecords/tag/:tag` | [photoRecordController.js#L372-L402](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L372-L402) |
| **多标签交集查家庭** | `GET /api/photorecords/families/by-intersecting-tags?tags=...` | [photoRecordController.js#L58-L226](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L58-L226) |
| 标签增删 | `POST/DELETE /api/photorecords/:id/tags` | [photoRecordController.js#L320-L370](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js#L320-L370) |
| 标签统计列表 | `GET /api/tags` | [tagController.js#L4-L42](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L4-L42) |
| **按标签聚合 + 可选按家庭分组** | `GET /api/tags/:tag?groupByFamily=true` | [tagController.js#L44-L132](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L44-L132) |
| **某标签的跨年时间线** | `GET /api/tags/:tag/timeline` | [tagController.js#L134-L224](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js#L134-L224) |
| Dashboard 首页（推荐家庭脉络） | `GET /api/dashboard` | [dashboardController.js#L5-L151](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/dashboardController.js#L5-L151) |
| 安居今昔对比视图 | `GET /api/dashboard/contrast` | [dashboardController.js#L153-L238](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/dashboardController.js#L153-L238) |
| 综合统计（搬迁年度分布、标签年度增长等） | `GET /api/statistics/*` | [statisticsController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/statisticsController.js) |

---

## 七、标签聚合流向图

以 `GET /api/tags/:tag?groupByFamily=true` 为例：

```mermaid
flowchart TD
    A[请求 GET /api/tags/:tag groupByFamily=true] --> B[$match tags 包含指定标签]
    B --> C[$sort photoYear:1 按年份升序]
    C --> D[$group _id=familyId]
    D --> D1[records: $push 收集该家庭全部相关照片]
    D --> D2[count: $sum 1 该家庭此标签照片数]
    D --> D3[earliestYear: $first photoYear]
    D --> D4[latestYear: $last photoYear]
    D1 & D2 & D3 & D4 --> E[$lookup from=families 关联家庭详情]
    E --> F[$project 整理输出字段 + 计算 yearSpan = latest - earliest]
    F --> G[$sort count:-1 按照片数降序]
    G --> H[返回 { family, records[], count, yearSpan, ... }]

    style B fill:#fce4ec
    style D fill:#fff9c4
    style E fill:#e8f5e9
    style F fill:#e3f2fd
```

---

## 八、阅读顺序建议（给新人）

1. 先看 [models/constants.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/constants.js) → 知道有哪些场景、标签、照片类型
2. 看 [models/Family.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/Family.js) 和 [models/PhotoRecord.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/models/PhotoRecord.js) → 明确字段和校验
3. 看 [data/database.json](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/data/database.json) → 对照真实样例数据理解
4. 看 [controllers/familyController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/familyController.js) 中的 `getFamilyTimeline` 和 `compareFamilyRecords` → 掌握成长脉络逻辑
5. 看 [controllers/tagController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/tagController.js) 的 `getPhotosByTag` 和 `getTagTimeline` → 掌握单标签聚合
6. 看 [controllers/photoRecordController.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/controllers/photoRecordController.js) 的 `getFamiliesByIntersectingTags` → 掌握多标签交集聚合（最复杂的一段）
7. 最后按需看 [config/storage.js](file:///Users/huangding/Documents/SOLOCODE%203/0617/mbp/zj-00356-settlerlog-4/config/storage.js) 中 `aggregate` 和管道阶段的实现 → 深入理解存储层如何模拟 MongoDB 的聚合能力
