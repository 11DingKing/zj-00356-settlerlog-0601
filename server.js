require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');

const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const familyRoutes = require('./routes/familyRoutes');
const photoRecordRoutes = require('./routes/photoRecordRoutes');
const tagRoutes = require('./routes/tagRoutes');
const statisticsRoutes = require('./routes/statisticsRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

connectDB();

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '移民家庭影像档案 API',
    version: '1.0.0',
    endpoints: {
      dashboard: 'GET /api/dashboard',
      families: 'GET /api/families',
      photoRecords: 'GET /api/photo-records',
      tags: 'GET /api/tags',
      statistics: 'GET /api/statistics/overview'
    }
  });
});

app.use('/api/families', familyRoutes);
app.use('/api/photo-records', photoRecordRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/statistics', statisticsRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`
  ╔════════════════════════════════════════════════════════╗
  ║                                                        ║
  ║   移民家庭影像档案服务端已启动                          ║
  ║                                                        ║
  ║   服务地址: http://localhost:${PORT}                      ║
  ║   环境: ${process.env.NODE_ENV || 'development'}                             ║
  ║                                                        ║
  ║   API 文档:                                            ║
  ║   GET  /                      - 欢迎信息                ║
  ║   GET  /api/dashboard          - 首页概览                ║
  ║   GET  /api/dashboard/contrast - 前后对比                ║
  ║   GET  /api/families           - 家庭列表                ║
  ║   GET  /api/families/:id       - 家庭详情                ║
  ║   GET  /api/families/:id/timeline - 家庭时间线           ║
  ║   GET  /api/photo-records      - 照片记录列表            ║
  ║   GET  /api/tags               - 标签统计                ║
  ║   GET  /api/tags/:tag          - 按标签查询              ║
  ║   GET  /api/statistics/overview - 总体统计               ║
  ║   GET  /api/statistics/by-relocation-year - 按年份统计   ║
  ║   GET  /api/statistics/by-tag - 按标签统计               ║
  ║   GET  /api/statistics/most-complete-families - 完整度排名║
  ║                                                        ║
  ║   数据导入: npm run seed                                ║
  ║                                                        ║
  ╚════════════════════════════════════════════════════════╝
  `);
});
