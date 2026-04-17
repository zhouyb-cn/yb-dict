document.getElementById("save").onclick = () => {
  const appid = document.getElementById("appid").value;
  const secret = document.getElementById("secret").value;

  chrome.storage.sync.set({ appid, secret }, () => {
    alert("保存成功");
  });
};