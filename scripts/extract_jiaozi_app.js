// 从 jiaozi-app.js 提取科三题库/知识点/速记卡/真题答案，输出 JSON 供合并脚本使用
const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync('D:/teach-inter/github_resources/jiaozi-app.js', 'utf8');

// 截取到 subject3Materials 之后、业务代码之前的数据段，逐个变量求值
const names = ['subject3Questions','subject3Papers','subject3Modules','subject3Flashcards'];
const ctx = {};
vm.createContext(ctx);
for (const name of names) {
  const m = src.match(new RegExp('(?:const|let|var)\\s+' + name + '\\s*=\\s*(\\[[\\s\\S]*?\\]);'));
  if (!m) { console.log(name, 'NOT FOUND'); continue; }
  try {
    ctx[name] = vm.runInContext(m[1], ctx);
    console.log(name, Array.isArray(ctx[name]) ? ctx[name].length + ' items' : 'parsed');
  } catch (e) { console.log(name, 'ERR', e.message); }
}
fs.writeFileSync('D:/teach-inter/github_resources/jiaozi-app-data.json',
  JSON.stringify({
    questions: ctx.subject3Questions || [],
    papers: ctx.subject3Papers || [],
    modules: ctx.subject3Modules || [],
    flashcards: ctx.subject3Flashcards || [],
  }, null, 1), 'utf8');
console.log('written jiaozi-app-data.json');
if (ctx.subject3Questions && ctx.subject3Questions[0])
  console.log('sample Q:', JSON.stringify(ctx.subject3Questions[0]).slice(0,400));
