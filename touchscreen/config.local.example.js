// Your own network's settings. Copy this file to config.local.js and edit it:
//
//   cp config.local.example.js config.local.js
//
// config.local.js is ignored by git, so your addresses stay on your machine
// and `git pull` never overwrites them. Anything set here wins over config.js.
window.TOUCHSCREEN_LOCAL = {
  // Address for each app, by its id in config.js.
  urls: {
    homeassistant: "http://192.168.1.22:8123",
    jellyfin: "http://192.168.1.24:8096",
    // music: "http://192.168.1.30:4533",
  },

  // Optional. Uncomment to override config.js.
  // language: "zh",
  // clock24h: false,
};
