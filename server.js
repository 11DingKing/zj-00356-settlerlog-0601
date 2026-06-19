require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const Family = require("./models/Family");
const PhotoRecord = require("./models/PhotoRecord");

const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

const familyRoutes = require("./routes/familyRoutes");
const photoRecordRoutes = require("./routes/photoRecordRoutes");
const tagRoutes = require("./routes/tagRoutes");
const statisticsRoutes = require("./routes/statisticsRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

const sampleFamilies = [
  {
    familyName: "马",
    headOfHousehold: "马文才",
    origin: "西吉县白崖乡",
    currentResidence: "闽宁镇福宁村",
    relocationYear: 1997,
    currentFamilySize: 5,
    contactInfo: {
      phone: "13800138001",
      address: "闽宁镇福宁村1组1号",
    },
    notes: "最早一批搬迁户，现在经营葡萄园",
  },
  {
    familyName: "李",
    headOfHousehold: "李建国",
    origin: "海原县李旺镇",
    currentResidence: "闽宁镇木兰村",
    relocationYear: 2001,
    currentFamilySize: 6,
    contactInfo: {
      phone: "13800138002",
      address: "闽宁镇木兰村2组5号",
    },
    notes: "儿子参军，女儿大学毕业在银川工作",
  },
  {
    familyName: "王",
    headOfHousehold: "王秀兰",
    origin: "固原市彭阳县",
    currentResidence: "闽宁镇园艺村",
    relocationYear: 2005,
    currentFamilySize: 4,
    contactInfo: {
      phone: "13800138003",
      address: "闽宁镇园艺村3组8号",
    },
    notes: "丈夫去世后独自拉扯三个孩子长大",
  },
  {
    familyName: "张",
    headOfHousehold: "张德福",
    origin: "隆德县观庄乡",
    currentResidence: "闽宁镇武河村",
    relocationYear: 1999,
    currentFamilySize: 7,
    contactInfo: {
      phone: "13800138004",
      address: "闽宁镇武河村1组12号",
    },
    notes: "三代同堂，经营家庭农场",
  },
  {
    familyName: "陈",
    headOfHousehold: "陈宝强",
    origin: "西吉县沙沟乡",
    currentResidence: "闽宁镇福宁村",
    relocationYear: 2008,
    currentFamilySize: 3,
    contactInfo: {
      phone: "13800138005",
      address: "闽宁镇福宁村4组20号",
    },
    notes: "近年搬迁，开了一家农家乐",
  },
  {
    familyName: "刘",
    headOfHousehold: "刘建军",
    origin: "海原县郑旗乡",
    currentResidence: "闽宁镇木兰村",
    relocationYear: 2003,
    currentFamilySize: 5,
    contactInfo: {
      phone: "13800138006",
      address: "闽宁镇木兰村3组15号",
    },
    notes: "在镇上开修理铺",
  },
];

function createPhotoRecords(families) {
  const records = [];

  records.push({
    familyId: families[0]._id,
    photoYear: 1997,
    photoDate: "1997-05-15T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "黑白胶片",
    familySizeAtTime: 3,
    description:
      "刚搬来的时候，一家三口气在刚搭好的土坯房前，身后还是一片戈壁。风沙大得睁不开眼。",
    imageUrl: "/images/ma/1997-tupi.jpg",
    tags: ["安居"],
    photographer: "谢兴昌",
    location: "闽宁村",
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2005,
    photoDate: "2005-10-01T00:00:00.000Z",
    scene: "新居门口",
    photoType: "彩色胶片",
    familySizeAtTime: 4,
    description: "搬进了砖瓦房，门口种上了白杨树，孩子们在院子里跑。",
    imageUrl: "/images/ma/2005-xinju.jpg",
    tags: ["安居", "喜事"],
    photographer: "县文化馆",
    location: "福宁村",
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2012,
    photoDate: "2012-09-01T00:00:00.000Z",
    scene: "孩子上学",
    photoType: "数码照片",
    familySizeAtTime: 5,
    description: "小儿子背上新书包去镇上的小学报到，学校是福建援建的。",
    imageUrl: "/images/ma/2012-xuexiao.jpg",
    tags: ["教育"],
    photographer: "马文才",
    location: "闽宁镇中心小学",
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2020,
    photoDate: "2020-08-23T00:00:00.000Z",
    scene: "新居门口",
    photoType: "手机拍摄",
    familySizeAtTime: 5,
    description:
      "家门口的白杨树已经长得比房子还高，葡萄藤爬满了院墙。女儿大学毕业回家帮忙打理葡萄园。",
    imageUrl: "/images/ma/2020-jiayuan.jpg",
    tags: ["安居", "产业"],
    photographer: "马晓燕",
    location: "福宁村1组",
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2024,
    photoDate: "2024-05-01T00:00:00.000Z",
    scene: "农田劳作",
    photoType: "手机拍摄",
    familySizeAtTime: 5,
    description: "一家人在葡萄园里劳作，今年葡萄丰收在望。",
    imageUrl: "/images/ma/2024-putao.jpg",
    tags: ["产业"],
    photographer: "驻村第一书记",
    location: "闽宁镇葡萄园",
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2001,
    photoDate: "2001-08-10T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "彩色胶片",
    familySizeAtTime: 4,
    description: "刚搬来，土坯房还没干透，孩子们蹲在地上玩石子。",
    imageUrl: "/images/li/2001-tupi.jpg",
    tags: ["安居"],
    photographer: "村干部",
    location: "木兰村",
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2008,
    photoDate: "2008-06-15T00:00:00.000Z",
    scene: "孩子上学",
    photoType: "数码照片",
    familySizeAtTime: 5,
    description:
      "大儿子初中毕业，考上了银川的中专。全家去县城照相馆拍了全家福。",
    imageUrl: "/images/li/2008-zhongzhuan.jpg",
    tags: ["教育"],
    photographer: "县城照相馆",
    location: "永宁县照相馆",
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2015,
    photoDate: "2015-02-18T00:00:00.000Z",
    scene: "新居门口",
    photoType: "数码照片",
    familySizeAtTime: 6,
    description: "搬进了二层小楼，门口停着新买的农用车。",
    imageUrl: "/images/li/2015-xinlou.jpg",
    tags: ["安居", "喜事"],
    photographer: "侄子",
    location: "木兰村2组",
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2022,
    photoDate: "2022-10-05T00:00:00.000Z",
    scene: "婚礼",
    photoType: "数码照片",
    familySizeAtTime: 6,
    description: "女儿出嫁，在新村的文化广场办的婚礼，来了两百多宾客。",
    imageUrl: "/images/li/2022-hunli.jpg",
    tags: ["喜事", "教育"],
    photographer: "婚庆公司",
    location: "闽宁镇文化广场",
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2005,
    photoDate: "2005-03-20T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "彩色胶片",
    familySizeAtTime: 4,
    description:
      "丈夫去世第二年，王秀兰带着三个孩子来到闽宁。照片里她眼神坚毅。",
    imageUrl: "/images/wang/2005-tupi.jpg",
    tags: ["安居"],
    photographer: "村干部",
    location: "园艺村",
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2010,
    photoDate: "2010-09-01T00:00:00.000Z",
    scene: "孩子上学",
    photoType: "数码照片",
    familySizeAtTime: 4,
    description: "三个孩子都上学了，王秀兰在学校门口给他们拍照。",
    imageUrl: "/images/wang/2010-xuexiao.jpg",
    tags: ["教育"],
    photographer: "王秀兰",
    location: "园艺村小学",
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2018,
    photoDate: "2018-05-12T00:00:00.000Z",
    scene: "新居门口",
    photoType: "手机拍摄",
    familySizeAtTime: 4,
    description: "靠养牛攒钱盖了新房，王秀兰脸上终于有了笑容。",
    imageUrl: "/images/wang/2018-xinju.jpg",
    tags: ["安居", "产业"],
    photographer: "大儿子",
    location: "园艺村3组",
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 1999,
    photoDate: "1999-07-01T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "黑白胶片",
    familySizeAtTime: 4,
    description: "三代同堂搬来闽宁，爷爷奶奶、爸爸妈妈和两个孩子。",
    imageUrl: "/images/zhang/1999-tupi.jpg",
    tags: ["安居"],
    photographer: "乡干部",
    location: "武河村",
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2006,
    photoDate: "2006-02-17T00:00:00.000Z",
    scene: "节日聚会",
    photoType: "彩色胶片",
    familySizeAtTime: 5,
    description: "春节全家聚餐，土坯房里暖意融融。",
    imageUrl: "/images/zhang/2006-chunjie.jpg",
    tags: ["喜事"],
    photographer: "张德福",
    location: "武河村家中",
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2014,
    photoDate: "2014-10-01T00:00:00.000Z",
    scene: "新居门口",
    photoType: "数码照片",
    familySizeAtTime: 6,
    description: "盖了大院落，门口种了果树和花草。",
    imageUrl: "/images/zhang/2014-xinju.jpg",
    tags: ["安居", "产业"],
    photographer: "邻居",
    location: "武河村1组",
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2023,
    photoDate: "2023-09-10T00:00:00.000Z",
    scene: "农田劳作",
    photoType: "手机拍摄",
    familySizeAtTime: 7,
    description: "家庭农场丰收，全家人在田地里合影，背景是上千亩的玉米地。",
    imageUrl: "/images/zhang/2023-nongchang.jpg",
    tags: ["产业"],
    photographer: "收割机手",
    location: "张家家庭农场",
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2008,
    photoDate: "2008-11-15T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "数码照片",
    familySizeAtTime: 2,
    description: "陈宝强带着怀孕的妻子来到闽宁，土坯房是借的。",
    imageUrl: "/images/chen/2008-tupi.jpg",
    tags: ["安居"],
    photographer: "房东",
    location: "福宁村",
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2016,
    photoDate: "2016-06-01T00:00:00.000Z",
    scene: "孩子上学",
    photoType: "手机拍摄",
    familySizeAtTime: 3,
    description: "女儿上小学，穿着新校服在学校门口拍照。",
    imageUrl: "/images/chen/2016-xuexiao.jpg",
    tags: ["教育"],
    photographer: "陈宝强",
    location: "福宁村小学",
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2021,
    photoDate: "2021-05-01T00:00:00.000Z",
    scene: "新居门口",
    photoType: "手机拍摄",
    familySizeAtTime: 3,
    description: '农家乐开业，门口挂着"闽宁人家"的牌子。',
    imageUrl: "/images/chen/2021-nongjiale.jpg",
    tags: ["安居", "产业", "喜事"],
    photographer: "第一批客人",
    location: "福宁村4组",
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2003,
    photoDate: "2003-04-18T00:00:00.000Z",
    scene: "土坯房前",
    photoType: "彩色胶片",
    familySizeAtTime: 3,
    description: "刘建军带着妻儿搬来，全部家当就是一辆三轮车拉的东西。",
    imageUrl: "/images/liu/2003-tupi.jpg",
    tags: ["安居"],
    photographer: "老乡",
    location: "木兰村",
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2011,
    photoDate: "2011-03-15T00:00:00.000Z",
    scene: "新居门口",
    photoType: "数码照片",
    familySizeAtTime: 4,
    description: '开了修理铺，门口挂着"建军修理"的牌子，生意红火。',
    imageUrl: "/images/liu/2011-xiulipu.jpg",
    tags: ["安居", "产业"],
    photographer: "老顾客",
    location: "木兰村3组",
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2019,
    photoDate: "2019-08-20T00:00:00.000Z",
    scene: "孩子上学",
    photoType: "手机拍摄",
    familySizeAtTime: 5,
    description: "儿子考上大学，一家人在大学门口合影。",
    imageUrl: "/images/liu/2019-daxue.jpg",
    tags: ["教育", "喜事"],
    photographer: "路人",
    location: "宁夏大学",
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2024,
    photoDate: "2024-02-10T00:00:00.000Z",
    scene: "节日聚会",
    photoType: "手机拍摄",
    familySizeAtTime: 5,
    description: "春节，新买的小轿车停在门口，全家穿着新衣拍全家福。",
    imageUrl: "/images/liu/2024-chunjie.jpg",
    tags: ["喜事", "安居"],
    photographer: "邻居小孩",
    location: "木兰村家中",
  });

  return records;
}

async function initializeDatabase() {
  try {
    const familyCount = await Family.countDocuments({});
    const photoCount = await PhotoRecord.countDocuments({});

    if (familyCount === 0 && photoCount === 0) {
      console.log("\n数据文件为空，正在初始化演示数据...\n");

      console.log("正在插入家庭数据...");
      const createdFamilies = await Family.create(sampleFamilies);
      console.log(`已插入 ${createdFamilies.length} 个家庭`);

      console.log("正在插入照片记录...");
      const photoRecords = createPhotoRecords(createdFamilies);
      const createdRecords = await PhotoRecord.create(photoRecords);
      console.log(`已插入 ${createdRecords.length} 条照片记录`);

      console.log("\n数据统计：");
      console.log(`家庭总数: ${createdFamilies.length}`);
      console.log(`照片总数: ${createdRecords.length}`);
      console.log(
        `平均每户照片数: ${(createdRecords.length / createdFamilies.length).toFixed(2)}`,
      );
      console.log("\n演示数据初始化完成！\n");
    } else {
      console.log(
        `\n数据文件已存在，跳过初始化 (家庭: ${familyCount}, 照片: ${photoCount})\n`,
      );
      console.log("如需重新初始化，请删除 data/database.json 文件后重启\n");
    }
  } catch (error) {
    console.error("初始化数据失败:", error.message);
    console.error(error.stack);
  }
}

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "移民家庭影像档案 API",
    version: "1.0.0",
    storage: "本地 JSON 文件存储 (零外部依赖)",
    endpoints: {
      dashboard: "GET /api/dashboard",
      families: "GET /api/families",
      photoRecords: "GET /api/photo-records",
      tags: "GET /api/tags",
      statistics: "GET /api/statistics/overview",
    },
  });
});

app.use("/api/families", familyRoutes);
app.use("/api/photo-records", photoRecordRoutes);
app.use("/api/tags", tagRoutes);
app.use("/api/statistics", statisticsRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

async function startServer() {
  await initializeDatabase();

  app.listen(PORT, () => {
    console.log(`
  ╔════════════════════════════════════════════════════════╗
  ║                                                        ║
  ║   移民家庭影像档案服务端已启动                          ║
  ║                                                        ║
  ║   服务地址: http://localhost:${PORT}                      ║
  ║   环境: ${process.env.NODE_ENV || "development"}                             ║
  ║   存储: 本地 JSON 文件 (零外部依赖)                    ║
  ║                                                        ║
  ║   API 文档:                                            ║
  ║   GET  /                      - 欢迎信息                ║
  ║   GET  /api/dashboard          - 首页概览                ║
  ║   GET  /api/dashboard/contrast - 前后对比                ║
  ║   GET  /api/families           - 家庭列表                ║
  ║   GET  /api/families/:id       - 家庭详情                ║
  ║   GET  /api/families/:id/timeline - 家庭时间线           ║
  ║   GET  /api/families/:id/compare  - 家庭今昔对比         ║
  ║   GET  /api/photo-records      - 照片记录列表            ║
  ║   GET  /api/photo-records/families/by-intersecting-tags - 标签交叉筛选║
  ║   GET  /api/tags               - 标签统计                ║
  ║   GET  /api/tags/:tag          - 按标签查询              ║
  ║   GET  /api/statistics/overview - 总体统计               ║
  ║   GET  /api/statistics/by-relocation-year - 按年份统计   ║
  ║   GET  /api/statistics/by-tag - 按标签统计               ║
  ║   GET  /api/statistics/most-complete-families - 完整度排名║
  ║   GET  /api/statistics/tag-yearly-growth - 主题逐年增长   ║
  ║   GET  /api/statistics/longest-span-families - 跨度排名   ║
  ║                                                        ║
  ║   数据文件: data/database.json                         ║
  ║   重置数据: 删除 data/database.json 后重启              ║
  ║                                                        ║
  ╚════════════════════════════════════════════════════════╝
  `);
  });
}

startServer();
