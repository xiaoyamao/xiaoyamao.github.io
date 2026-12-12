"use strict";
window.PAGES=Object.freeze({
 apiOrigin:"https://154.40.58.98:8446",
 apiURL(path){if(typeof path!=="string"||!/^\/[a-z]/.test(path)||path.includes("://")||path.includes("..")||path.includes("\\"))throw new Error("Invalid API path");return this.apiOrigin+"/api"+path},
 avatarURL(path){if(!/^\/avatars\/[A-Za-z0-9_.-]+$/.test(path))throw new Error("Invalid avatar path");return this.apiOrigin+path}
});
