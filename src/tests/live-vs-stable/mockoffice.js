window.__ins=[];
window.Office={ HostType:{PowerPoint:'PowerPoint',Word:'Word'}, CoercionType:{Image:'image',XmlSvg:'xmlSvg',Text:'text',Ooxml:'ooxml'}, AsyncResultStatus:{Succeeded:'succeeded',Failed:'failed'}, EventType:{DocumentSelectionChanged:'sel'},
 onReady(cb){ const i={host:'PowerPoint',platform:'Mac'}; setTimeout(()=>cb&&cb(i),0); return Promise.resolve(i); },
 context:{ requirements:{isSetSupported:()=>false}, displayLanguage:'ar', document:{ url:'',
   setSelectedDataAsync(d,o,cb){ window.__ins.push({type:o&&o.coercionType,w:o&&o.imageWidth,h:o&&o.imageHeight,d:String(d)}); (cb||o)({status:'succeeded'}); },
   getSelectedDataAsync(t,o,cb){ (cb||o)({status:'failed',error:{message:'none'}}); }, addHandlerAsync(t,h,cb){ cb&&cb({status:'succeeded'}); } } } };
