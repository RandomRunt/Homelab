// Touchscreen settings. Edit this file, then reload the page (or restart the kiosk).
//
// Each entry in `apps` becomes a big button on the home screen.
//   url: where the app lives on your network. Leave it as null to show the
//        button as "Coming soon".
//   message: instead of a url, shows this text full screen when tapped.
//   name, description and message can be plain text, or { en: "...", zh: "..." }
//        to give both languages.
//   icon: one of "bulb", "film", "music", "gift", "grid".
window.TOUCHSCREEN_CONFIG = {
  // Language on first start: "en" or "zh" (Simplified Chinese). The language
  // button on screen switches it, and the choice is remembered.
  language: "en",

  // true = 18:30, false = 6:30 pm
  clock24h: true,

  apps: [
    {
      id: "homeassistant",
      name: "Home Assistant",
      description: { en: "Lights, climate and devices", zh: "灯光、温度和设备" },
      icon: "bulb",
      url: "http://homeassistant.local:8123",
    },
    {
      id: "jellyfin",
      name: "Jellyfin",
      description: { en: "Films and TV", zh: "电影和电视" },
      icon: "film",
      url: "http://jellyfin.local:8096",
    },
    {
      id: "music",
      name: { en: "Music", zh: "音乐" },
      description: { en: "Local music library", zh: "本地音乐库" },
      icon: "music",
      url: null, // not built yet
    },
    {
      // Temporary fun button. Delete this block to remove it.
      id: "birthday",
      name: { en: "Happy 73rd Birthday", zh: "73岁生日快乐" },
      description: { en: "Tap to open", zh: "点击打开" },
      icon: "gift",
      message: { en: "Happy 73rd Birthday!", zh: "73岁生日快乐！" },
    },
  ],
};
