// Touchscreen settings. Edit this file, then reload the page (or restart the kiosk).
//
// Each entry in `apps` becomes a big button on the home screen.
//   url: where the app lives on your network. Leave it as null to show the
//        button as "Coming soon".
//   message: instead of a url, shows this text full screen when tapped.
//   icon: one of "bulb", "film", "music", "gift", "grid".
window.TOUCHSCREEN_CONFIG = {
  // true = 18:30, false = 6:30 pm
  clock24h: true,

  apps: [
    {
      id: "homeassistant",
      name: "Home Assistant",
      description: "Lights, climate and devices",
      icon: "bulb",
      url: "http://homeassistant.local:8123",
    },
    {
      id: "jellyfin",
      name: "Jellyfin",
      description: "Films and TV",
      icon: "film",
      url: "http://jellyfin.local:8096",
    },
    {
      id: "music",
      name: "Music",
      description: "Local music library",
      icon: "music",
      url: null, // not built yet
    },
    {
      // Temporary fun button. Delete this block to remove it.
      id: "birthday",
      name: "Happy 73rd Birthday",
      description: "Tap to open",
      icon: "gift",
      message: "Happy 73rd Birthday!",
    },
  ],
};
