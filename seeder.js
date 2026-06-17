require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Family = require('./models/Family');
const PhotoRecord = require('./models/PhotoRecord');

const families = [
  {
    familyName: '马',
    headOfHousehold: '马文才',
    origin: '西吉县白崖乡',
    currentResidence: '闽宁镇福宁村',
    relocationYear: 1997,
    currentFamilySize: 5,
    contactInfo: {
      phone: '13800138001',
      address: '闽宁镇福宁村1组1号'
    },
    notes: '最早一批搬迁户，现在经营葡萄园'
  },
  {
    familyName: '李',
    headOfHousehold: '李建国',
    origin: '海原县李旺镇',
    currentResidence: '闽宁镇木兰村',
    relocationYear: 2001,
    currentFamilySize: 6,
    contactInfo: {
      phone: '13800138002',
      address: '闽宁镇木兰村2组5号'
    },
    notes: '儿子参军，女儿大学毕业在银川工作'
  },
  {
    familyName: '王',
    headOfHousehold: '王秀兰',
    origin: '固原市彭阳县',
    currentResidence: '闽宁镇园艺村',
    relocationYear: 2005,
    currentFamilySize: 4,
    contactInfo: {
      phone: '13800138003',
      address: '闽宁镇园艺村3组8号'
    },
    notes: '丈夫去世后独自拉扯三个孩子长大'
  },
  {
    familyName: '张',
    headOfHousehold: '张德福',
    origin: '隆德县观庄乡',
    currentResidence: '闽宁镇武河村',
    relocationYear: 1999,
    currentFamilySize: 7,
    contactInfo: {
      phone: '13800138004',
      address: '闽宁镇武河村1组12号'
    },
    notes: '三代同堂，经营家庭农场'
  },
  {
    familyName: '陈',
    headOfHousehold: '陈宝强',
    origin: '西吉县沙沟乡',
    currentResidence: '闽宁镇福宁村',
    relocationYear: 2008,
    currentFamilySize: 3,
    contactInfo: {
      phone: '13800138005',
      address: '闽宁镇福宁村4组20号'
    },
    notes: '近年搬迁，开了一家农家乐'
  },
  {
    familyName: '刘',
    headOfHousehold: '刘建军',
    origin: '海原县郑旗乡',
    currentResidence: '闽宁镇木兰村',
    relocationYear: 2003,
    currentFamilySize: 5,
    contactInfo: {
      phone: '13800138006',
      address: '闽宁镇木兰村3组15号'
    },
    notes: '在镇上开修理铺'
  }
];

const createPhotoRecords = (families) => {
  const records = [];

  records.push({
    familyId: families[0]._id,
    photoYear: 1997,
    photoDate: new Date('1997-05-15'),
    scene: '土坯房前',
    photoType: '黑白胶片',
    familySizeAtTime: 3,
    description: '刚搬来的时候，一家三口气在刚搭好的土坯房前，身后还是一片戈壁。风沙大得睁不开眼。',
    imageUrl: '/images/ma/1997-tupi.jpg',
    tags: ['安居'],
    photographer: '谢兴昌',
    location: '闽宁村'
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2005,
    photoDate: new Date('2005-10-01'),
    scene: '新居门口',
    photoType: '彩色胶片',
    familySizeAtTime: 4,
    description: '搬进了砖瓦房，门口种上了白杨树，孩子们在院子里跑。',
    imageUrl: '/images/ma/2005-xinju.jpg',
    tags: ['安居', '喜事'],
    photographer: '县文化馆',
    location: '福宁村'
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2012,
    photoDate: new Date('2012-09-01'),
    scene: '孩子上学',
    photoType: '数码照片',
    familySizeAtTime: 5,
    description: '小儿子背上新书包去镇上的小学报到，学校是福建援建的。',
    imageUrl: '/images/ma/2012-xuexiao.jpg',
    tags: ['教育'],
    photographer: '马文才',
    location: '闽宁镇中心小学'
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2020,
    photoDate: new Date('2020-08-23'),
    scene: '新居门口',
    photoType: '手机拍摄',
    familySizeAtTime: 5,
    description: '家门口的白杨树已经长得比房子还高，葡萄藤爬满了院墙。女儿大学毕业回家帮忙打理葡萄园。',
    imageUrl: '/images/ma/2020-jiayuan.jpg',
    tags: ['安居', '产业'],
    photographer: '马晓燕',
    location: '福宁村1组'
  });

  records.push({
    familyId: families[0]._id,
    photoYear: 2024,
    photoDate: new Date('2024-05-01'),
    scene: '农田劳作',
    photoType: '手机拍摄',
    familySizeAtTime: 5,
    description: '一家人在葡萄园里劳作，今年葡萄丰收在望。',
    imageUrl: '/images/ma/2024-putao.jpg',
    tags: ['产业'],
    photographer: '驻村第一书记',
    location: '闽宁镇葡萄园'
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2001,
    photoDate: new Date('2001-08-10'),
    scene: '土坯房前',
    photoType: '彩色胶片',
    familySizeAtTime: 4,
    description: '刚搬来，土坯房还没干透，孩子们蹲在地上玩石子。',
    imageUrl: '/images/li/2001-tupi.jpg',
    tags: ['安居'],
    photographer: '村干部',
    location: '木兰村'
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2008,
    photoDate: new Date('2008-06-15'),
    scene: '孩子上学',
    photoType: '数码照片',
    familySizeAtTime: 5,
    description: '大儿子初中毕业，考上了银川的中专。全家去县城照相馆拍了全家福。',
    imageUrl: '/images/li/2008-zhongzhuan.jpg',
    tags: ['教育'],
    photographer: '县城照相馆',
    location: '永宁县照相馆'
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2015,
    photoDate: new Date('2015-02-18'),
    scene: '新居门口',
    photoType: '数码照片',
    familySizeAtTime: 6,
    description: '搬进了二层小楼，门口停着新买的农用车。',
    imageUrl: '/images/li/2015-xinlou.jpg',
    tags: ['安居', '喜事'],
    photographer: '侄子',
    location: '木兰村2组'
  });

  records.push({
    familyId: families[1]._id,
    photoYear: 2022,
    photoDate: new Date('2022-10-05'),
    scene: '婚礼',
    photoType: '数码照片',
    familySizeAtTime: 6,
    description: '女儿出嫁，在新村的文化广场办的婚礼，来了两百多宾客。',
    imageUrl: '/images/li/2022-hunli.jpg',
    tags: ['喜事', '教育'],
    photographer: '婚庆公司',
    location: '闽宁镇文化广场'
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2005,
    photoDate: new Date('2005-03-20'),
    scene: '土坯房前',
    photoType: '彩色胶片',
    familySizeAtTime: 4,
    description: '丈夫去世第二年，王秀兰带着三个孩子来到闽宁。照片里她眼神坚毅。',
    imageUrl: '/images/wang/2005-tupi.jpg',
    tags: ['安居'],
    photographer: '村干部',
    location: '园艺村'
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2010,
    photoDate: new Date('2010-09-01'),
    scene: '孩子上学',
    photoType: '数码照片',
    familySizeAtTime: 4,
    description: '三个孩子都上学了，王秀兰在学校门口给他们拍照。',
    imageUrl: '/images/wang/2010-xuexiao.jpg',
    tags: ['教育'],
    photographer: '王秀兰',
    location: '园艺村小学'
  });

  records.push({
    familyId: families[2]._id,
    photoYear: 2018,
    photoDate: new Date('2018-05-12'),
    scene: '新居门口',
    photoType: '手机拍摄',
    familySizeAtTime: 4,
    description: '靠养牛攒钱盖了新房，王秀兰脸上终于有了笑容。',
    imageUrl: '/images/wang/2018-xinju.jpg',
    tags: ['安居', '产业'],
    photographer: '大儿子',
    location: '园艺村3组'
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 1999,
    photoDate: new Date('1999-07-01'),
    scene: '土坯房前',
    photoType: '黑白胶片',
    familySizeAtTime: 4,
    description: '三代同堂搬来闽宁，爷爷奶奶、爸爸妈妈和两个孩子。',
    imageUrl: '/images/zhang/1999-tupi.jpg',
    tags: ['安居'],
    photographer: '乡干部',
    location: '武河村'
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2006,
    photoDate: new Date('2006-02-17'),
    scene: '节日聚会',
    photoType: '彩色胶片',
    familySizeAtTime: 5,
    description: '春节全家聚餐，土坯房里暖意融融。',
    imageUrl: '/images/zhang/2006-chunjie.jpg',
    tags: ['喜事'],
    photographer: '张德福',
    location: '武河村家中'
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2014,
    photoDate: new Date('2014-10-01'),
    scene: '新居门口',
    photoType: '数码照片',
    familySizeAtTime: 6,
    description: '盖了大院落，门口种了果树和花草。',
    imageUrl: '/images/zhang/2014-xinju.jpg',
    tags: ['安居', '产业'],
    photographer: '邻居',
    location: '武河村1组'
  });

  records.push({
    familyId: families[3]._id,
    photoYear: 2023,
    photoDate: new Date('2023-09-10'),
    scene: '农田劳作',
    photoType: '手机拍摄',
    familySizeAtTime: 7,
    description: '家庭农场丰收，全家人在田地里合影，背景是上千亩的玉米地。',
    imageUrl: '/images/zhang/2023-nongchang.jpg',
    tags: ['产业'],
    photographer: '收割机手',
    location: '张家家庭农场'
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2008,
    photoDate: new Date('2008-11-15'),
    scene: '土坯房前',
    photoType: '数码照片',
    familySizeAtTime: 2,
    description: '陈宝强带着怀孕的妻子来到闽宁，土坯房是借的。',
    imageUrl: '/images/chen/2008-tupi.jpg',
    tags: ['安居'],
    photographer: '房东',
    location: '福宁村'
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2016,
    photoDate: new Date('2016-06-01'),
    scene: '孩子上学',
    photoType: '手机拍摄',
    familySizeAtTime: 3,
    description: '女儿上小学，穿着新校服在学校门口拍照。',
    imageUrl: '/images/chen/2016-xuexiao.jpg',
    tags: ['教育'],
    photographer: '陈宝强',
    location: '福宁村小学'
  });

  records.push({
    familyId: families[4]._id,
    photoYear: 2021,
    photoDate: new Date('2021-05-01'),
    scene: '新居门口',
    photoType: '手机拍摄',
    familySizeAtTime: 3,
    description: '农家乐开业，门口挂着"闽宁人家"的牌子。',
    imageUrl: '/images/chen/2021-nongjiale.jpg',
    tags: ['安居', '产业', '喜事'],
    photographer: '第一批客人',
    location: '福宁村4组'
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2003,
    photoDate: new Date('2003-04-18'),
    scene: '土坯房前',
    photoType: '彩色胶片',
    familySizeAtTime: 3,
    description: '刘建军带着妻儿搬来，全部家当就是一辆三轮车拉的东西。',
    imageUrl: '/images/liu/2003-tupi.jpg',
    tags: ['安居'],
    photographer: '老乡',
    location: '木兰村'
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2011,
    photoDate: new Date('2011-03-15'),
    scene: '新居门口',
    photoType: '数码照片',
    familySizeAtTime: 4,
    description: '开了修理铺，门口挂着"建军修理"的牌子，生意红火。',
    imageUrl: '/images/liu/2011-xiulipu.jpg',
    tags: ['安居', '产业'],
    photographer: '老顾客',
    location: '木兰村3组'
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2019,
    photoDate: new Date('2019-08-20'),
    scene: '孩子上学',
    photoType: '手机拍摄',
    familySizeAtTime: 5,
    description: '儿子考上大学，一家人在大学门口合影。',
    imageUrl: '/images/liu/2019-daxue.jpg',
    tags: ['教育', '喜事'],
    photographer: '路人',
    location: '宁夏大学'
  });

  records.push({
    familyId: families[5]._id,
    photoYear: 2024,
    photoDate: new Date('2024-02-10'),
    scene: '节日聚会',
    photoType: '手机拍摄',
    familySizeAtTime: 5,
    description: '春节，新买的小轿车停在门口，全家穿着新衣拍全家福。',
    imageUrl: '/images/liu/2024-chunjie.jpg',
    tags: ['喜事', '安居'],
    photographer: '邻居小孩',
    location: '木兰村家中'
  });

  return records;
};

const seedData = async () => {
  try {
    await connectDB();

    console.log('正在清除现有数据...');
    await PhotoRecord.deleteMany({});
    await Family.deleteMany({});

    console.log('正在插入家庭数据...');
    const createdFamilies = await Family.create(families);
    console.log(`已插入 ${createdFamilies.length} 个家庭`);

    console.log('正在插入照片记录...');
    const photoRecords = createPhotoRecords(createdFamilies);
    const createdRecords = await PhotoRecord.create(photoRecords);
    console.log(`已插入 ${createdRecords.length} 条照片记录`);

    console.log('\n数据统计：');
    console.log(`家庭总数: ${createdFamilies.length}`);
    console.log(`照片总数: ${createdRecords.length}`);
    console.log(`平均每户照片数: ${(createdRecords.length / createdFamilies.length).toFixed(2)}`);

    const yearStats = {};
    createdRecords.forEach(r => {
      yearStats[r.photoYear] = (yearStats[r.photoYear] || 0) + 1;
    });
    console.log('\n按年份统计照片数：');
    Object.keys(yearStats).sort().forEach(year => {
      console.log(`  ${year}年: ${yearStats[year]} 张`);
    });

    const tagStats = {};
    createdRecords.forEach(r => {
      r.tags.forEach(t => {
        tagStats[t] = (tagStats[t] || 0) + 1;
      });
    });
    console.log('\n按标签统计照片数：');
    Object.keys(tagStats).forEach(tag => {
      console.log(`  ${tag}: ${tagStats[tag]} 张`);
    });

    console.log('\n数据导入完成！');
    process.exit(0);
  } catch (error) {
    console.error('数据导入失败:', error);
    process.exit(1);
  }
};

seedData();
