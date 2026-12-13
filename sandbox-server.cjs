const http = require('node:http');
const prices = {checklist:'5.00',poster:'3.00'};
const base='https://api-m.sandbox.paypal.com';
async function paypal(path,body,token){
 const headers=token?{'Authorization':'Bearer '+token,'Content-Type':'application/json'}:{'Authorization':'Basic '+Buffer.from(process.env.PAYPAL_CLIENT_ID+':'+process.env.PAYPAL_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'};
 const r=await fetch(base+path,{method:'POST',headers,body:token?JSON.stringify(body):body,signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('PayPal request failed');
 return r.json();
}
http.createServer(async(req,res)=>{
 const origin='https://routeready-printables.onrender.com';
 res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
 res.setHeader('Access-Control-Allow-Headers','Content-Type');
 res.setHeader('Content-Type','application/json');
 res.setHeader('Cache-Control','no-store');
 const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
 if(req.method==='OPTIONS'){res.statusCode=204;return res.end();}
 if(req.method==='GET'&&req.url==='/health')return send(200,{mode:'sandbox',configured:!!(process.env.PAYPAL_CLIENT_ID&&process.env.PAYPAL_CLIENT_SECRET)});
 if(req.method!=='POST'||req.url!=='/api/orders')return send(404,{error:'Not found'});
 if(req.headers.origin!==origin)return send(403,{error:'Origin not allowed'});
 if(!process.env.PAYPAL_CLIENT_ID||!process.env.PAYPAL_CLIENT_SECRET)return send(503,{error:'Sandbox credentials not configured'});
 try{
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(413,{error:'Too large'});}
 const {product}=JSON.parse(raw);if(!Object.hasOwn(prices,product))return send(400,{error:'Unknown test product'});
 const auth=await paypal('/v1/oauth2/token','grant_type=client_credentials');
 const order=await paypal('/v2/checkout/orders',{intent:'CAPTURE',purchase_units:[{amount:{currency_code:'USD',value:prices[product]},custom_id:product}]},auth.access_token);
 return send(201,{id:order.id});
 }catch(e){return send(502,{error:'Sandbox order request failed'});}
}).listen(process.env.PORT||10000,'0.0.0.0');
