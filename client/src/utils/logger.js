export const logActionError = (context, error) => {
  console.error(`[JCM Store] ${context}`, {
    message: error?.message,
    status: error?.response?.status,
    data: error?.response?.data,
  });
};
