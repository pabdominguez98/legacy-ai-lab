/**
 * Executes the given action function with retries in case of failure.
 * @param actionFunction The function to execute with retries.
 * @param data Optional data to pass to the action function.
 * @param timeout The timeout for each action function execution.
 * @param maxRetries The maximum number of retries.
 * @param retryDelay The delay between retries.
 * @returns A promise that resolves with the result of the action function.
 * @throws An error if the action function fails after the maximum number of retries.
 */
export async function performWithRetries<T>(
  actionFunction: (data?: any) => Promise<T>,
  data?: any,
  timeout: number = 25000, // default timeout of 25 seconds
  maxRetries: number = 5,
  retryDelay: number = 1000,
): Promise<T> {
  let retries = 0;
  while (retries < maxRetries) {
    try {
      const result = await Promise.race([
        actionFunction(data),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Action timed out')), timeout)
        ),
      ]);
      return result as T;
    } catch (error) {
      console.error(`Action failed, retrying in ${retryDelay}ms...`);
    }

    retries++;
    const delay = fibonacci(retries) * retryDelay;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  throw new Error(`Action failed after ${maxRetries} retries`);
}

/**
 * Calculates the nth number in the Fibonacci sequence.
 * @param n The index of the number to calculate.
 * @returns The nth number in the Fibonacci sequence.
 */
function fibonacci(n: number): number {
  if (n <= 0) return 0;
  if (n === 1) return 1;
  return fibonacci(n - 1) + fibonacci(n - 2);
}