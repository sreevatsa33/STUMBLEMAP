
interface StumblemapStatus {
  appVersion: string;
  platform: string;
  apiKeyConfigured: boolean;
}

interface Window {
  stumblemap: {
    getAppStatus: () => Promise<StumblemapStatus>;
  };
}
