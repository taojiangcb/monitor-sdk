import { getOriginalConsole } from "./interaction/console";

interface WriteListConfig {
  uidList: number[];
  cidList: string[];
  pathList: string[];
}

const writeListConfig: WriteListConfig = {
  uidList: [],
  cidList: [],
  pathList: [],
};

let intervalID = 0;
let loading = false;
const GAP_TIME = 60000;
const DEBUG_INFO_URL =
  "https://json.static-global.com/public-json-config/web/acc/debugInfo.json";

/**
 * 自动同步白名单
 */
const onSync = () => {
  if (intervalID) return;
  const OConsole = getOriginalConsole();

  if (window.localStorage.getItem("__xt_write_list_config__")) {
    const localConfig = window.localStorage.getItem("__xt_write_list_config__");
    if (localConfig) {
      Object.assign(writeListConfig, JSON.parse(localConfig));
    }
  }

  const loadList = function () {
    const url = DEBUG_INFO_URL;
    if (loading) return;
    loading = true;

    fetch(url, { method: "GET" })
      .then((response) => response.json())
      .then((data) => {
        writeListConfig.uidList = Array.isArray(data.uidList)
          ? data.uidList
          : [];
        writeListConfig.cidList = Array.isArray(data.cidList)
          ? data.cidList
          : [];
        writeListConfig.pathList = Array.isArray(data.pathList)
          ? data.pathList
          : [];

        window.localStorage.setItem(
          "__xt_write_list_config__",
          JSON.stringify(writeListConfig),
        );
      })
      .catch((error) => {
        OConsole.error("Error loading list:", error);
      })
      .finally(() => {
        loading = false;
      });
  };

  intervalID = window.setInterval(() => {
    loadList();
  }, GAP_TIME); // 每60秒同步一次
  loadList();
};

const closeSync = () => {
  if (intervalID) {
    clearInterval(intervalID);
    intervalID = 0;
  }
};

const getWriteListConfig = () => {
  const clonedConfig = JSON.parse(JSON.stringify(writeListConfig));
  return clonedConfig as WriteListConfig;
};

export default {
  onSync,
  closeSync,
  getWriteListConfig,
  DEBUG_INFO_URL,
};
