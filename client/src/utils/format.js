export const formatCurrency = (value) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(Number(value || 0));

export const formatDate = (value) =>
  new Date(value).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export const getErrorMessage = (err, fallback) => {
  const data = err.response?.data;
  const fieldErrors = data?.errors
    ?.map((item) => `${item.field}: ${item.message}`)
    .join(", ");

  return fieldErrors || data?.message || fallback;
};
