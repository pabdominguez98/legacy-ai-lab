import backoff from 'backoff';

interface RetryConfig {
  interval?: number;
  maxRetriesAttempts?: number;
  maxDelay?: number;
}

export const exectWithRetry = async <T>(
  fn: (data?: Record<string, any> | any) => Promise<T>,
  data: Record<string, any>,
  config?: RetryConfig
): Promise<T> => {
  return await new Promise((resolve, reject) => {
    const fibonacciBackoff = backoff.fibonacci({
      initialDelay: config?.interval ?? 1000,
      maxDelay: config?.maxDelay ?? 30000,
    });
    fibonacciBackoff.failAfter(config?.maxRetriesAttempts ?? 5);
    fibonacciBackoff.on('ready', (_number: any, _delay: any) => {
      fn(data)
        .then((result) => {
          fibonacciBackoff.reset();
          resolve(result);
        })
        .catch((error) => {
          fibonacciBackoff.backoff(error);
        });
    });
    fibonacciBackoff.on('fail', (err) => {
      console.info('Retry failed');
      fibonacciBackoff.reset();
      reject(err);
    });
    fibonacciBackoff.on('backoff', (number, delay) => {
      console.info(`Retrying ${number} after ${delay}ms delay`);
    });
    fibonacciBackoff.backoff();
  });
};
