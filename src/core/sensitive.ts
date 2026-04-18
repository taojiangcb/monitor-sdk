/**
 * 移除对象中的敏感信息（如 token、authorization、password），并避免循环引用
 * @param data 需要处理的数据对象
 * @returns 处理后的对象
 */
export function sensitive<T>(data: T): T {
  if (!data || typeof data !== "object") return data;

  const cache =
    typeof WeakMap !== "undefined"
      ? new WeakMap<object, any>()
      : new Map<object, any>();

  function isSensitiveKey(lcKey: string) {
    // 精准与常见变体匹配（避免过度匹配普通字段）
    if (lcKey === "authorization" || lcKey === "password" || lcKey === "token")
      return true;
    if (/access[-_]?token$/.test(lcKey)) return true; // access_token, access-token
    if (/auth(?:orization|token)?$/.test(lcKey)) return true; // auth, authToken, authorization
    return false;
  }

  function walk(obj: any): any {
    if (obj === null || typeof obj !== "object") return obj;

    // 特殊类型处理
    if (obj instanceof Date) return obj.toISOString();
    if (obj instanceof Error)
      return { name: obj.name, message: obj.message, stack: obj.stack };
    if (cache.has(obj)) return cache.get(obj);

    // Map / Set 处理
    if (obj instanceof Map) {
      const o: any = {};
      cache.set(obj, o);
      for (const [k, v] of obj.entries()) {
        o[k as any] = walk(v);
      }
      return o;
    }

    if (obj instanceof Set) {
      const arr: any[] = [];
      cache.set(obj, arr);
      for (const v of obj) arr.push(walk(v));
      return arr;
    }

    const res: any = Array.isArray(obj) ? [] : {};
    cache.set(obj, res);

    for (const k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;

      const val = obj[k];
      const lcKey = k.toLowerCase();

      if (isSensitiveKey(lcKey)) {
        res[k] = "***";
        continue;
      }

      if (lcKey === "data") {
        // 仅当 data 是对象时才 stringify，字符串保持原样
        if (val && typeof val === "object") {
          try {
            // 递归处理后再 stringify，避免未脱敏嵌套
            res[k] = JSON.stringify(walk(val));
          } catch (e) {
            res[k] = "[unserializable data]";
          }
        } else {
          res[k] = val;
        }
        continue;
      }

      if (val && typeof val === "object") {
        res[k] = walk(val);
      } else {
        res[k] = val;
      }
    }

    return res;
  }

  return walk(data);
}
