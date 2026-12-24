const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync(process.env.TURPEN_DB_PATH || path.join(__dirname,'store.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,ar TEXT,brand TEXT,category TEXT,price REAL,sizes TEXT,image TEXT,logo TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,customer TEXT,phone TEXT,address TEXT,items TEXT,total REAL,status TEXT,created TEXT);`);
if(!db.prepare('SELECT 1 FROM products LIMIT 1').get()){
let insert=db.prepare('INSERT INTO products(name,ar,brand,category,price,sizes,image,logo) VALUES(?,?,?,?,?,?,?,?)');
for(let row of [['Essential Tee','تيشيرت إيسنشل','TURPEN','tees',450,'S,M,L,XL'],['Relaxed Tee','تيشيرت ريلاكس','Studio Nine','tees',520,'S,M,L,XL'],['Cargo Pants','بنطلون كارجو','TURPEN','pants',890,'M,L,XL'],['Straight Denim','جينز ستريت','Northline','pants',990,'M,L,XL'],['Runner 01','كوتشي رانر 01','TURPEN','shoes',1350,'40,41,42,43,44'],['Street Low','كوتشي ستريت لو','Northline','shoes',1490,'40,41,42,43,44']])insert.run(...row,'','');
}
db.exec('CREATE TABLE IF NOT EXISTS brands(name TEXT PRIMARY KEY,logo TEXT)');
const password=process.env.TURPEN_ADMIN_PASSWORD||crypto.randomBytes(15).toString('base64url'),sessions=new Map();
const send=(res,obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
http.createServer(async(req,res)=>{
let url=new URL(req.url,'http://localhost'),p=url.pathname;
try{
if(!p.startsWith('/api/')){
let files={'/':'index.html','/style.css':'style.css','/app.js':'app.js'},file=files[p];
if(!file){res.writeHead(404);return res.end()}
let types={html:'text/html',css:'text/css',js:'text/javascript'};
res.writeHead(200,{'Content-Type':types[file.split('.').pop()]+'; charset=utf-8'});return fs.createReadStream(path.join(__dirname,'static',file)).pipe(res);
}
let token=(req.headers.authorization||'').replace(/^Bearer /,''),admin=(sessions.get(token)||0)>Date.now();
if(req.method==='GET'){
if(p==='/api/brands')return send(res,db.prepare('SELECT * FROM brands').all());
if(p==='/api/products')return send(res,db.prepare('SELECT * FROM products').all());
if(p==='/api/orders'&&admin)return send(res,db.prepare('SELECT * FROM orders ORDER BY id DESC').all());
return send(res,{error:'Unauthorized'},401);
}
if(req.method!=='POST')return send(res,{},405);
let chunks=[],size=0;for await(let chunk of req){size+=chunk.length;if(size>8000000)return send(res,{},413);chunks.push(chunk)}
let d=JSON.parse(Buffer.concat(chunks).toString());
if(p==='/api/login'){
if(d.password!==password)return send(res,{error:'Invalid password'},401);
let t=crypto.randomBytes(32).toString('hex');sessions.set(t,Date.now()+28800000);return send(res,{token:t});
}
if(p==='/api/order'){
if(!Array.isArray(d.items)||!d.items.length||!['customer','phone','address'].every(k=>typeof d[k]==='string'&&d[k].trim()))throw Error();
let items=[],total=0;
for(let x of d.items){let r=db.prepare('SELECT * FROM products WHERE id=?').get(Number(x.id)),q=Number(x.qty);
if(!r||!Number.isInteger(q)||q<1||q>20||!r.sizes.split(',').includes(x.size))throw Error();
items.push({name:r.name,size:x.size,qty:q,price:r.price});total+=q*r.price}
let result=db.prepare('INSERT INTO orders(customer,phone,address,items,total,status,created) VALUES(?,?,?,?,?,?,?)').run(d.customer,d.phone,d.address,JSON.stringify(items),total,'New',new Date().toISOString());
return send(res,{id:Number(result.lastInsertRowid),total});
}
if(!admin)return send(res,{error:'Unauthorized'},401);
if(p==='/api/brand'){if(!String(d.name||'').trim())throw Error();db.prepare('INSERT OR REPLACE INTO brands(name,logo) VALUES(?,?)').run(String(d.name).trim(),String(d.logo||''));return send(res,{ok:true})}
if(p==='/api/product'){
let vals=['name','ar','brand','category'].map(k=>String(d[k]||'')),price=Number(d.price),sizes=String(d.sizes||'').split(',').map(s=>s.trim()).filter(Boolean).join(',');
if(!vals.every(Boolean)||!['tees','pants','shoes'].includes(vals[3])||!Number.isFinite(price)||price<=0||!sizes)throw Error();
vals.push(price,sizes,String(d.image||''),String(d.logo||''));
if(d.id)db.prepare('UPDATE products SET name=?,ar=?,brand=?,category=?,price=?,sizes=?,image=?,logo=? WHERE id=?').run(...vals,Number(d.id));
else db.prepare('INSERT INTO products(name,ar,brand,category,price,sizes,image,logo) VALUES(?,?,?,?,?,?,?,?)').run(...vals);
return send(res,{ok:true});
}
if(p==='/api/status'&&['New','Processing','Shipped','Cancelled'].includes(d.status)){
db.prepare('UPDATE orders SET status=? WHERE id=?').run(d.status,Number(d.id));return send(res,{ok:true})}
return send(res,{},404);
}catch(e){return send(res,{error:'Invalid data'},400)}
}).listen(Number(process.env.PORT||8000),process.env.HOST||'127.0.0.1',()=>{console.log('TURPEN: http://127.0.0.1:'+(process.env.PORT||8000));console.log('Admin password:',password)});



