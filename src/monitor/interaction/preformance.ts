import { onCLS, onFCP, onLCP, onTTFB, onINP, Metric } from "web-vitals";
import { report } from "../../core/report/report";
import { ReportTypeEnum } from "../../constants/report-type-enum";
import { ReportNameEnum } from "../../constants/report-name-enum";

const sendVital = (metric: Metric) => {
  // 将 metric 以结构化形式上报，report 函数签名按你项目实际情况调整
  report(ReportTypeEnum.PERFORMANCE, ReportNameEnum.WEB_VITAL, metric);
};

let initialized = false;

function webVitals() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  try {
    onCLS(sendVital); // 累积布局偏移（CLS）
    onINP(sendVital); // 首次输入延迟（FID）/ 未来用 INP
    onLCP(sendVital); // 最大内容可见渲染（LCP）
    onFCP(sendVital); // 首次内容绘制（FCP）
    onTTFB(sendVital); // 首字节时间（TTFB）
  } catch (e) {
    // 安全降级：若库不可用或环境异常则不阻塞主流程
  }
}

export default {
  webVitals,
};
