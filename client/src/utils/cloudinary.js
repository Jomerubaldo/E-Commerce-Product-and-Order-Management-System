const CLOUDINARY_MARKER = "/image/upload/";

/**
 * Adds Cloudinary delivery transformations (auto format, auto quality and a
 * target width) to an uploaded image URL. Non-Cloudinary URLs are returned
 * untouched so this helper is always safe to call.
 */
export const optimizeImage = (
  url,
  { width, height, crop = "fill" } = {},
) => {
  if (typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return url;
  }

  if (!url.includes(CLOUDINARY_MARKER)) {
    return url;
  }

  // Avoid double-transforming URLs that already carry a transformation chain.
  const rest = url.split(CLOUDINARY_MARKER)[1] ?? "";
  const firstSegment = rest.split("/")[0] ?? "";
  const isVersioned = /^v\d+$/.test(firstSegment);
  const isTransformed =
    !isVersioned &&
    /^(?:[a-z]{1,4}_[a-z0-9.]+)(?:,[a-z]{1,4}_[a-z0-9.]+)*$/i.test(firstSegment);
  if (!isVersioned && (isTransformed || firstSegment.includes("_"))) {
    return url;
  }

  const transforms = ["f_auto", "q_auto"];
  if (width) transforms.push(`w_${Math.round(width)}`);
  if (height) transforms.push(`h_${Math.round(height)}`);
  if (width && height && crop) transforms.push(`c_${crop}`);

  return url.replace(
    CLOUDINARY_MARKER,
    `${CLOUDINARY_MARKER}${transforms.join(",")}/`,
  );
};
