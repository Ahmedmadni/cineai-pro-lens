/** Match file names and MediaStore MIME to the actual encoded container. */
export function videoFormat(type: string) {
  const mime = type.split(";")[0].trim().toLowerCase();
  if (mime === "video/mp4") return { extension: "mp4", mime: "video/mp4" };
  if (mime === "video/webm") return { extension: "webm", mime: "video/webm" };
  if (mime === "video/ogg") return { extension: "ogv", mime: "video/ogg" };
  return { extension: "bin", mime: mime || "application/octet-stream" };
}
