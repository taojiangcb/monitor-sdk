const { src, dest, series, parallel } = require('gulp');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

// 清理 dist 目录
function clean(cb) {
  const distPath = path.join(__dirname, 'dist');
  if (fs.existsSync(distPath)) {
    fs.rmSync(distPath, { recursive: true, force: true });
  }
  cb();
}

// 开发模式构建
function buildDev(cb) {
  exec('NODE_ENV=development rollup -c -w', (err, stdout, stderr) => {
    if (err) {
      console.error(err);
      return cb(err);
    }
    console.log(stdout);
    console.error(stderr);
    cb();
  });
}

// 生产模式构建
function buildProd(cb) {
  exec('NODE_ENV=production rollup -c', (err, stdout, stderr) => {
    if (err) {
      console.error(err);
      return cb(err);
    }
    console.log(stdout);
    console.error(stderr);
    cb();
  });
}

// 清理临时类型文件
function cleanTypes(cb) {
  const typesPath = path.join(__dirname, 'dist/types');
  if (fs.existsSync(typesPath)) {
    fs.rmSync(typesPath, { recursive: true, force: true });
  }
  cb();
}

// 导出任务
exports.dev = series(clean, buildDev);
exports.build = series(clean, buildProd, cleanTypes);
exports.clean = clean;