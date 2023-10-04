import { exectWithRetry } from '../../../common/utils/retries.backoff';

describe('retries.backoff', () => {
  it('should retry 3 times', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      throw new Error('error');
    });
    try {
      await exectWithRetry(fn, {}, { maxRetriesAttempts: 3, interval: 100 });
    } catch (err: any) {
      expect(err.message).toBe('error');
    }
    expect(fn).toBeCalledTimes(3);
  });
  it('should retry 2 times', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      throw new Error('error');
    });
    try {
      await exectWithRetry(fn, {}, { maxRetriesAttempts: 2, interval: 100 });
    } catch (err: any) {
      expect(err.message).toBe('error');
    }
    expect(fn).toBeCalledTimes(2);
  }, 10000);
  it('should retry once', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      throw new Error('error');
    });
    try {
      await exectWithRetry(fn, {}, { maxRetriesAttempts: 1, interval: 100 });
    } catch (err: any) {
      expect(err.message).toBe('error');
    }
    expect(fn).toBeCalledTimes(1);
  });
  it('when maxRetries is equal 0 throws an error', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      throw new Error('error');
    });
    try {
      await exectWithRetry(fn, {}, { maxRetriesAttempts: 0, interval: 100 });
    } catch (error: any) {
      expect(error.message).toBe(
        'Expected a maximum number of retry greater than 0 but got 0.'
      );
    }
  });
  it('when maxRetries is less than 0 throws an error', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      throw new Error('error');
    });
    try {
      await exectWithRetry(fn, {}, { maxRetriesAttempts: -1, interval: 100 });
    } catch (error: any) {
      expect(error.message).toBe(
        'Expected a maximum number of retry greater than 0 but got -1.'
      );
    }
  });
  it('response should return after successfully without retries', async () => {
    const fn = jest.fn().mockImplementation(async () => {
      return 1;
    });
    const result = await exectWithRetry<number>(fn, {}, { interval: 100 });
    expect(result).toBe(1);
    expect(fn).toBeCalledTimes(1);
  });
});
