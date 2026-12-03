/** 為 Promise 加上逾時；逾時後 reject，不取消底層工作（呼叫端應以世代號忽略結果）。 */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message = '操作逾時',
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(message));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
