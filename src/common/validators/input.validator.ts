import { type IInputValidator } from '../types';
import _ from 'lodash';

export const inputValidator = async (
  inputData: any
): Promise<IInputValidator> => {
  const objectEntries: any = Object.entries(inputData);
  for (const i in objectEntries) {
    if (_.isNil(objectEntries[i][1]) && objectEntries[i][1] !== null) {
      const param: string = objectEntries[i][0];
      return {
        success: false,
        message: `Param ${param} is missing`,
      };
    }
  }
  return {
    success: true,
  };
};
