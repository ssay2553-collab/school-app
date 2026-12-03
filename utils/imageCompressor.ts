import { Platform } from "react-native";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system";

/**
 * Compresses and resizes any image (local URI, remote URL, or Base64 string)
 * to a lightweight Data URI (~15KB - 30KB) to strictly prevent Firestore 1MB document size limit errors.
 */
export async function compressAndResizeImage(
  uriOrBase64: string,
  maxWidth = 300,
  maxHeight = 300,
  quality = 0.65
): Promise<string> {
  if (!uriOrBase64) return "";

  if (Platform.OS === "web") {
    if (typeof document === "undefined") return uriOrBase64;

    try {
      // If it's a blob/http URI on Web, convert to data URI first if needed
      let src = uriOrBase64;
      if (!src.startsWith("data:") && typeof window !== "undefined") {
        try {
          const res = await fetch(src);
          const blob = await res.blob();
          src = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve((reader.result as string) || uriOrBase64);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        } catch {
          // Keep original src if fetch fails
        }
      }

      return await new Promise<string>((resolve) => {
        const img = new (window as any).Image() as HTMLImageElement;
        const timeout = setTimeout(() => resolve(src), 3500);

        img.onload = () => {
          clearTimeout(timeout);
          try {
            const canvas = document.createElement("canvas");
            let w = img.width || maxWidth;
            let h = img.height || maxHeight;

            if (w > maxWidth || h > maxHeight) {
              if (w > h) {
                h = Math.round((h * maxWidth) / w);
                w = maxWidth;
              } else {
                w = Math.round((w * maxHeight) / h);
                h = maxHeight;
              }
            }

            canvas.width = Math.max(1, w);
            canvas.height = Math.max(1, h);
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, w, h);
              const compressed = canvas.toDataURL("image/jpeg", quality);
              resolve(compressed);
            } else {
              resolve(src);
            }
          } catch {
            resolve(src);
          }
        };

        img.onerror = () => {
          clearTimeout(timeout);
          resolve(src);
        };

        img.src = src;
      });
    } catch {
      return uriOrBase64;
    }
  } else {
    try {
      const manipResult = await ImageManipulator.manipulateAsync(
        uriOrBase64,
        [{ resize: { width: maxWidth, height: maxHeight } }],
        { compress: quality, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      if (manipResult.base64) {
        return `data:image/jpeg;base64,${manipResult.base64}`;
      }
      const base64Data = await FileSystem.readAsStringAsync(manipResult.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return `data:image/jpeg;base64,${base64Data}`;
    } catch (err) {
      console.warn("Image compression error on native:", err);
      return uriOrBase64;
    }
  }
}
