export const logActionError = (context, error) => {
  const data = error?.response?.data;

  console.error(`[JCM Store] ${context}`, {
    message: error?.message,
    status: error?.response?.status,
    data,
  });

  // Blob responses (such as failed CSV downloads) need to be read as text so
  // developers can see the actual server error instead of an empty object.
  if (data && typeof data.text === "function") {
    data
      .text()
      .then((text) => {
        if (text) {
          console.error(`[JCM Store] ${context} response body`, text);
        }
      })
      .catch(() => {});
  }
};
