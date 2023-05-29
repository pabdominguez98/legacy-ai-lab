export const getEmailByAuthData = (authData: any): string => {
  const tokenBaseHost: string = (process.env.JWT_BASE_HOST =
    'https://dupin.us');
  return authData[`${tokenBaseHost}/email`];
};
