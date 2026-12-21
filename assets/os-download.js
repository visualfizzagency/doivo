/* Show the download for the visitor's own OS on any [data-os-download] button. */
(function(){var B="https://github.com/visualfizzagency/doivo-desktop/releases/download/v0.3.2/",
ua=navigator.userAgent,pl=(navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||"",os=null;
if(/Win/i.test(pl)||/Windows/i.test(ua))os=["Windows","Doivo.Desktop_0.3.2_x64-setup.exe"];
else if(/Mac/i.test(pl)||/Macintosh/i.test(ua))os=["macOS","Doivo.Desktop_0.3.2_aarch64.dmg"];
else if(/Linux/i.test(pl)||/Linux/i.test(ua))os=["Linux","Doivo.Desktop_0.3.2_amd64.AppImage"];
if(!os)return;
document.querySelectorAll("[data-os-download]").forEach(function(b){b.href=B+os[1];
b.textContent=b.textContent.replace(/Windows|macOS|Linux/g,os[0]);});})();
