'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'public/js/app.js'), 'utf8');
const start = source.indexOf('const DEF_COEF =');
const end = source.indexOf('function thPrice(o,th)', start);
assert.ok(start >= 0 && end > start, 'Расчётный блок не найден');
const sandbox = {};
vm.runInNewContext(source.slice(start, end) + '\nthis.calc = calc; this.orderTotals = orderTotals;', sandbox);
const cases = [
[1,'Воздуховод',{a:500,b:300,l:1000},3.2,6400,16],
[2,'Заглушка',{a:500,b:300},0.67704,3200,8],
[3,'Отвод',{a:500,b:300,r:200,g:90},2.714336052701581,6400,16],
[4,'Конический отвод',{a:500,b:300,r:200,g:90},5.428672105403163,6400,16],
[5,'Переход',{a:500,b:300,c:400,d:200,l:600},1.685823241030921,5600,16],
[6,'Сопло',{a:500,b:300,l:1000},4.92,3200,8],
[7,'Утка',{a:500,b:300,c:100,l:1000},4.823940298138027,6400,16],
[8,'Круглый воздуховод',{a:300,l:1000},1.884955592153876,0,0],
[9,'Круглый отвод',{a:300,r:200,g:90},1.036308462114383,0,0],
[10,'Круглый переход',{a:300,b:200,l:500},0.9463950181996034,0,0],
[11,'Прямоугольный в круглый',{a:500,b:300,c:250,l:600},1.540508686383215,3200,8],
[12,'Plenum box',{a:500,b:300,c:200},1.24,0,0],
[13,'Surgi',{l:20},2,0,0],
[14,'Круглый тройник',{a:300,b:200,l:1000,c:500},2.513274122871835,0,0]
];
function near(actual, expected, label) {
 assert.ok(Number.isFinite(actual), label + ': не конечное число');
 assert.ok(Math.abs(actual-expected) <= 1e-12*Math.max(1,Math.abs(expected)),
   label + ': ожидалось '+expected+', получено '+actual);
}
for (const [k,name,input,area,flange,corners] of cases) {
 test('Формула '+k+': '+name, () => {
  const r=sandbox.calc({k,n:2,...input});
  assert.equal(r.err,undefined,r.err||'');
  near(r.area,area,'площадь'); near(r.flange,flange,'фланец');
  near(r.corners,corners,'уголки'); near(r.pcs,2,'количество');
 });
}
test('Отвергаются основные некорректные входы',()=>{
 assert.ok(sandbox.calc({k:99,n:1}).err);
 assert.ok(sandbox.calc({k:1,n:0,a:500,b:300,l:1000}).err);
 assert.ok(sandbox.calc({k:1,n:1,a:0,b:300,l:1000}).err);
 assert.ok(sandbox.calc({k:3,n:1,a:500,b:300,r:-1,g:90}).err);
 assert.ok(sandbox.calc({k:3,n:1,a:500,b:300,r:100,g:0}).err);
});
test('Итог заказа: отходы, масса, фланец и рейка',()=>{
 const item={k:1,n:1,a:500,b:300,l:1000,t:0.5};
 const f=sandbox.orderTotals({conn:'shina',items:[item]});
 near(f.area,1.6,'площадь'); near(f.gross,1.76,'площадь с запасом');
 near(f.kg,1.76*0.5*7.85,'масса'); near(f.flange,3200,'фланец');
 near(f.corners,8,'уголки'); near(f.total,1.76,'итог');
 const r=sandbox.orderTotals({conn:'reech',items:[item]});
 near(r.flange,0,'фланец рейки'); near(r.surM,1.6,'длина рейки');
 near(r.surA,0.08,'добавка площади'); near(r.total,1.84,'итог с рейкой');
});
test('Дробное количество принимается текущей реализацией (открытое правило)',()=>{
 const r=sandbox.calc({k:8,n:0.5,a:300,l:1000});
 assert.equal(r.err,undefined); near(r.pcs,0.5,'количество');
});
