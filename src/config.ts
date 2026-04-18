import pkg from "../package.json";
const version = pkg.version;

const postUrl = process.env.POST_URL || "https://test-trace.hmswork.space";
const mode = process.env.MODE || "development";

export default {
  version,
  postUrl,
  mode,
};
