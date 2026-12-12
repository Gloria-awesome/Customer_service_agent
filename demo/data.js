/* 演示数据与本地答复规则 */
const demoQuestion = '定制马克杯过了 7 天，但有质量问题还能退吗？';
const demoAnswer = '可以申请质量问题退货，具体要看商品问题和签收时间。\n\n**定制商品的退货条件**\n印字、刻字等定制商品不适用 7 天无理由退货。如果出现破损、印刷错字或与描述严重不符，仍可申请质量问题退货。\n\n**凭证和申请时限**\n请在签收后 15 日内提交问题照片或视频。审核通过后，退货运费由平台承担。\n\n你可以告诉我签收日期和马克杯的具体问题，我帮你梳理下一步。';
const sources = {
    custom:['定制商品售后','定制商品','印字、刻字、定做尺寸不适用 7 天无理由。印刷错字、漏印、图案颠倒按质量问题处理。'],
    policy:['退换货政策','质量问题','质量问题需在签收后 15 日内提交凭证。审核通过后运费由平台承担，退款原路返回，到账时间 1–3 个工作日。'],
    shipping:['物流服务说明','物流查询','查看物流时，请提供订单号。派送时间以承运商最新记录为准。']
};
function dayKey(d = new Date()) { return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-') }
function seedTime(days,hour,min) { const d=new Date(); d.setDate(d.getDate()-days); d.setHours(hour,min,0,0); return d.getTime() }
function seedSession(i,title,question,answer,days,hour,refs,type,robot='售后客服') {
    const at=seedTime(days,hour,16);
    return {id:'SID-'+dayKey(new Date(at)).replaceAll('-','')+'-00'+i,title,user:i<5?'User_1024':'Visitor_442',own:i<5,robot,type,tags:i<5?['老客户','售后咨询']:['新访客'],created:at,updated:at+1500,messages:[{role:'user',text:question,at},{role:'assistant',text:answer,refs,at:at+1500}]};
}
function seedChats(){return [
    seedSession(1,'定制马克杯退货咨询',demoQuestion,demoAnswer,0,10,['custom','policy'],'退换货'),
    seedSession(2,'查询订单物流进度','订单 ORD10002 的物流到哪了？','演示订单 ORD10002 的包裹已到达配送站，等待派送。',0,9,['shipping'],'物流查询'),
    seedSession(3,'退款到账时间','退款审核通过后多久能到账？','审核通过后，退款会原路返回，预计 1–3 个工作日到账。',1,15,['policy'],'退款'),
    seedSession(4,'退货运费由谁承担','质量问题退货需要付运费吗？','质量问题审核通过后，退货运费由平台承担。请保留照片或视频凭证。',1,10,['policy'],'退换货'),
    seedSession(5,'商品使用咨询','如何查看产品说明书？','请提供商品型号，以便查找对应的产品说明。',0,8,[],'其他','产品咨询助手')
]}
function respond(q,s){
    if(/人工|投诉/.test(q)) return {text:new Date().getHours()<9?'人工服务时间为 9:00–24:00，请在服务时段再次联系。':'当前为本地演示，转人工流程已记录为模拟排队。',type:'人工服务',handoff:true};
    if(/物流|快递|运单|发货|派送/.test(q)||/ORD10002/i.test(q)){
        const id=(q+' '+s.messages.slice(-4).map(m=>m.text).join(' ')).match(/ORD\d{5}/i)?.[0]?.toUpperCase();
        if(!id)return {text:'请提供要查询的订单号。你可以用演示订单 ORD10002 体验物流查询。',type:'物流查询'};
        return {text:id==='ORD10002'?'演示订单 ORD10002 已到达配送站，最新状态为「等待派送」。当前没有预计送达时间。':'演示数据里暂未找到 '+id+' 的物流记录。你可以核对订单号，或使用 ORD10002 体验查询。',refs:['shipping'],type:'物流查询'};
    }
    if(/凭证|照片|证据/.test(q)) return {text:'建议准备能看清商品问题的照片或视频，并保留订单号和签收日期。请在签收后 15 日内提交，方便核实质量问题。',refs:['policy'],type:'退换货'};
    if(/运费/.test(q))return {text:'质量问题审核通过后，退货运费由平台承担。一般的无理由退货，运费由买家承担。',refs:['policy'],type:'退换货'};
    if(/退款|到账/.test(q))return {text:'退款审核通过后，会原路返回，预计 1–3 个工作日到账。查询具体进度需要先核实订单。',refs:['policy'],type:'退款'};
    if(/退|定制|马克杯|质量|破损|错字/.test(q))return {text:demoAnswer,refs:['custom','policy'],type:'退换货'};
    if(/订单|ORD/i.test(q))return {text:/ORD10001/i.test(q)?'演示订单 ORD10001 已支付，等待发货。':'请核对订单号。可使用演示订单 ORD10001 查询订单状态。',type:'订单查询'};
    if(/你好|您好|谢谢/.test(q))return {text:'您好，我可以帮您查询订单、了解物流进度或核对退换货条件。',type:'其他'};
    return {text:'请补充一下你想了解的业务，例如退换货条件、物流进度或退款到账时间，我再帮你核对。',type:'其他'};
}
function seedLibraries(){return [
 {id:'after',name:'售后服务知识库',type:'售后',desc:'退换货政策、物流服务与售后处理规则。',docs:[
 {id:'custom',name:'定制商品售后补充.md',text:sources.custom[2]}, {id:'policy',name:'退换货政策.md',text:sources.policy[2]}, {id:'shipping',name:'物流服务说明.md',text:sources.shipping[2]}]},
 {id:'product',name:'产品说明书库',type:'产品',desc:'商品使用说明、规格参数与保养指南。',docs:[{id:'cup',name:'陶瓷马克杯使用说明.md',text:'首次使用前请清洗杯身，避免骤冷骤热。定制印花建议使用软布清洁。'}]}
].map(l=>({...l,docs:l.docs.map(d=>({...d,updated:seedTime(1,10,0),version:1}))}))}
