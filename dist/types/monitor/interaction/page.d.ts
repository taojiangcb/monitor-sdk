import { PageInfo } from "../../define-objects/page-info";
declare function getPageInfo(): PageInfo;
declare function setupListenerPage(): void;
declare const _default: {
    setupListenerPage: typeof setupListenerPage;
    getPageInfo: typeof getPageInfo;
    pv: (args?: any[]) => void;
};
export default _default;
