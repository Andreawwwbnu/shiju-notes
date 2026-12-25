/* Only a note identifier crosses this boundary. No message content in the URL. */
chrome.runtime.onMessage.addListener((request,sender,reply)=>{
  if(sender.id!==chrome.runtime.id || !sender.tab || request?.type!=='shiju:journal')return;
  if(request.id && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(request.id))return;
  const hash=request.id?'#'+(request.card?'card/':'read/')+request.id:'';
  chrome.tabs.create({url:chrome.runtime.getURL('journal.html')+hash}).then(()=>reply({ok:true}),()=>reply({ok:false}));
  return true;
});
